import { useEffect } from 'react';
import { saveGame } from '../engine/save';
import type { GameState } from '../engine/types';
import { useLatestRef } from './useLatestRef';

/** Autosave after each action, and again when the page is hidden or unloaded. */
export function useGamePersistence(state: GameState): void {
  const latest = useLatestRef(state);

  useEffect(() => {
    saveGame(state);
  }, [state]);

  useEffect(() => {
    const save = () => saveGame(latest.current);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') save();
    };
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [latest]);
}
