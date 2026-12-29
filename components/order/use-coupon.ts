import { useEffect, useState } from "react";
import { SECOND } from "@/lib/dates";
import type { CouponMatch } from "@/lib/pricing";

const TYPING_STOPPED = 0.35 * SECOND;

/** What the shop says about a code, once the typing stops: the coupon, null when there's no such one, undefined until it's known. */
export function useCoupon(code: string): CouponMatch | null | undefined {
  const [known, setKnown] = useState<{ code: string; coupon: CouponMatch | null }>();
  useEffect(() => {
    if (!code) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/order/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ couponCode: code }), signal: stop.signal });
        if (res.ok) setKnown({ code, coupon: (await res.json()).coupon });
      } catch (err) {
        // The checkout looks at the code again, so an order never goes through without the discount.
        if (!stop.signal.aborted) console.error("[coupon] The code couldn't be checked:", err);
      }
    }, TYPING_STOPPED);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [code]);
  return known?.code === code ? known.coupon : undefined;
}
