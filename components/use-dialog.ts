import { useEffect, useRef } from 'react';

/**
 * Accessible overlay behavior, shared by the phone menu, the cart drawer and the
 * photo zoom. While `open`:
 *   - moves keyboard focus into the overlay (its first focusable element),
 *   - traps Tab / Shift+Tab inside it,
 *   - closes on Escape,
 *   - locks body scroll,
 * and on close restores focus to whatever was focused before it opened (the
 * button that opened it). `ref` points at the overlay container; `onClose` is
 * kept in a ref so the effect isn't re-run (and focus isn't yanked) on re-renders.
 * `toggleRef` is for a menu button that stays on screen as the close (X) button
 * while the overlay is open: it joins the Tab loop so keyboard users can reach it.
 */
export function useDialog(
  open: boolean,
  onClose: () => void,
  ref: React.RefObject<HTMLElement | null>,
  toggleRef?: React.RefObject<HTMLElement | null>,
) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const node = ref.current;
    const toggle = toggleRef?.current ?? null;
    const previouslyFocused = document.activeElement as HTMLElement | null;

    const getInside = (): HTMLElement[] =>
      node
        ? Array.from(
            node.querySelectorAll<HTMLElement>(
              'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((el) => el.offsetParent !== null)
        : [];
    const getFocusable = (): HTMLElement[] => (toggle ? [toggle, ...getInside()] : getInside());

    (getInside()[0] ?? node)?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = getFocusable();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.();
    };
  }, [open, ref, toggleRef]);
}
