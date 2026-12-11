import { useCallback, useEffect, useState } from 'react';
import type { GameState } from '../engine/types';
import {
  playSfx,
  primeAudio,
  setAmbience,
  setSoundEnabled as applySoundEnabled,
} from './audio';

function readSoundPreference(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem('table-stakes.sound') !== 'off';
  } catch {
    return true;
  }
}

/**
 * Master sound preference, the browser audio unlock, and the ambient bed.
 * Audio starts after the first tap or key press, as mobile browsers require.
 */
export function useSoundscape(phase: GameState['phase']): {
  soundEnabled: boolean;
  toggleSound: () => void;
} {
  const [soundEnabled, setSoundEnabled] = useState(readSoundPreference);

  const toggleSound = useCallback(() => {
    setSoundEnabled((on) => {
      const next = !on;
      // Apply immediately so a quick follow-up click cannot slip through.
      applySoundEnabled(next);
      if (next) {
        primeAudio();
        playSfx('select');
      }
      try {
        window.localStorage.setItem('table-stakes.sound', next ? 'on' : 'off');
      } catch {
        // Sound still works for this session if storage is unavailable.
      }
      return next;
    });
  }, []);

  useEffect(() => {
    applySoundEnabled(soundEnabled);
    try {
      window.localStorage.setItem(
        'table-stakes.sound',
        soundEnabled ? 'on' : 'off',
      );
    } catch {
      // Sound still works for this session if storage is unavailable.
    }
  }, [soundEnabled]);

  useEffect(() => {
    const unlock = () => primeAudio();
    const onVisible = () => {
      if (document.visibilityState === 'visible') primeAudio();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('keydown', unlock);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  useEffect(() => {
    if (!soundEnabled) {
      setAmbience(null);
      return;
    }
    if (phase === 'arrival' || phase === 'demo') {
      setAmbience('demo');
    } else if (phase === 'ended') {
      setAmbience(null);
    } else {
      setAmbience('office');
    }
  }, [soundEnabled, phase]);

  useEffect(() => {
    if (!soundEnabled || phase !== 'hub') return;
    let timer = 0;
    const schedule = () => {
      timer = window.setTimeout(
        () => {
          if (document.visibilityState === 'visible') {
            playSfx(Math.random() < 0.55 ? 'phone' : 'coffee');
          }
          schedule();
        },
        26000 + Math.random() * 24000,
      );
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [soundEnabled, phase]);

  return { soundEnabled, toggleSound };
}
