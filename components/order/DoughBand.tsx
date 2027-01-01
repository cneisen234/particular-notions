"use client";

import Image from "next/image";
import { useSteps } from "../use-steps";

const FRAMES = 14;
const FRAME_MS = 230;

/** The parts of checkout, and how far the dough is once each is reached. */
const PARTS = [
  { name: "Your order", frame: 0 },
  { name: "Pickup or delivery", frame: 1 },
  { name: "Day", frame: 2 },
  { name: "Your details", frame: 8 },
  { name: "Order placed", frame: 13 },
];
export const PLACED = PARTS.length - 1;

/** A loaf that's made as checkout goes along, and baked when the order is placed. `reached`: which of its parts. */
export default function DoughBand({ reached }: { reached: number }) {
  const shown = useSteps(PARTS[reached].frame, FRAME_MS);
  return (
    <div>
      <div className="dough-band" aria-hidden="true">
        {Array.from({ length: FRAMES }, (_, i) => (
          <Image key={i} src={`/dough/${i}.webp`} alt="" fill sizes="100vw" loading="eager" className={`dough-frame ${i <= shown ? "" : "opacity-0"}`} />
        ))}
      </div>
      <ol className="dough-steps" aria-label="Checkout">
        {PARTS.map(({ name }, i) => (
          <li key={name} aria-current={i === reached ? "step" : undefined} data-done={i <= reached} className="dough-step">
            <Image src={`/dough/step-${i}.webp`} alt="" width={300} height={214} sizes="9rem" loading="eager" />
            {name}
          </li>
        ))}
      </ol>
    </div>
  );
}
