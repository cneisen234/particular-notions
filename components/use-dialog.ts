import { useEffect, useRef } from 'react';

/**
 * What anything over the page does while it's open: the cursor goes into it and stays there, Escape closes it, the page
 * behind stands still, and closed, the cursor goes back to what opened it.
 * `toggleRef`: a menu button that stays on screen as the × joins the Tab loop.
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
      // Outside too: what had the cursor may be gone (a "Back" on the first step).
      const isOutside = !items.includes(document.activeElement as HTMLElement);
      if (e.shiftKey && (isOutside || document.activeElement === first)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (isOutside || document.activeElement === last)) {
        e.preventDefault();
        first.focus();
      }
    };

    // A phone turned sideways can swap the menu for the header's links: a menu nobody sees mustn't hold the page still
    const onResize = () => {
      if (!node?.getClientRects().length) onCloseRef.current();
    };

    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.();
    };
  }, [open, ref, toggleRef]);
}
