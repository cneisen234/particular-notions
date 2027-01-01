"use client";

import Image from "next/image";
import { useState, useSyncExternalStore } from "react";
import { addDays, dayLabel, hourLabel, nowIn, shortDayLabel, weekdayLabel } from "@/lib/dates";
import { bookingWindow } from "@/lib/fulfillment";
import { lastDayToOrder, RACK_DAYS, type RackLoaf, type RackStock } from "@/lib/rack";
import { Button } from "../Button";
import { Section } from "../Page";
import Title from "../Title";

/** As many of a kind as the rack has room for; the words have the real number. */
const MOST_DRAWN = 8;
/** In hundredths of a loaf's place on the rack. */
const LOAF_STEP = 21;
const LAST_LOAF_AT = 63;
const FIRST_LOAF_AT = -18;

const never = () => () => {};

/** How many of each bread Megan can still bake, for the first days it can be ready. The day is picked by its bread clip. */
export default function Rack({ stock }: { stock: RackStock }) {
  const { config, leadHours, loaves } = stock;
  // The page may have been made a moment before the cutoff, so the browser works the days out again.
  const now = useSyncExternalStore(
    never,
    () => `${nowIn(config.timeZone, new Date()).day} ${bookingWindow(config, new Date(), leadHours).first}`,
    () => "",
  );
  const [today, earliest] = now ? now.split(" ") : ["", stock.days[0]];
  const days = stock.days.filter((d) => d >= earliest).slice(0, RACK_DAYS);
  const [picked, setPicked] = useState<string | null>(null);
  const day = picked && days.includes(picked) ? picked : days[0];
  if (!day) return null;

  const orderBy = lastDayToOrder(config, leadHours, day);
  const when = orderBy === today ? "today" : today && orderBy === addDays(today, 1) ? "tomorrow" : weekdayLabel(orderBy);
  return (
    <section aria-labelledby="rack-title">
      <Section room="above" width="6xl">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2" aria-live="polite">
          <Title as="h2" look="rack" id="rack-title">
            Baking for {weekdayLabel(day)}
          </Title>
          <p className="text-lg text-muted">
            Every loaf is baked after you order.{" "}
            <strong className="block text-charcoal">
              Order by {hourLabel(config.orderCutoffHour)} {when}, ready {weekdayLabel(day)}.
            </strong>
          </p>
        </div>
      </Section>

      <ul className="rack">
        {loaves.map((loaf) => (
          <Kind key={loaf.id} loaf={loaf} left={loaf.left[day] ?? 0} />
        ))}
      </ul>

      <Section room="below" width="6xl">
        <div className="flex flex-wrap items-center justify-between gap-8">
          <div role="group" aria-labelledby="rack-days">
            <p id="rack-days" className="mb-4 font-brand text-lg font-semibold">
              Day you want it
            </p>
            <div className="flex flex-wrap gap-4">
              {days.map((d) => (
                <Clip key={d} day={d} chosen={d === day} onChoose={() => setPicked(d)} />
              ))}
            </div>
          </div>
          <Button href="/order">Order Online</Button>
        </div>
      </Section>
    </section>
  );
}

function Kind({ loaf, left }: { loaf: RackLoaf; left: number }) {
  const most = Math.min(MOST_DRAWN, Math.max(...Object.values(loaf.left)));
  const step = most > 1 ? Math.min(LOAF_STEP, LAST_LOAF_AT / (most - 1)) : 0;
  return (
    <li className="rack-kind">
      {Array.from({ length: most }, (_, i) => (
        <Image key={i} src={`/loaves/${loaf.picture}-end.webp`} alt="" width={600} height={420} sizes="(min-width: 768px) 18vw, 36vw" className={`rack-loaf ${i < left ? "" : "rack-loaf-gone"}`} style={{ left: `${FIRST_LOAF_AT + i * step}%` }} />
      ))}
      {/* What's baked into it, on both sides: a bread with one thing has that twice. */}
      {loaf.baked.length > 0 &&
        [loaf.baked[0], loaf.baked.at(-1)].map((name, i) => (
          <div key={i} className={`rack-baked ${i ? "rack-baked-right" : ""}`}>
            <Image src={`/ingredients/${name}.webp`} alt="" fill sizes="(min-width: 768px) 9vw, 18vw" className={`object-contain object-bottom ${i && loaf.baked.length === 1 ? "rack-baked-twin" : ""}`} />
          </div>
        ))}
      <p className="rack-name">
        {loaf.name}
        <span className="block font-brand text-sm font-semibold md:text-base">{left ? `Room for ${left} more` : "Fully booked"}</span>
      </p>
    </li>
  );
}

/** The clip that closes a bread bag, with a day printed on it. */
function Clip({ day, chosen, onChoose }: { day: string; chosen: boolean; onChoose: () => void }) {
  const [weekday, monthDay] = shortDayLabel(day).split(", ");
  return (
    <button type="button" aria-pressed={chosen} aria-label={dayLabel(day)} onClick={onChoose} className="clip">
      <svg viewBox="0 0 112 118" className="absolute inset-0 size-full" aria-hidden="true">
        <path d="M14 3H42Q47 3 47 8V15Q47 19 44 21A15 15 0 1 0 68 21Q65 19 65 15V8Q65 3 70 3H98L109 14V104L98 115H14L3 104V14Z" />
      </svg>
      <span className="relative mt-11 block text-xl leading-tight font-bold">{weekday}</span>
      <span className="relative block text-sm">{monthDay}</span>
    </button>
  );
}
