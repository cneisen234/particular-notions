// Server-side checkout. Prices and validates against the shop in the database
// (never trusting client money), saves the order, charges the card via Square
// Payments for card orders (cash orders are saved unpaid), then sends
// notifications.
//
// Server-only.

import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { orderItems, orders, payments } from "@/lib/db/schema";
import { square, locationId } from "@/lib/square";
import { getShop, orderedOn } from "@/lib/shop";
import { asPackSize, getProduct, isOrderable, packOption, type Shop } from "@/lib/inventory";
import { computeOrder, normalizeCode, type CartLine } from "@/lib/pricing";
import { couponForCode } from "@/lib/coupons";
import {
  validateDeliveryAddress,
  bookingWindow,
  dayLabel,
  isIsoDay,
  orderLeadTimeHours,
  isFulfillmentMethodAvailable,
  isPaymentMethodAvailable,
  type FulfillmentMethod,
  type PaymentMethod,
} from "@/lib/fulfillment";
import { notifyNewOrder } from "@/lib/notifications";
import { notifyChange } from "@/lib/pilot-light";
import { formatCents } from "@/lib/money";

export type Customer = { name: string; email: string; phone?: string; note?: string };
export type DeliveryAddress = {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  zip: string;
};

export type CheckoutInput = {
  lines: CartLine[];
  method: FulfillmentMethod;
  payment: PaymentMethod;
  customer: Customer;
  address?: DeliveryAddress;
  /** The pickup/delivery day the customer chose (YYYY-MM-DD). */
  fulfillmentDate?: string;
  /** Square card token (required for card payments). */
  sourceId?: string;
  /** A coupon code the customer entered, if any. */
  couponCode?: string;
};

/** Validation failure the client can act on (paused / sold out / bad fields). */
export class OrderError extends Error {
  problems: string[];
  soldOut: string[];
  paused: boolean;
  constructor(problems: string[], soldOut: string[] = [], paused = false) {
    super(problems.join(" "));
    this.name = "OrderError";
    this.problems = problems;
    this.soldOut = soldOut;
    this.paused = paused;
  }
}

/** Card charge failed. */
export class PaymentError extends Error {
  constructor(message = "Payment could not be processed.") {
    super(message);
    this.name = "PaymentError";
  }
}

/**
 * Re-check the cart against the shop, the kill switch, and what's left of each
 * item's daily limit for the order's day (`left`: productId → count left that day;
 * `day`: that day's label, e.g. "Thursday, November 6").
 */
export function validateOrder(shop: Shop, input: CheckoutInput, left: Map<string, number>, day: string): void {
  const { config } = shop;
  if (!config.acceptingOrders) {
    throw new OrderError([config.pausedMessage], [], true);
  }
  if (!Array.isArray(input.lines) || input.lines.length === 0) {
    throw new OrderError(["Your cart is empty."]);
  }

  const problems: string[] = [];
  const soldOut: string[] = [];
  // Each product's daily limit is shared by all its packs in the cart.
  const used = new Map<string, number>();

  for (const line of input.lines) {
    const product = getProduct(shop, line.productId);
    if (!product) {
      problems.push("An item in your cart is no longer available.");
      soldOut.push(line.productId);
      continue;
    }
    if (!Number.isInteger(line.qty) || line.qty <= 0) {
      problems.push(`Invalid quantity for ${product.name}.`);
      continue;
    }
    const option = packOption(product, asPackSize(line.pack));
    if (!option || (line.pack != null && option.size === null)) {
      problems.push(`${product.name} isn't sold in that size.`);
      soldOut.push(product.id);
      continue;
    }
    // Slicing that was switched off for the product since it went in the cart: never charged, never sliced unasked.
    if (line.sliced === true && !product.canSlice) {
      problems.push(`${product.name} can't be pre-sliced anymore. Please turn that off in your cart.`);
      continue;
    }
    used.set(product.id, (used.get(product.id) ?? 0) + option.limitUnits * line.qty);
  }

  for (const [id, units] of used) {
    const product = getProduct(shop, id)!;
    const remaining = left.get(id) ?? 0;
    if (!isOrderable(product)) {
      problems.push(`${product.name} is sold out.`);
      soldOut.push(id);
    } else if (remaining <= 0) {
      problems.push(`${product.name} is booked up for ${day}. Please pick another day.`);
      soldOut.push(id);
    } else if (units > remaining) {
      problems.push(`Only ${remaining} of ${product.name} left for ${day}. Please pick another day or take fewer.`);
      soldOut.push(id);
    }
  }

  if (!isFulfillmentMethodAvailable(input.method)) {
    problems.push("That fulfillment method isn't available.");
  }
  if (input.method === "delivery") {
    const a = input.address;
    if (!a?.line1?.trim() || !a?.city?.trim() || !a?.state?.trim() || !a?.zip?.trim()) {
      problems.push("Please enter your full delivery address.");
    } else {
      const r = validateDeliveryAddress(config, { city: a.city, state: a.state, zip: a.zip });
      if (!r.ok) problems.push(r.reason);
    }
  }

  if (!isPaymentMethodAvailable(config, input.payment)) {
    problems.push("That payment method isn't available.");
  }
  if (input.payment === "card" && !input.sourceId) {
    problems.push("Missing card details.");
  }
  if (!input.customer?.name?.trim() || !input.customer?.email?.trim()) {
    problems.push("Please enter your name and email.");
  }

  if (problems.length > 0) {
    throw new OrderError([...new Set(problems)], [...new Set(soldOut)]);
  }
}

export type PlacedOrder = {
  orderId: string;
  method: FulfillmentMethod;
  payment: PaymentMethod;
  subtotalCents: number;
  discountCents: number;
  couponCode: string | null;
  deliveryFeeCents: number;
  cardSurchargeCents: number;
  totalCents: number;
  scheduleLabel: string;
  paymentId?: string;
};

function makeShortId(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
}

/**
 * The customer's chosen day, if it's a real day inside the booking window. The
 * first day can move while they're checking out (the cutoff passes), so a day
 * that's now too early says which day is the earliest instead of moving theirs.
 */
function checkDay(chosen: unknown, window: ReturnType<typeof bookingWindow>): string {
  if (!isIsoDay(chosen)) throw new OrderError(["Please choose a pickup or delivery day."]);
  if (chosen < window.first) {
    throw new OrderError([`${dayLabel(chosen)} is no longer available — the earliest day for this order is now ${window.earliest.label}. Please pick a new day.`]);
  }
  if (chosen > window.last) {
    throw new OrderError([`We take orders up to ${dayLabel(window.last)}. Please pick an earlier day.`]);
  }
  return chosen;
}

/** One order saved at a time, so two orders can't both take the last of an item. */
const ORDER_LOCK = 72_014_001;

/** Validate, save, charge (card only), notify, and return the placed order. */
export async function placeOrder(input: CheckoutInput): Promise<PlacedOrder> {
  const now = new Date();
  const shortId = makeShortId();

  // Saved first (holding the item counts for the order's day), then charged.
  const saved = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${ORDER_LOCK})`);
    const shop = await getShop(now, tx);
    const ordered = (input.lines ?? []).map((l) => getProduct(shop, l.productId)).filter((p): p is NonNullable<typeof p> => Boolean(p));
    // The customer's day must be inside the order's booking window, whose first
    // day honors the longest lead time in the cart.
    const day = checkDay(input.fulfillmentDate, bookingWindow(shop.config, now, orderLeadTimeHours(shop.config, ordered)));
    const label = dayLabel(day);
    const counts = await orderedOn([day], tx);
    const left = new Map(ordered.map((p) => [p.id, Math.max(0, p.dailyLimit - (counts.get(`${p.id}|${day}`) ?? 0))]));
    validateOrder(shop, input, left, label);

    // A code they entered must still be good: never charge them without the discount they saw.
    const entered = normalizeCode(typeof input.couponCode === "string" ? input.couponCode : "");
    const coupon = await couponForCode(entered, tx);
    if (entered && !coupon) throw new OrderError(["That coupon code isn't valid anymore. Remove it to place your order."]);

    // Authoritative totals from the shop — client money is ignored.
    const totals = computeOrder(shop, input.lines, input.method, input.payment, coupon);
    if (totals.totalCents <= 0) throw new OrderError(["Order total is invalid."]);

    const address = input.method === "delivery" ? input.address! : undefined;
    const [order] = await tx
      .insert(orders)
      .values({
        shortId,
        method: input.method,
        fulfillmentDate: day,
        customerName: input.customer.name.trim(),
        customerEmail: input.customer.email.trim().toLowerCase(),
        customerPhone: input.customer.phone?.trim() || null,
        note: input.customer.note?.trim() || null,
        addressLine1: address?.line1.trim() ?? null,
        addressLine2: address?.line2?.trim() || null,
        city: address?.city.trim() ?? null,
        state: address?.state.trim().toUpperCase() ?? null,
        zip: address?.zip.trim() ?? null,
        subtotalCents: totals.subtotalCents,
        discountCents: totals.discountCents,
        couponCode: totals.couponCode,
        deliveryFeeCents: totals.deliveryFeeCents,
        cardSurchargeCents: totals.cardSurchargeCents,
        totalCents: totals.totalCents,
      })
      .returning({ id: orders.id });
    await tx.insert(orderItems).values(
      totals.lines.map((l) => ({
        orderId: order.id,
        productId: l.productId,
        productName: l.name,
        unitPriceCents: l.unitPriceCents,
        qty: l.qty,
        packSize: l.pack,
        dailyLimitUsed: l.limitUnits,
        sliced: l.sliced,
        slicingCents: l.slicingCents,
        lineTotalCents: l.lineTotalCents,
      })),
    );
    const [payment] = await tx
      .insert(payments)
      .values({ orderId: order.id, method: input.payment, status: "pending", amountCents: totals.totalCents })
      .returning({ id: payments.id });
    return { orderId: order.id, paymentRowId: payment.id, totals, scheduleLabel: label, pickup: shop.config.pickup };
  });

  let paymentId: string | undefined;
  if (input.payment === "card") {
    try {
      const payment = await square().payments.create({
        idempotencyKey: crypto.randomUUID(),
        sourceId: input.sourceId!,
        amountMoney: { amount: BigInt(saved.totals.totalCents), currency: "USD" as const },
        locationId: locationId(),
        autocomplete: true,
        note: `Megan's Sourdough order ${shortId} (${input.method})`,
      });
      paymentId = payment.payment?.id;
      if (payment.payment?.status !== "COMPLETED") {
        throw new PaymentError();
      }
    } catch (err) {
      // Never charged: the order didn't happen, so its items go back.
      await db.delete(orders).where(eq(orders.id, saved.orderId));
      if (err instanceof PaymentError) throw err;
      console.error("[checkout] Square charge failed:", err);
      throw new PaymentError();
    }
    await db
      .update(payments)
      .set({ status: "completed", squarePaymentId: paymentId ?? null, updatedAt: new Date() })
      .where(eq(payments.id, saved.paymentRowId))
      .catch((err) => console.error("[checkout] couldn't record the card payment:", err));
  }

  // Tell Pilot Light about every order, cash included. The order's own rows are
  // already in ops.events (the change triggers), but Pilot Light only looks when
  // nudged, and nothing else nudges it for a cash order. Never fails checkout.
  const pinged = notifyChange({ type: "order.placed", ref: { table: "orders", id: saved.orderId }, key: `order:${saved.orderId}` }).catch((err) =>
    console.error("[checkout] Couldn't tell Pilot Light about the order:", err),
  );

  // Notifications (email) — best-effort, never throw. Order is already placed.
  await notifyNewOrder({
    orderId: shortId,
    method: input.method,
    payment: input.payment,
    customerName: input.customer.name,
    customerEmail: input.customer.email,
    customerPhone: input.customer.phone || undefined,
    note: input.customer.note || undefined,
    address: input.method === "delivery" ? input.address : undefined,
    lines: saved.totals.lines.map((l) => ({
      // Pre-sliced: what slicing added, so the shop and the customer both see it.
      name: l.slicingCents > 0 ? `${l.name} (includes ${formatCents(l.slicingCents)} slicing)` : l.name,
      qty: l.qty,
      lineTotalCents: l.lineTotalCents,
    })),
    subtotalCents: saved.totals.subtotalCents,
    discountCents: saved.totals.discountCents,
    couponCode: saved.totals.couponCode,
    deliveryFeeCents: saved.totals.deliveryFeeCents,
    cardSurchargeCents: saved.totals.cardSurchargeCents,
    totalCents: saved.totals.totalCents,
    scheduleLabel: saved.scheduleLabel,
    pickup: saved.pickup,
  }).catch((err) => {
    console.error("[checkout] notifyNewOrder threw unexpectedly:", err);
    return { ownerAlerted: false };
  });
  await pinged;

  return {
    orderId: shortId,
    method: input.method,
    payment: input.payment,
    subtotalCents: saved.totals.subtotalCents,
    discountCents: saved.totals.discountCents,
    couponCode: saved.totals.couponCode,
    deliveryFeeCents: saved.totals.deliveryFeeCents,
    cardSurchargeCents: saved.totals.cardSurchargeCents,
    totalCents: saved.totals.totalCents,
    scheduleLabel: saved.scheduleLabel,
    paymentId,
  };
}
