import { useEffect, useRef } from 'react';

/** True when the event came from a control that should receive the key itself. */
export function isTypingTarget(event: KeyboardEvent): boolean {
  const target = event.target as HTMLElement | null;
  return Boolean(
    target &&
    (target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.isContentEditable),
  );
}

export function hasModifier(event: KeyboardEvent): boolean {
  return event.ctrlKey || event.metaKey || event.altKey;
}

interface Options {
  /** Let Ctrl/Meta/Alt combinations through even outside a text control. */
  allowModifiers?: boolean;
}

/**
 * Window-level shortcuts for a decision surface. The handler always sees the
 * latest render, and typing into a control never triggers a shortcut.
 */
export function useSurfaceKeys(
  handler: (event: KeyboardEvent) => void,
  { allowModifiers = false }: Options = {},
): void {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isTypingTarget(event)) return;
      if (!allowModifiers && hasModifier(event)) return;
      handlerRef.current(event);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [allowModifiers]);
}
