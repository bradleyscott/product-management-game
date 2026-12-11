import { useCallback, useEffect, useRef, useState } from 'react';

interface Options {
  reducedMotion: boolean;
  /** Restart typing when this changes even if the text is identical. */
  resetKey?: string | number;
  /** Milliseconds per character. */
  ms?: number;
  /** Called for each revealed character, e.g. to play a voice blip. */
  onCharacter?: (index: number) => void;
}

/**
 * The shared typewriter used by the briefing and conversation screens.
 * A click or Enter can reveal the rest of the line immediately.
 */
export function useTypewriter(
  text: string,
  { reducedMotion, resetKey, ms = 16, onCharacter }: Options,
) {
  const [visible, setVisible] = useState(reducedMotion ? text.length : 0);
  const onCharacterRef = useRef(onCharacter);
  useEffect(() => {
    onCharacterRef.current = onCharacter;
  });

  useEffect(() => {
    if (reducedMotion) {
      setVisible(text.length);
      return;
    }
    setVisible(0);
    let index = 0;
    const timer = window.setInterval(() => {
      index += 1;
      setVisible(index);
      onCharacterRef.current?.(index);
      if (index >= text.length) window.clearInterval(timer);
    }, ms);
    return () => window.clearInterval(timer);
  }, [ms, reducedMotion, resetKey, text]);

  const reveal = useCallback(() => setVisible(text.length), [text.length]);

  return { visible, done: visible >= text.length, reveal };
}
