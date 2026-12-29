"use client";

import { type Ref, useState } from "react";
import { RoundButton } from "./Button";

const DIGITS_MOST = 3;

type Props = {
  count: number;
  /** What it counts, for screen readers. */
  name: string;
  /** Less, more, or typed; 0 only from the −. */
  onChange: (count: number) => void;
  /** There's no room for another. */
  full: boolean;
  /** A little smaller, and white, for on cream. */
  small?: boolean;
  lessRef?: Ref<HTMLButtonElement>;
  moreRef?: Ref<HTMLButtonElement>;
};

export default function Stepper({ count, name, onChange, full, small = false, lessRef, moreRef }: Props) {
  const [cleared, setCleared] = useState(false);
  const size = small ? 28 : 32;
  const shown = cleared ? "" : String(count);
  return (
    <div className={`stepper ${small ? "bg-surface" : "bg-cream"}`}>
      <RoundButton size={size} look="sign" ref={lessRef} onClick={() => onChange(count - 1)} label={`Remove one ${name}`}>
        −
      </RoundButton>
      <input
        className="stepper-count"
        style={{ width: `${shown.length}ch` }}
        inputMode="numeric"
        autoComplete="off"
        maxLength={DIGITS_MOST}
        aria-label={`How many ${name}`}
        value={shown}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const typed = Number(e.target.value.replace(/\D/g, ""));
          setCleared(!typed);
          if (typed) onChange(typed);
        }}
        onBlur={() => setCleared(false)}
      />
      <RoundButton size={size} look="sign" ref={moreRef} onClick={() => onChange(count + 1)} disabled={full} label={`Add one ${name}`}>
        +
      </RoundButton>
    </div>
  );
}
