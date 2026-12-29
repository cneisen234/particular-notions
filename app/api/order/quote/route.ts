// Whether a coupon code is good, and what it gives. The money itself is worked out by computeOrder, here and at checkout.

import { couponForCode } from "@/lib/coupons";
import { typed } from "@/lib/details";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  return Response.json({ coupon: await couponForCode(typed(body?.couponCode)) });
}
