import { useCallback, useEffect, useState } from "react";

/** State that's still there after leaving the page and coming back, until the tab is closed. */
export function useKept<T extends object>(key: string, start: T): [T, (changes: Partial<T>) => void] {
  const [value, setValue] = useState(start);
  useEffect(() => {
    try {
      const kept = sessionStorage.getItem(key);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the server can't know what this browser kept
      if (kept) setValue((now) => ({ ...now, ...JSON.parse(kept) }));
    } catch (err) {
      console.error("[kept] This browser gave nothing back:", err);
    }
  }, [key]);
  const change = useCallback(
    (changes: Partial<T>) =>
      setValue((now) => {
        const next = { ...now, ...changes };
        try {
          sessionStorage.setItem(key, JSON.stringify(next));
        } catch (err) {
          console.error("[kept] This browser keeps nothing:", err);
        }
        return next;
      }),
    [key],
  );
  return [value, change];
}
