// Every call a site makes to Stripe: its members' payments, its own subscriptions, and the check that a message really
// came from Stripe. Pilot Light uses it too. Needs only Node.

import { createHmac, timingSafeEqual } from "node:crypto";

const BASE = "https://api.stripe.com/v1";
/**
 * The version of Stripe this file is written for: without it, each account answers in the version of the day it was made.
 * The card boxes on a page (@stripe/stripe-js) are kept on the same release.
 */
const STRIPE_VERSION = "2026-12-16.endive";

/** Whose Stripe account a call is about: a member's, or null for the key's own. Always said, so money never lands in the wrong one. */
type Account = string | null;

/** Stripe said no, or couldn't be reached. `message` is Stripe's own words (a card decline's reason included). */
export class StripeCallError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Stripe's error code (card_declined, expired_card…), when it gave one. */
    readonly code: string | null,
    /** The payment it was about as it is now, when Stripe sent it along. */
    readonly payment: MemberPayment | null = null,
  ) {
    super(message);
    this.name = "StripeCallError";
  }

  /** The card's bank said no. Only these words are written for the person paying. */
  get declined(): boolean {
    return this.status === 402;
  }

  /** A clear "no": nothing was taken. Anything else (no answer, trouble at Stripe, a try at the same moment) isn't known yet. */
  get refused(): boolean {
    return this.status >= 400 && this.status < 500 && this.status !== 409 && this.status !== 429 && this.payment?.status !== "processing";
  }
}

type Params = Record<string, string | number | boolean | undefined | Record<string, string | number | boolean | Record<string, string | boolean>>>;

/** Stripe's form encoding, nested keys included (controller[fees][payer]=account). */
function form(params: Params, prefix = "", out = new URLSearchParams()): URLSearchParams {
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === "object") form(v as Params, key, out);
    else out.append(key, String(v));
  }
  return out;
}

const BUSY_WAITS_MS = [300, 900, 1800];

async function stripe<T>(secretKey: string, path: string, params: Params, opts: { account?: Account; idempotencyKey?: string; method?: "GET" | "POST" } = {}, tries = 0): Promise<T> {
  const method = opts.method ?? "POST";
  const body = form(params).toString();
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}${method === "GET" && body ? `?${body}` : ""}`, {
      method,
      headers: {
        authorization: `Bearer ${secretKey}`,
        "stripe-version": STRIPE_VERSION,
        "content-type": "application/x-www-form-urlencoded",
        ...(typeof opts.account === "string" ? { "stripe-account": opts.account } : {}),
        ...(opts.idempotencyKey ? { "idempotency-key": opts.idempotencyKey } : {}),
      },
      ...(method === "POST" ? { body } : {}),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new StripeCallError("Couldn't reach Stripe. Try again in a moment.", 0, null);
  }
  // Something else was working on the same payment right then (two presses at once), so this did nothing: asked again.
  if (res.status === 409 && tries < BUSY_WAITS_MS.length) {
    await new Promise((resolve) => setTimeout(resolve, BUSY_WAITS_MS[tries]));
    return stripe(secretKey, path, params, opts, tries + 1);
  }
  const json = (await res.json().catch(() => ({}))) as T & { error?: { message?: string; code?: string; decline_code?: string; payment_intent?: MemberPayment } };
  if (res.ok) return json;
  const e = json.error;
  throw new StripeCallError(e?.message ?? `Stripe returned ${res.status}.`, res.status, e?.decline_code ?? e?.code ?? null, e?.payment_intent ?? null);
}

/** A member's Stripe account, as far as getting paid goes. */
export type MemberStripeAccount = { id: string; charges_enabled: boolean; payouts_enabled: boolean; details_submitted: boolean };

/** Stripe's own flags: the account can take card payments (Stripe has what it needs to charge). */
export const canTakePayments = (a: Pick<MemberStripeAccount, "charges_enabled">) => a.charges_enabled === true;

/**
 * "Get paid": the member's Stripe account (made once, on their first press) and a fresh link to Stripe's own
 * onboarding form (identity and bank; single use, valid a few minutes, so made on each press). What they've
 * already given Stripe is never asked again. `memberId` makes a double press make ONE account.
 */
export async function memberOnboardingLink(
  secretKey: string,
  input: { memberId: string; accountId: string | null; email: string | null; businessName: string | null; returnUrl: string; refreshUrl: string },
): Promise<{ accountId: string; url: string }> {
  const accountId =
    input.accountId ??
    (
      await stripe<{ id: string }>(
        secretKey,
        "/accounts",
        {
          // Stripe's standard SaaS setup (its defaults, stated so they never drift): the member's own full Stripe
          // Dashboard, the member pays Stripe's fees, Stripe handles losses and collects what the law requires.
          controller: { stripe_dashboard: { type: "full" }, fees: { payer: "account" }, losses: { payments: "stripe" }, requirement_collection: "stripe" },
          capabilities: { card_payments: { requested: true }, transfers: { requested: true } },
          email: input.email ?? undefined,
          business_profile: input.businessName ? { name: input.businessName } : undefined,
          metadata: { member_id: input.memberId },
        },
        { idempotencyKey: `member-account-${input.memberId}` },
      )
    ).id;
  const link = await stripe<{ url: string }>(secretKey, "/account_links", { account: accountId, type: "account_onboarding", refresh_url: input.refreshUrl, return_url: input.returnUrl });
  return { accountId, url: link.url };
}

/** A customer's payment to a member, as Stripe has it (its messages carry the same). */
export type MemberPayment = {
  id: string;
  client_secret: string;
  status: string;
  amount: number;
  amount_received?: number;
  customer?: string | null;
  payment_method?: string | null;
  metadata?: Record<string, string>;
};

/** In cents: Stripe takes nothing under it by card. */
export const SMALLEST_CARD_PAYMENT = 50;

/** Stripe's word for a payment that can't be changed or tried anymore: it's paid, or cancelled. */
const SETTLED = "payment_intent_unexpected_state";

const onAnother = (payment: MemberPayment, customer: string | undefined): boolean => Boolean(payment.customer) && payment.customer !== customer;

/** Closed, or as it stands when another try settled it first. */
async function cancelPayment(secretKey: string, account: Account, at: string): Promise<MemberPayment> {
  try {
    return await stripe<MemberPayment>(secretKey, `${at}/cancel`, {}, { account });
  } catch (err) {
    if (err instanceof StripeCallError && err.code === SETTLED && err.payment) return err.payment;
    throw err;
  }
}

/**
 * A card payment to a member (a direct charge on their own account, no platform fee) or to the key's own account. The
 * amount is the caller's, read from its own records (never from the browser).
 *
 * `key` says what's being paid (an invoice, what's owed on it, which payment on it this is). The same key is the same
 * payment at Stripe, however often and whichever way it's tried (the card form, a saved card, autopay), and a payment
 * is only ever taken once: two tries at the same moment never charge twice. `about` goes with the key; the rest is
 * this try's own.
 *
 * By card (Apple Pay and Google Pay are cards): never a way that takes days, when it could be paid again meanwhile.
 * Paid in the customer's browser with Stripe's Payment Element (Stripe.js with the site's publishable key and
 * `stripeAccount` = this account), with Stripe's own card checks, 3-D Secure and decline reasons, or with a saved card
 * (confirmWithSavedCard). Its status can be "succeeded" already: another try was first.
 */
export async function memberPayment(
  secretKey: string,
  input: {
    account: Account;
    amountCents: number;
    key: string;
    about: Record<string, string>;
    description: string;
    receiptEmail: string | null;
    /** The customer on that account (saveCustomer) it's for: needed to save the card, or to use a saved one. */
    customer?: string;
    /** They chose to save the card they pay with, for later payments made without them there (autopay). */
    saveCard?: boolean;
    metadata?: Record<string, string>;
  },
): Promise<MemberPayment> {
  if (!Number.isInteger(input.amountCents) || input.amountCents < SMALLEST_CARD_PAYMENT) throw new StripeCallError("The amount is too small to pay by card.", 402, "amount_too_small");
  const { account, customer } = input;
  for (let key = input.key; ; ) {
    // Only what follows from the key: Stripe refuses one used again with anything else.
    const { id } = await stripe<MemberPayment>(secretKey, "/payment_intents", { amount: input.amountCents, currency: "usd", allowed_payment_method_types: { 0: "card" }, metadata: input.about }, { account, idempotencyKey: key });
    const at = `/payment_intents/${id}`;
    let now: MemberPayment;
    try {
      const thisTry = { description: input.description.slice(0, 1000), receipt_email: input.receiptEmail ?? "", customer, setup_future_usage: input.saveCard ? "off_session" : "", metadata: input.metadata };
      now = await stripe<MemberPayment>(secretKey, at, thisTry, { account });
    } catch (err) {
      if (!(err instanceof StripeCallError) || !err.payment || (err.code !== SETTLED && !onAnother(err.payment, customer))) throw err;
      now = err.payment;
    }
    // Stripe never moves a payment to another customer, and one whose customer was deleted can't be paid: closed for good.
    if (now.status.startsWith("requires_") && onAnother(now, customer)) now = await cancelPayment(secretKey, account, at);
    if (now.status !== "canceled") return now;
    key = `${input.key}-after-${id}`;
  }
}

export const getMemberPayment = (secretKey: string, input: { account: Account; id: string }) =>
  stripe<MemberPayment>(secretKey, `/payment_intents/${encodeURIComponent(input.id)}`, {}, { account: input.account, method: "GET" });

/** How much of a payment has gone back, as Stripe has it now: a refund can still fail later, and its messages come in any order. */
export async function memberRefunded(secretKey: string, input: { account: Account; id: string }): Promise<number> {
  const pi = await stripe<{ latest_charge?: { amount_refunded?: number } | null }>(secretKey, `/payment_intents/${encodeURIComponent(input.id)}`, { expand: { "0": "latest_charge" } }, { account: input.account, method: "GET" });
  return pi.latest_charge?.amount_refunded ?? 0;
}

/**
 * A payment (memberPayment) taken now with a card the customer saved: by them on their invoice (`there`; their bank may
 * still ask them to confirm: "requires_action", finished in their browser with Stripe.js), or without them (autopay, the
 * member's "Charge card on file"). A decline comes back as an error. `before`: another try had already taken it, so
 * this one took nothing.
 */
export async function confirmWithSavedCard(secretKey: string, input: { account: Account; id: string; paymentMethod: string; there: boolean }): Promise<MemberPayment & { before: boolean }> {
  try {
    const paid = await stripe<MemberPayment>(
      secretKey,
      `/payment_intents/${encodeURIComponent(input.id)}/confirm`,
      { payment_method: input.paymentMethod, off_session: input.there ? undefined : true },
      { account: input.account },
    );
    return { ...paid, before: false };
  } catch (err) {
    if (!(err instanceof StripeCallError) || (err.refused && err.code !== SETTLED)) throw err;
    // Another try was first, or the answer to this one got lost: the payment itself says.
    const now = err.payment ?? (await getMemberPayment(secretKey, input).catch(() => null));
    if (now?.status !== "succeeded") throw err;
    return { ...now, before: err.code === SETTLED };
  }
}

/**
 * Someone who pays, as a Stripe customer on the account they pay, so a card they choose to save is kept there. `key`:
 * our own id for them, so a double press makes ONE customer.
 */
export async function saveCustomer(secretKey: string, input: { account: Account; name: string | null; email: string | null; metadata: Record<string, string>; key: string }): Promise<string> {
  const c = await stripe<{ id: string }>(
    secretKey,
    "/customers",
    { name: input.name ?? undefined, email: input.email ?? undefined, metadata: input.metadata },
    { account: input.account, idempotencyKey: `customer-${input.key}` },
  );
  return c.id;
}

/** A saved card, as Stripe has it: what to show ("Visa ending 4242", its expiry). Never the card number. */
export type SavedCard = { id: string; customer?: string | null; card?: { brand?: string; last4?: string; exp_month?: number; exp_year?: number } };

export const getSavedCard = (secretKey: string, account: Account, paymentMethod: string) =>
  stripe<SavedCard>(secretKey, `/payment_methods/${encodeURIComponent(paymentMethod)}`, {}, { account, method: "GET" });

/** Removes a saved card from its customer: it can't be charged again. */
export async function removeSavedCard(secretKey: string, account: Account, paymentMethod: string): Promise<void> {
  await stripe(secretKey, `/payment_methods/${encodeURIComponent(paymentMethod)}/detach`, {}, { account });
}

/**
 * A new member's subscription: Stripe's own payment page (Checkout) for one plan (a price id from the site's own
 * settings, never from the browser), on the product's own Stripe account. What they told the sign-up form rides
 * along as metadata on the session and its subscription, so Stripe's messages carry it to the site's webhook,
 * which writes their member row only once they've paid. A free trial, if any, is set on the price in Stripe.
 */
export async function startSubscriptionCheckout(
  secretKey: string,
  input: { priceId: string; metadata: Record<string, string>; successUrl: string; cancelUrl: string } & ({ email: string } | { customer: string }),
): Promise<{ id: string; url: string }> {
  const session = await stripe<{ id: string; url: string | null }>(secretKey, "/checkout/sessions", {
    mode: "subscription",
    line_items: { "0": { price: input.priceId, quantity: "1" } },
    // A new member: the email they signed up with. A returning one (renewing): their own customer in Stripe.
    ...("customer" in input ? { customer: input.customer } : { customer_email: input.email }),
    metadata: input.metadata,
    subscription_data: { metadata: input.metadata },
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
  });
  if (!session.url) throw new StripeCallError("No payment page came back from Stripe.", 502, null);
  return { id: session.id, url: session.url };
}

/**
 * Stripe's own billing page (the customer portal) for one customer: their card, receipts, plan and cancelling, as
 * set in Stripe's settings. Single use and short-lived, so made on each press; `returnUrl` is where its back link goes.
 */
export async function billingPortal(secretKey: string, input: { customer: string; returnUrl: string }): Promise<string> {
  const session = await stripe<{ url: string }>(secretKey, "/billing_portal/sessions", { customer: input.customer, return_url: input.returnUrl });
  return session.url;
}

/** A subscription as Stripe has it now: who, its state, its plan and when the paid-for time runs out. */
export type SubscriptionNow = { id: string; customer: string; status: string; priceId: string | null; currentPeriodEnd: Date | null };

export type StripeSubscription = {
  id: string;
  customer: string | { id: string };
  status: string;
  created: number;
  metadata?: Record<string, string>;
  current_period_end?: number;
  items?: { data?: { price?: { id?: string }; current_period_end?: number }[] };
};

/** Stripe's subscription states as Pilot Light reads a member's (docs/site-conventions.md §8); null: leave them as they are. */
export function subscriptionStatus(stripeStatus: string): "trialing" | "active" | "past_due" | "canceled" | null {
  switch (stripeStatus) {
    case "trialing":
    case "active":
      return stripeStatus;
    // Unpaid: Stripe gave up retrying. Still past due, so Pilot Light's 30 days keep counting from the first miss.
    case "past_due":
    case "unpaid":
      return "past_due";
    // Paused: a free trial ended with no card. No access until they add one (then Stripe says active).
    case "canceled":
    case "incomplete_expired":
    case "paused":
      return "canceled";
    default:
      return null; // incomplete: the first payment hasn't gone through yet
  }
}

/**
 * A subscription's current state, read from Stripe rather than taken from a message: Stripe may send its messages
 * out of order or more than once, and the current state is right whichever arrives.
 */
export const getSubscription = async (secretKey: string, id: string): Promise<SubscriptionNow> => readSubscription(await stripe<StripeSubscription>(secretKey, `/subscriptions/${encodeURIComponent(id)}`, {}, { method: "GET" }));

/** The period's end sits on the subscription in Stripe's older API versions and on its item in newer ones. */
export function readSubscription(sub: StripeSubscription): SubscriptionNow {
  const item = sub.items?.data?.[0];
  const end = sub.current_period_end ?? item?.current_period_end;
  return { id: sub.id, customer: typeof sub.customer === "string" ? sub.customer : sub.customer.id, status: sub.status, priceId: item?.price?.id ?? null, currentPeriodEnd: end ? new Date(end * 1000) : null };
}

/** One plan as Stripe has it: its product's name and its recurring price. Never written into a site's code. */
export type SubscriptionPlan = { id: string; name: string; amountCents: number; currency: string; interval: "day" | "week" | "month" | "year"; intervalCount: number };

type StripePrice = { id: string; active: boolean; unit_amount: number | null; currency: string; recurring: { interval: SubscriptionPlan["interval"]; interval_count: number } | null; product: { name?: string } | string };

/**
 * The site's plans, read from Stripe in the order given (for a choice on the sign-up page). A price that's been
 * archived, isn't recurring or has no fixed amount is left out, since Checkout couldn't sell it.
 */
export async function subscriptionPlans(secretKey: string, priceIds: string[]): Promise<SubscriptionPlan[]> {
  const prices = await Promise.all(priceIds.map((id) => stripe<StripePrice>(secretKey, `/prices/${encodeURIComponent(id)}`, { expand: { "0": "product" } }, { method: "GET" })));
  return prices.flatMap((p) =>
    p.active && p.recurring && p.unit_amount != null && typeof p.product === "object" && p.product.name
      ? [{ id: p.id, name: p.product.name, amountCents: p.unit_amount, currency: p.currency, interval: p.recurring.interval, intervalCount: p.recurring.interval_count }]
      : [],
  );
}

const TOLERANCE_S = 300;

/**
 * Stripe signed this body with the endpoint's signing secret: `Stripe-Signature: t=<time>,v1=<hex>`, HMAC-SHA256
 * over "<time>.<raw body>". Older than 5 minutes is refused, so a captured request can't be replayed later.
 */
export function signedByStripe(header: string | null, body: string, secret: string, now = Date.now()): boolean {
  if (!header) return false;
  const parts = header.split(",").map((p) => p.trim().split("="));
  const t = Number(parts.find(([k]) => k === "t")?.[1]);
  const given = parts.filter(([k]) => k === "v1").map(([, v]) => v ?? "");
  if (!Number.isFinite(t) || !given.length || Math.abs(now / 1000 - t) > TOLERANCE_S) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${t}.${body}`).digest("hex"));
  return given.some((g) => {
    const b = Buffer.from(g);
    return b.length === expected.length && timingSafeEqual(b, expected);
  });
}

/** A Stripe event (v1), with the member's account it happened on (`account`, on a Connect endpoint). */
export type StripeEvent = { id: string; type: string; account?: string; data: { object: Record<string, unknown> & { id?: string; object?: string } } };

/** The event, if Stripe signed it; null otherwise (answer 400 and do nothing). */
export function stripeEvent(header: string | null, body: string, secret: string): StripeEvent | null {
  if (!signedByStripe(header, body, secret)) return null;
  try {
    const e = JSON.parse(body) as StripeEvent;
    return e && typeof e.id === "string" && typeof e.type === "string" && e.data?.object ? e : null;
  } catch {
    return null;
  }
}
