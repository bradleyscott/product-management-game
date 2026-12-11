import { useEffect, useState } from 'react';

function initialKeyboardMode(): boolean {
  if (typeof window === 'undefined') return true;
  return !window.matchMedia('(pointer: coarse)').matches;
}

/**
 * Shortcuts are shown on fine pointers, hidden on touch, and switch on again
 * after the first physical key press on a hybrid device.
 */
export function useKeyboardMode(): boolean {
  const [keyboardMode, setKeyboardMode] = useState(initialKeyboardMode);

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)');
    const onFine = () => setKeyboardMode(fine.matches);
    const onKey = () => setKeyboardMode(true);
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType === 'touch') setKeyboardMode(false);
    };
    fine.addEventListener('change', onFine);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      fine.removeEventListener('change', onFine);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, []);

  return keyboardMode;
}
