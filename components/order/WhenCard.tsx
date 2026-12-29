import { BOOKING_WINDOW_DAYS, leadTimeHours, SHORT_LABELS, type FulfillmentMethod } from "@/lib/fulfillment";
import { HOURS_A_DAY, hourLabel, monthDayLabel, shortDayLabel, weekdayLabel } from "@/lib/dates";
import { useCart } from "./CartProvider";
import CheckoutCard from "./CheckoutCard";
import DatePicker from "./DatePicker";
import { TextButton } from "../Button";
import { Note } from "../Card";
import { Problem } from "../form";
import type { useBooking } from "./use-booking";

/** The day the order is for: the calendar, and beside it the day chosen and why it can't be sooner. */
export default function WhenCard({ method, booking }: { method: FulfillmentMethod; booking: ReturnType<typeof useBooking> }) {
  const { shop, enriched } = useCart();
  const { config } = shop;
  const { day, picked, pick, first, last, today, afterCutoff, earliestOpen, status } = booking;
  const what = SHORT_LABELS[method];
  const notice = (item: (typeof enriched)[number]) => leadTimeHours(config, item.product);
  const slowest = enriched.reduce<(typeof enriched)[number] | null>((most, i) => (notice(i) > (most ? notice(most) : config.defaultLeadTimeHours) ? i : most), null);
  const cutoff = hourLabel(config.orderCutoffHour);

  return (
    <CheckoutCard
      id="when-heading"
      title="When would you like it?"
      under={
        <span className="text-muted">
          Pick any open day for your {what.toLowerCase()}, up to {BOOKING_WINDOW_DAYS} days ahead.
        </span>
      }
    >
      <div className="grid gap-6 sm:grid-cols-[minmax(0,21rem)_1fr] sm:items-start">
        <div className="space-y-3">
          <DatePicker value={day} onChange={pick} first={first} last={last} today={today} status={status} label={`${what} day`} />
          <Problem of="day" />
        </div>

        <Note big>
          <p className="eyebrow mb-2">{what} day</p>
          <div aria-live="polite">
            {day ? (
              <>
                <p className="font-serif text-3xl leading-tight">{weekdayLabel(day)}</p>
                <p className="font-brand text-lg font-semibold text-sage-text">{monthDayLabel(day)}</p>
              </>
            ) : (
              <p className="font-semibold">No open days for this cart</p>
            )}
            {picked && day && picked !== day && (
              <p className="mt-3 rounded-lg border-l-3 border-gold bg-surface px-3 py-2 text-sm">{shortDayLabel(picked)} isn&apos;t open for this order anymore, so we moved you to the next open day.</p>
            )}
          </div>

          <ul className="mt-4 space-y-1.5 text-sm text-muted">
            <li>
              Earliest for this order: <strong className="text-charcoal">{shortDayLabel(first)}</strong>
              {slowest ? ` — ${slowest.product.name} needs ${Math.round(notice(slowest) / HOURS_A_DAY)} days' notice.` : "."}
            </li>
            <li>{afterCutoff ? `It's past today's ${cutoff} cutoff, so the earliest day is one later.` : `Today's cutoff is ${cutoff} — after that, the earliest day moves back one.`}</li>
          </ul>

          {day && earliestOpen && day !== earliestOpen && (
            <div className="mt-4">
              <TextButton look="sage" onClick={() => pick(earliestOpen)}>
                Switch to the earliest day ({shortDayLabel(earliestOpen)})
              </TextButton>
            </div>
          )}
        </Note>
      </div>
    </CheckoutCard>
  );
}
