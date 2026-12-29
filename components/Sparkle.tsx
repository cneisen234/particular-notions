/** The logo's gold sparkle, set on a frame's corner. `size` in pixels. */
export default function Sparkle({ at, size }: { at: string; size: number }) {
  return (
    <span aria-hidden="true" className={`pointer-events-none absolute select-none leading-none text-gold ${at}`} style={{ fontSize: size }}>
      ✦
    </span>
  );
}
