import { describe, expect, it } from 'vitest';
import { FACT_INFO } from '../src/engine/content';
import {
  createGame,
  getBookableActors,
  getNextBooked,
  getWorkOptions,
  performAction,
} from '../src/engine/game';
import type { Action, GameState } from '../src/engine/types';

function rngFor(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomFocus(s: GameState, rng: () => number): string[] {
  const options = getWorkOptions(s).filter((o) => o.available && !o.done);
  const candidates: string[][] = [];
  for (const option of options) {
    if (option.days >= 1) candidates.push([option.id]);
  }
  const halves = options.filter((o) => o.days === 0.5);
  for (let i = 0; i < halves.length; i += 1) {
    candidates.push([halves[i].id]);
    for (let j = i + 1; j < halves.length; j += 1) {
      candidates.push([halves[i].id, halves[j].id]);
    }
  }
  return candidates[Math.floor(rng() * candidates.length)] ?? [];
}

function randomAction(s: GameState, rng: () => number): Action | null {
  switch (s.phase) {
    case 'character':
      return { type: 'chooseCharacter', name: 'Fuzz', avatar: 'alex' };
    case 'company':
      return { type: 'continueCompany' };
    case 'brief':
      return { type: 'start' };
    case 'hub': {
      if (!s.danaBriefed) return { type: 'talk', actor: 'dana' };
      if (s.slotsLeft <= 0) {
        return s.day === 3 ? { type: 'startDemo' } : { type: 'goToWork' };
      }
      const next = getNextBooked(s);
      if (next) {
        if (rng() < 0.85) return { type: 'talk', actor: next };
        return { type: 'goToWork' };
      }
      const requests = getBookableActors(s);
      const shuffled = [...requests].sort(() => rng() - 0.5);
      const actors = shuffled.slice(0, s.slotsTotal);
      if (actors.length < s.slotsTotal) return { type: 'goToWork' };
      return { type: 'scheduleConversations', actors };
    }
    case 'dialogue':
      return {
        type: 'option',
        index: Math.floor(rng() * Math.max(s.pending?.options.length ?? 1, 1)),
      };
    case 'response':
      return { type: 'finishResponse' };
    case 'debrief':
      return { type: 'continueAfterDebrief' };
    case 'work': {
      const ids = randomFocus(s, rng);
      return ids.length ? { type: 'chooseFocus', ids } : null;
    }
    case 'recap':
      return { type: 'nextDay' };
    case 'arrival':
      return { type: 'enterDemo' };
    case 'demo': {
      const framings = ['host-first', 'vision-first', 'problem-first'];
      return {
        type: 'chooseFraming',
        id: framings[Math.floor(rng() * framings.length)],
      };
    }
    default:
      return null;
  }
}

describe('engine invariants', () => {
  it('never produces an invalid state across random playthroughs', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const rng = rngFor(seed);
      let s = createGame(seed);
      let steps = 0;

      while (!s.ended && steps < 160) {
        const action = randomAction(s, rng);
        if (!action) break;
        s = performAction(s, action);
        steps += 1;

        expect(s.day).toBeGreaterThanOrEqual(1);
        expect(s.day).toBeLessThanOrEqual(3);
        expect(s.slotsLeft).toBeGreaterThanOrEqual(0);
        expect(s.slotsLeft).toBeLessThanOrEqual(s.slotsTotal);
        if (s.flags.legal_review) {
          expect(s.flags.demo_data_safe).toBe(true);
        }
        expect(s.flags.legal_review && s.flags.legal_ignored).not.toBe(true);
        expect(Object.keys(s.facts).every((id) => id in FACT_INFO)).toBe(true);
        expect(new Set(s.factsLearned)).toEqual(new Set(Object.keys(s.facts)));
        expect(s.workDone.length).toBeLessThanOrEqual(3);
      }

      expect(s.ended, `seed ${seed} stalled in ${s.phase}`).toBe(true);
      expect(s.outcome).toBeTruthy();
      expect(s.outcome?.score).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(s.outcome?.score)).toBe(true);
      expect(['S', 'A', 'B', 'C', 'D']).toContain(s.outcome?.grade);
    }
  });
});
