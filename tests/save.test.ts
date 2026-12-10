import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGame } from '../src/engine/game';
import {
  clearSave,
  loadGame,
  saveGame,
  SAVE_VERSION,
} from '../src/engine/save';

let store: Map<string, string>;

beforeEach(() => {
  store = new Map();
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function savedPayload(
  state: ReturnType<typeof createGame>,
  version = SAVE_VERSION,
) {
  return JSON.stringify({ version, savedAt: Date.now(), state });
}

describe('save game', () => {
  it('round-trips a game state', () => {
    const state = createGame(42);
    state.playerName = 'Tester';
    saveGame(state);
    expect(loadGame()).toEqual(state);
  });

  it('rebuilds notebook order for saves from before the notebook', () => {
    const state = createGame(42);
    state.facts = { eng_estimates: true, host_pain: true };
    delete (state as { factsLearned?: string[] }).factsLearned;
    store.set('table-stakes.restaurant.v5', savedPayload(state));
    expect(loadGame()?.factsLearned).toEqual(['eng_estimates', 'host_pain']);
  });

  it('rejects a save from another version', () => {
    const state = createGame(42);
    store.set(
      'table-stakes.restaurant.v5',
      savedPayload(state, SAVE_VERSION + 1),
    );
    expect(loadGame()).toBeNull();
  });

  it('rejects corrupt JSON and incomplete states', () => {
    store.set('table-stakes.restaurant.v5', '{');
    expect(loadGame()).toBeNull();
    store.set(
      'table-stakes.restaurant.v5',
      JSON.stringify({ version: SAVE_VERSION, state: { seed: 1 } }),
    );
    expect(loadGame()).toBeNull();
  });

  it('clears the save', () => {
    saveGame(createGame(42));
    clearSave();
    expect(loadGame()).toBeNull();
  });

  it('does not throw when storage is unavailable', () => {
    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => {
          throw new Error('blocked');
        },
        setItem: () => {
          throw new Error('blocked');
        },
        removeItem: () => {
          throw new Error('blocked');
        },
      },
    });
    expect(() => saveGame(createGame(42))).not.toThrow();
    expect(loadGame()).toBeNull();
    expect(() => clearSave()).not.toThrow();
  });
});
