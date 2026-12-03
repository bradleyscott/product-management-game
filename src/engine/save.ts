import type { GameState } from './types';

const KEY = 'ship-it.save.v1';
const VERSION = 1;

interface SavedGame {
  version: number;
  savedAt: number;
  state: GameState;
}

export function saveGame(state: GameState): void {
  try {
    const payload: SavedGame = {
      version: VERSION,
      savedAt: Date.now(),
      state,
    };
    window.localStorage.setItem(KEY, JSON.stringify(payload));
  } catch {
    // Private browsing, quota, or no storage: the game still works in memory.
  }
}

export function loadGame(): GameState | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedGame>;
    if (parsed.version !== VERSION || !parsed.state) return null;
    const s = parsed.state;
    if (
      typeof s.seed !== 'number' ||
      typeof s.day !== 'number' ||
      typeof s.block !== 'number' ||
      typeof s.rng !== 'number' ||
      !s.meters ||
      !Array.isArray(s.cards) ||
      !s.world ||
      !Array.isArray(s.log)
    ) {
      return null;
    }
    if (s.pending && !Array.isArray(s.pending.options)) return null;
    return s;
  } catch {
    return null;
  }
}

export function clearSave(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Nothing to do.
  }
}

export const SAVE_VERSION = VERSION;
