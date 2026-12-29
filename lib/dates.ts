// Days are written YYYY-MM-DD, as orders store them, and worked out at noon UTC, so a clock change never moves one.

export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOURS_A_DAY = 24;

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function dayDate(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
}

/** A real calendar day: February 30 isn't one. */
export function isDay(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const date = dayDate(v);
  return !Number.isNaN(date.getTime()) && isoDate(date) === v;
}

export function addDays(day: string, n: number): string {
  const d = dayDate(day);
  d.setUTCDate(d.getUTCDate() + n);
  return isoDate(d);
}

export const weekdayNumber = (day: string): number => dayDate(day).getUTCDay();

export const monthOf = (day: string): string => `${day.slice(0, 7)}-01`;

export function addMonths(month: string, n: number): string {
  const d = dayDate(month);
  d.setUTCMonth(d.getUTCMonth() + n, 1);
  return isoDate(d);
}

/** The same day `n` months on, or that month's last day when it's shorter. */
export function shiftMonths(day: string, n: number): string {
  const target = addMonths(monthOf(day), n);
  const lastOfTarget = addDays(addMonths(target, 1), -1);
  const want = `${target.slice(0, 8)}${day.slice(8)}`;
  return want > lastOfTarget ? lastOfTarget : want;
}

const written = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...options });
  return (day: string) => format.format(dayDate(day));
};

/** "Thursday, November 6" */
export const dayLabel = written({ weekday: "long", month: "long", day: "numeric" });
/** "Thu, Nov 6" */
export const shortDayLabel = written({ weekday: "short", month: "short", day: "numeric" });
/** "Thursday" */
export const weekdayLabel = written({ weekday: "long" });
/** "November 6" */
export const monthDayLabel = written({ month: "long", day: "numeric" });
/** "November 2026" */
export const monthLabel = written({ month: "long", year: "numeric" });

/** "6 PM" for 18. */
export function hourLabel(hour: number): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", hour: "numeric" }).format(Date.UTC(2000, 0, 1, hour));
}

/** The day and hour it is in a time zone. */
export function nowIn(timeZone: string, now: Date): { day: string; hour: number } {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value;
  return { day: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")) };
}
