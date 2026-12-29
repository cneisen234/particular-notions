import { OrderRefused, PaymentUnclear, placeOrder } from "@/lib/checkout";
import { isHuman, NOT_HUMAN } from "@/lib/recaptcha";
import { refuse } from "@/lib/refuse";

// An unclear payment is asked about again after the page has its answer.
export const maxDuration = 300;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return refuse(400, { message: "Something went wrong. Please try again." });
  if (!(await isHuman(request, body.token, "checkout"))) return refuse(400, { message: NOT_HUMAN, refresh: true });
  try {
    return Response.json({ ok: true, ...(await placeOrder(body)) });
  } catch (err) {
    if (err instanceof OrderRefused) return refuse(409, { message: err.message, ...err.more });
    if (err instanceof PaymentUnclear) return refuse(503, { message: err.message, unclear: true });
    console.error("[checkout] An order failed:", err);
    return refuse(500, { message: "We couldn’t tell if your order went through. Press the button again: it won’t be placed twice.", unclear: true });
  }
}
