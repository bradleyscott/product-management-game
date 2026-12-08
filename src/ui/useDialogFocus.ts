import { useEffect, type RefObject } from 'react';

/**
 * Focus the first meaningful control, trap Tab inside the dialog, and leave
 * the browser's own shortcuts alone. Used by every decision surface.
 */
export function useDialogFocus<T extends HTMLElement>(
  ref: RefObject<T | null>,
  active = true,
): void {
  useEffect(() => {
    if (!active) return;
    const panel = ref.current;
    if (!panel) return;

    const getFocusable = () =>
      Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      );

    const first = panel.hasAttribute('data-autofocus')
      ? panel
      : (panel.querySelector<HTMLElement>('[data-autofocus]') ??
        getFocusable()[0]);
    first?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const list = getFocusable();
      if (list.length === 0) return;
      const current = document.activeElement as HTMLElement | null;
      const index = current ? list.indexOf(current) : -1;
      if (event.shiftKey) {
        if (index <= 0) {
          event.preventDefault();
          list[list.length - 1]?.focus();
        }
      } else if (index === -1 || index === list.length - 1) {
        event.preventDefault();
        list[0]?.focus();
      }
    };

    panel.addEventListener('keydown', onKey);
    return () => panel.removeEventListener('keydown', onKey);
  }, [active, ref]);
}
