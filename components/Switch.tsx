import type { ReactNode } from "react";

/** Something on or off. `label`: what it turns on, for screen readers. */
export default function Switch({ on, onChange, label, children }: { on: boolean; onChange: (on: boolean) => void; label: string; children: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className="tap flex items-center gap-2.5 rounded-full text-sm">
      <span className="switch-track" aria-hidden="true" />
      <span>{children}</span>
    </button>
  );
}
