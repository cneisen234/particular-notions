/** "$23.69" for 2369. */
export function formatCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/** "$30" for 3000, and "$30.50" for 3050. */
export function formatShort(cents: number): string {
  return cents % 100 ? formatCents(cents) : `$${cents / 100}`;
}

/** "3%" for 300 basis points. */
export function formatPercent(bps: number): string {
  return `${bps / 100}%`;
}
