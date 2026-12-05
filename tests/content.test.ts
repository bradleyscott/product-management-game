import { describe, expect, it } from 'vitest';
import {
  ACTORS,
  BEATS,
  BEAT_RESPONSES,
  FACT_INFO,
  PERSON_ORDER,
  WORK_OPTIONS,
} from '../src/engine/content';

describe('content integrity', () => {
  it('gives every conversation partner two complete beats', () => {
    for (const actor of PERSON_ORDER) {
      const beats = BEATS[actor];
      expect(beats, `${actor} has no beats`).toBeDefined();
      expect(beats?.length, `${actor} should have two beats`).toBe(2);
      for (const beat of beats ?? []) {
        expect(beat.id).toBeTruthy();
        expect(beat.actor).toBe(actor);
        expect(beat.text).toBeTruthy();
        expect(beat.options.length).toBe(3);
        expect(BEAT_RESPONSES[beat.id]?.length).toBe(beat.options.length);
      }
    }
  });

  it('points every fact effect at a known fact', () => {
    for (const beats of Object.values(BEATS)) {
      for (const beat of beats ?? []) {
        for (const option of beat.options) {
          for (const effect of option.effects) {
            if (effect.t === 'fact') {
              expect(effect.id).toBeTruthy();
              expect(FACT_INFO[effect.id!]).toBeDefined();
            }
          }
        }
      }
    }
  });

  it('gives every fact a valid owner and body', () => {
    for (const [id, fact] of Object.entries(FACT_INFO)) {
      expect(id).toBeTruthy();
      expect(ACTORS[fact.actor]).toBeDefined();
      expect(fact.title).toBeTruthy();
      expect(fact.body).toBeTruthy();
    }
  });

  it('has unique, positive work options', () => {
    const ids = new Set<string>();
    for (const option of WORK_OPTIONS) {
      expect(ids.has(option.id)).toBe(false);
      ids.add(option.id);
      expect(option.title).toBeTruthy();
      expect(option.summary).toBeTruthy();
      expect(option.days).toBeGreaterThan(0);
      expect([0.5, 1, 2]).toContain(option.days);
      expect(typeof option.available).toBe('function');
      expect(typeof option.resolve).toBe('function');
    }
  });
});
