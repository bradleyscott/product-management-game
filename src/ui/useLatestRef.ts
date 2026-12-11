import { useEffect, useRef, type RefObject } from 'react';

/** A ref that always points at the latest value without writing during render. */
export function useLatestRef<T>(value: T): RefObject<T> {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}
