import type { GameState } from './types';

const KEY = 'table-stakes.restaurant.v5';
const VERSION = 5;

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
      typeof s.playerName !== 'string' ||
      typeof s.playerAvatar !== 'string' ||
      typeof s.day !== 'number' ||
      typeof s.phase !== 'string' ||
      typeof s.slotsLeft !== 'number' ||
      !Array.isArray(s.booked) ||
      typeof s.danaBriefed !== 'boolean' ||
      (s.lastWorkIds !== undefined && !Array.isArray(s.lastWorkIds)) ||
      !s.facts ||
      !s.talked ||
      !Array.isArray(s.log)
    ) {
      return null;
    }
    // Older saves predate the notebook. Object key order preserves the order
    // facts were learned in practice, so it is a safe fallback.
    if (!Array.isArray(s.factsLearned)) {
      s.factsLearned = Object.keys(s.facts);
    }
    if (!s.factDays || typeof s.factDays !== 'object') {
      s.factDays = {};
    }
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
