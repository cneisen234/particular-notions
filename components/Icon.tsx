const ICONS = {
  mail: [24, "M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"],
  box: [24, "M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4"],
  check: [24, "M20 6L9 17l-5-5"],
  close: [24, "M6 18L18 6M6 6l12 12"],
  down: [24, "M19 9l-7 7-7-7"],
  left: [20, "M12.5 15 7.5 10l5-5"],
  right: [20, "M7.5 5l5 5-5 5"],
  calendar: [20, "M5.5 4.5h9A2.5 2.5 0 0 1 17 7v7.5a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 3 14.5V7a2.5 2.5 0 0 1 2.5-2.5zM3 8.5h14M7 2.75v3.5M13 2.75v3.5"],
  loaf: [64, "M12 34c0-8.8 9-15 20-15s20 6.2 20 15c0 1.9-1.6 3-3.6 3H15.6C13.6 37 12 35.9 12 34ZM15 37v10.5C15 50 17 52 19.5 52h25c2.5 0 4.5-2 4.5-4.5V37M26 25l-3 7M36 24l-3 8M46 25l-3 7"],
} as const satisfies Record<string, readonly [box: number, path: string]>;

export type IconName = keyof typeof ICONS;

/** A line drawing, in the color of the words around it. `size`: in pixels. `line`: how thick its lines are, on its own grid. */
export default function Icon({ name, size, line = 2 }: { name: IconName; size: number; line?: number }) {
  const [box, path] = ICONS[name];
  return (
    <svg viewBox={`0 0 ${box} ${box}`} width={size} height={size} fill="none" stroke="currentColor" strokeWidth={line} strokeLinecap="round" strokeLinejoin="round" className="shrink-0" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}
