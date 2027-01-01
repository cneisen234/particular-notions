import { useEffect, useState } from "react";

/** Walks to `target` one step at a time, so a picture made of steps moves through all of them. */
export function useSteps(target: number, everyMs: number): number {
  const [shown, setShown] = useState(target);
  useEffect(() => {
    if (shown === target) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => setShown(still ? target : shown + Math.sign(target - shown)), still ? 0 : everyMs);
    return () => clearTimeout(timer);
  }, [shown, target, everyMs]);
  return shown;
}
