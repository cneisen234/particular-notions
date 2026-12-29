// A shop's card payments through Square (docs/site-module.md, "Taking a card with Square"). An order is saved first, and
// its id is the payment's key at Square: asked again, by a second press or because no answer came, Square charges once
// and gives its first answer back. No answer is never a "no". Standalone: only fetch.

const HOSTS = { production: "https://connect.squareup.com", sandbox: "https://connect.squareupsandbox.com" };
const TIMEOUT_MS = 15_000;
const TRIES_AFTER_MS = [0, 1_000, 3_000];

export type SquareAccount = { token: string; locationId: string; environment: keyof typeof HOSTS };

/** `declined`: the card's bank said no. "unknown": the money may have been taken; asking again with the same input tells. */
export type SquareCharge = { outcome: "paid"; paymentId: string } | { outcome: "refused"; declined: boolean } | { outcome: "unknown" };

type Answer = { payment?: { id: string; status: string }; errors?: { category: string; code: string }[] };

function read(status: number, { payment, errors = [] }: Answer): SquareCharge {
  if (payment?.status === "COMPLETED") return { outcome: "paid", paymentId: payment.id };
  if (payment?.status === "FAILED" || payment?.status === "CANCELED") return { outcome: "refused", declined: true };
  const saysNo = status >= 400 && status < 500 && ![408, 409, 429].includes(status) && errors.length > 0;
  // This key was used with another card: what came of that one isn't known here.
  if (!saysNo || errors.some((e) => e.code === "IDEMPOTENCY_KEY_REUSED")) return { outcome: "unknown" };
  const declined = errors.some((e) => e.category === "PAYMENT_METHOD_ERROR");
  if (!declined) console.error("[square] The payment was refused:", errors.map((e) => `${e.category}/${e.code}`).join(", "));
  return { outcome: "refused", declined };
}

/** Takes a card payment for an order. `sourceId`: the card, from Square's own form in the browser. */
export async function chargeWithSquare(account: SquareAccount, order: { id: string; sourceId: string; amountCents: number; note: string }): Promise<SquareCharge> {
  const body = JSON.stringify({
    idempotency_key: order.id,
    reference_id: order.id,
    source_id: order.sourceId,
    amount_money: { amount: order.amountCents, currency: "USD" },
    location_id: account.locationId,
    autocomplete: true,
    note: order.note,
  });
  for (const wait of TRIES_AFTER_MS) {
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    try {
      const res = await fetch(`${HOSTS[account.environment]}/v2/payments`, {
        method: "POST",
        headers: { authorization: `Bearer ${account.token}`, "content-type": "application/json" },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const charge = read(res.status, (await res.json()) as Answer);
      if (charge.outcome !== "unknown") return charge;
    } catch (err) {
      console.error("[square] No answer to a payment, asking again:", err);
    }
  }
  return { outcome: "unknown" };
}
