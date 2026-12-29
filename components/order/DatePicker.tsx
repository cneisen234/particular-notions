"use client";

// The days an order can be for, a month at a time. The keyboard moves as in any calendar (WAI-ARIA's date grid): one stop
// for Tab, arrows by day and week, Home and End within the week, Page Up and Down by month.

import { useEffect, useRef, useState } from "react";
import { addDays, addMonths, dayLabel, monthLabel, monthOf, shiftMonths, weekdayNumber } from "@/lib/dates";
import { RoundButton } from "../Button";
import Icon from "../Icon";
import Title from "../Title";

export type DayStatus = "available" | "booked" | "closed";

type Props = {
  value: string | null;
  onChange: (day: string) => void;
  /** The days that can be booked, from and to. */
  first: string;
  last: string;
  today: string;
  /** Whether a day inside [first, last] can take this order. */
  status: (day: string) => DayStatus;
  /** Names the grid for assistive tech, e.g. "Pickup day". */
  label: string;
};

const WEEKDAYS = [
  ["S", "Sunday"],
  ["M", "Monday"],
  ["T", "Tuesday"],
  ["W", "Wednesday"],
  ["T", "Thursday"],
  ["F", "Friday"],
  ["S", "Saturday"],
] as const;

/** The month's days in weeks (Sunday first), padded with nulls. */
function monthWeeks(month: string): (string | null)[][] {
  const lead = weekdayNumber(month);
  const end = addMonths(month, 1);
  const cells: (string | null)[] = Array(lead).fill(null);
  for (let d = month; d < end; d = addDays(d, 1)) cells.push(d);
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

const clamp = (day: string, lo: string, hi: string) => (day < lo ? lo : day > hi ? hi : day);

export default function DatePicker({ value, onChange, first, last, today, status, label }: Props) {
  const [month, setMonth] = useState(() => monthOf(value ?? first));
  const [focusDay, setFocusDay] = useState(() => value ?? first);
  const keyboardMove = useRef(false);
  const buttons = useRef(new Map<string, HTMLButtonElement>());

  // Follow the chosen day when it changes from outside (e.g. moved to the new earliest day).
  const [seenValue, setSeenValue] = useState(value);
  if (value !== seenValue) {
    setSeenValue(value);
    if (value) {
      setFocusDay(value);
      setMonth(monthOf(value));
    }
  }

  // The tab stop stays inside the bookable range (the range can shrink as the cutoff passes).
  const tabDay = clamp(focusDay, first, last);

  useEffect(() => {
    if (!keyboardMove.current) return;
    keyboardMove.current = false;
    buttons.current.get(tabDay)?.focus();
  }, [tabDay]);

  const firstMonth = monthOf(first);
  const lastMonth = monthOf(last);
  const canPrev = month > firstMonth;
  const canNext = month < lastMonth;

  function moveFocus(to: string) {
    const next = clamp(to, first, last);
    keyboardMove.current = true;
    setFocusDay(next);
    setMonth(monthOf(next));
  }

  function onKeyDown(e: React.KeyboardEvent, day: string) {
    const weekday = weekdayNumber(day);
    const moves: Record<string, () => string> = {
      ArrowLeft: () => addDays(day, -1),
      ArrowRight: () => addDays(day, 1),
      ArrowUp: () => addDays(day, -7),
      ArrowDown: () => addDays(day, 7),
      Home: () => addDays(day, -weekday),
      End: () => addDays(day, 6 - weekday),
      PageUp: () => shiftMonths(day, e.shiftKey ? -12 : -1),
      PageDown: () => shiftMonths(day, e.shiftKey ? 12 : 1),
    };
    const move = moves[e.key];
    if (!move) return;
    e.preventDefault();
    moveFocus(move());
  }

  function goMonth(n: number) {
    const target = addMonths(month, n);
    setMonth(target);
    let d = clamp(target, first, last);
    const end = addMonths(target, 1);
    while (d < end && d <= last && status(d) !== "available") d = addDays(d, 1);
    setFocusDay(d < end && d <= last ? d : clamp(target, first, last));
  }

  const weeks = monthWeeks(month);
  const titleId = `cal-title-${label.replace(/\W+/g, "-").toLowerCase()}`;
  const monthHasBooked = weeks.flat().some((d) => d && d >= first && d <= last && status(d) === "booked");

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-3">
        <Title as="h3" look="month" id={titleId} aria-live="polite">
          {monthLabel(month)}
        </Title>
        <div className="flex items-center gap-1">
          {(
            [
              [-1, "left", canPrev, "Previous month"],
              [1, "right", canNext, "Next month"],
            ] as const
          ).map(([n, dir, enabled, name]) => (
            <RoundButton key={dir} size={40} look="plain" label={name} onClick={() => goMonth(n)} disabled={!enabled}>
              <Icon name={dir} size={18} />
            </RoundButton>
          ))}
        </div>
      </div>

      <table role="grid" aria-label={`${label}, ${monthLabel(month)}`} className="w-full border-collapse table-fixed">
        <thead>
          <tr>
            {WEEKDAYS.map(([short, full], i) => (
              <th key={i} scope="col" abbr={full} className="pb-2 font-brand text-xs font-semibold text-muted">
                <span aria-hidden="true">{short}</span>
                <span className="sr-only">{full}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, w) => (
            <tr key={w}>
              {week.map((day, i) => {
                if (!day) return <td key={i} />;
                const inRange = day >= first && day <= last;
                const s: DayStatus = inRange ? status(day) : "closed";
                const selected = day === value;
                const isToday = day === today;
                const note = s === "booked" ? ", booked up" : s === "closed" ? ", not available" : "";
                return (
                  <td key={day} aria-selected={selected} className="p-0.5 text-center">
                    <button
                      type="button"
                      ref={(el) => {
                        if (el) buttons.current.set(day, el);
                        else buttons.current.delete(day);
                      }}
                      tabIndex={day === tabDay ? 0 : -1}
                      disabled={!inRange}
                      aria-disabled={s !== "available"}
                      aria-current={isToday ? "date" : undefined}
                      aria-label={`${dayLabel(day)}${isToday ? ", today" : ""}${note}`}
                      onClick={() => {
                        setFocusDay(day);
                        if (s === "available") onChange(day);
                      }}
                      onKeyDown={(e) => onKeyDown(e, day)}
                      data-status={s}
                      data-selected={selected || undefined}
                      className="cal-day relative mx-auto flex w-full max-w-11 aspect-square items-center justify-center rounded-full transition-colors"
                    >
                      {Number(day.slice(8))}
                      {isToday && <span aria-hidden="true" className="cal-today absolute bottom-1 h-1 w-1 rounded-full" />}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      {monthHasBooked && (
        <p className="mt-3 flex items-center gap-2 text-xs text-muted">
          <span data-status="booked" className="cal-day cal-example inline-flex h-6 w-6 items-center justify-center rounded-full" aria-hidden="true">
            14
          </span>
          Booked up — try another day
        </p>
      )}
    </div>
  );
}
