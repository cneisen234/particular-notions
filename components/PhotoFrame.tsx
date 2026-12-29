import type { ReactNode } from "react";
import Sparkle from "./Sparkle";

function Sprig() {
  return (
    <svg viewBox="0 0 48 48" width="26" height="26" aria-hidden="true">
      <path d="M24 42 C24 30 24 18 24 8" fill="none" stroke="var(--sage)" strokeWidth="1.6" strokeLinecap="round" />
      <g fill="var(--sage)">
        <ellipse cx="16" cy="30" rx="6" ry="2.9" transform="rotate(-35 16 30)" />
        <ellipse cx="32" cy="25" rx="6" ry="2.9" transform="rotate(35 32 25)" />
        <ellipse cx="17" cy="20" rx="5" ry="2.5" transform="rotate(-35 17 20)" />
        <ellipse cx="31" cy="15" rx="5" ry="2.5" transform="rotate(35 31 15)" />
        <ellipse cx="24" cy="9" rx="3.2" ry="2.1" />
      </g>
    </svg>
  );
}

/** A cream mat with a gold border, the logo's sprig on top and its sparkles at the corners. */
export default function PhotoFrame({ children }: { children: ReactNode }) {
  return (
    <div className="relative w-full max-w-sm">
      <div className="relative rounded-(--radius-frame) border border-gold-soft bg-linear-150 from-surface to-cream p-2.5 shadow-(--shadow-frame) sm:p-3">
        <div className="overflow-hidden rounded-(--radius-photo)">{children}</div>
      </div>
      <div className="absolute -top-4 left-1/2 flex h-10 w-10 -translate-x-1/2 items-center justify-center rounded-full border border-gold-soft bg-cream shadow-(--shadow)">
        <Sprig />
      </div>
      <Sparkle at="-bottom-2 -left-2" size={16} />
      <Sparkle at="-bottom-1 right-3" size={10} />
      <Sparkle at="top-6 -right-2.5" size={13} />
    </div>
  );
}
