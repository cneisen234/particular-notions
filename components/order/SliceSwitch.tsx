"use client";

// Pre-slice a cart line (Megan's request, 2026-12-08): a switch, with what it costs a loaf.

import { formatCents } from "@/lib/money";

export default function SliceSwitch({ on, feeCents, onChange, name }: { on: boolean; feeCents: number; onChange: (on: boolean) => void; name: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={`Pre-slice ${name}`}
      onClick={() => onChange(!on)}
      className="switch flex items-center gap-2.5 text-sm"
      style={{ color: "var(--charcoal)" }}
    >
      <span className="switch-track" aria-hidden />
      <span>
        Pre-slice{" "}
        <span style={{ color: "var(--text-muted)" }}>
          (+{formatCents(feeCents)} a loaf)
        </span>
      </span>
    </button>
  );
}
