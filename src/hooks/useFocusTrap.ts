import { useEffect, type RefObject } from 'react';

const openStack: symbol[] = [];

function isVisible(el: HTMLElement): boolean {
  return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
}

function getFocusableIn(container: HTMLElement): HTMLElement[] {
  const all = container.querySelectorAll<HTMLElement>(
    'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
  );
  return Array.from(all).filter(isVisible);
}

export function useFocusTrap(
  containerRef: RefObject<HTMLElement | null>,
  isOpen: boolean,
  onClose?: () => void
): void {
  useEffect(() => {
    if (!isOpen) return;
    const container = containerRef.current;
    if (!container) return;

    const token = Symbol('modal');
    openStack.push(token);

    const lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusable = getFocusableIn(container);
    (focusable[0] || container).focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (openStack[openStack.length - 1] !== token) return;

      if (e.key === 'Escape' && onClose) {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key !== 'Tab') return;
      const currentFocusable = getFocusableIn(container);
      if (!currentFocusable.length) return;
      const first = currentFocusable[0];
      const last = currentFocusable[currentFocusable.length - 1];
      const active = document.activeElement;

      if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      } else if (!(active instanceof HTMLElement) || !currentFocusable.includes(active)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      const idx = openStack.indexOf(token);
      if (idx !== -1) openStack.splice(idx, 1);
      if (lastFocused && document.body.contains(lastFocused)) {
        lastFocused.focus();
      }
    };
  }, [containerRef, isOpen, onClose]);
}
