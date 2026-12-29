import { useCallback, useEffect, useMemo, useState } from "react";
import { addDays, MINUTE, nowIn } from "@/lib/dates";
import { bookingWindow, orderLeadTimeHours } from "@/lib/fulfillment";
import { cartUnits, shortOn } from "@/lib/inventory";
import { useCart } from "./CartProvider";
import type { DayStatus } from "./DatePicker";

/** The days this cart can be for. `day`: the one picked while it still has room, else the earliest that does. */
export function useBooking(picked: string | null, pick: (day: string) => void) {
  const { shop, enriched } = useCart();
  const { config } = shop;
  // The earliest day moves on when the cutoff passes, also with the page open.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), MINUTE);
    return () => clearInterval(timer);
  }, []);

  const { first, last, afterCutoff } = useMemo(() => bookingWindow(config, now, orderLeadTimeHours(config, enriched.map((i) => i.product))), [config, now, enriched]);
  const units = useMemo(() => cartUnits(shop, enriched), [shop, enriched]);
  const status = useCallback((day: string): DayStatus => (day < first || day > last ? "closed" : shortOn(shop, units, day).length ? "booked" : "available"), [shop, units, first, last]);
  const earliestOpen = useMemo(() => {
    for (let day = first; day <= last; day = addDays(day, 1)) if (status(day) === "available") return day;
    return null;
  }, [first, last, status]);
  const day = picked && status(picked) === "available" ? picked : earliestOpen;
  return { day, picked, pick, first, last, afterCutoff, today: nowIn(config.timeZone, now).day, earliestOpen, status };
}
