import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BEATS, type Beat, type OptionDef } from '../src/engine/content';
import { createGame, getDayRequests, performAction } from '../src/engine/game';
import type { Action, ActorId, GameState } from '../src/engine/types';

function base(): GameState {
  let s = createGame(2026);
  s = performAction(s, {
    type: 'chooseCharacter',
    name: 'Tester',
    avatar: 'alex',
  } as Action);
  s = performAction(s, { type: 'continueCompany' } as Action);
  s = performAction(s, { type: 'talk', actor: 'dana' } as Action);
  s = performAction(s, { type: 'start' } as Action);
  return s;
}

function say(s: GameState, actor: ActorId, index = 0): GameState {
  let next = performAction(
    { ...s, phase: 'hub', slotsTotal: 1, slotsLeft: 1, booked: [actor] },
    { type: 'talk', actor } as Action,
  );
  next = performAction(next, { type: 'option', index } as Action);
  return next;
}

function outcomeSignature(option: OptionDef): string {
  const parts = option.effects.flatMap((effect) => {
    if (effect.t === 'fact' && effect.id) return `fact:${effect.id}`;
    if (effect.t === 'flag' && effect.key) return `flag:${effect.key}`;
    return [];
  });
  if (option.signOff) parts.push('sign-off');
  return [...new Set(parts)].sort().join('|');
}

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(path) ? [path] : [];
  });
}

describe('dialogue consequences', () => {
  it('gives every beat at least two distinct outcome signatures', () => {
    for (const beats of Object.values(BEATS)) {
      if (!beats) continue;
      for (const beat of beats as [Beat, Beat]) {
        const signatures = new Set(beat.options.map(outcomeSignature));
        expect(
          signatures.size,
          `${beat.id} needs options that change the outcome`,
        ).toBeGreaterThan(1);
      }
    }
  });

  it('wires every flag set in dialogue content to a consumer', () => {
    const src = fileURLToPath(new URL('../src', import.meta.url));
    const files = sourceFiles(src);
    const contentPath = join(src, 'engine/content.ts');
    const content = readFileSync(contentPath, 'utf8');
    const keys = new Set<string>();
    for (const match of content.matchAll(/key:\s*'([a-z_]+)'/g)) {
      keys.add(match[1]);
    }
    for (const match of content.matchAll(/flag\('([a-z_]+)'/g)) {
      keys.add(match[1]);
    }
    const consumers = files
      .filter((file) => file !== contentPath)
      .map((file) => readFileSync(file, 'utf8'))
      .join('\n');
    expect(keys.size).toBeGreaterThan(0);
    for (const key of keys) {
      expect(consumers.includes(key), `flag "${key}" has no consumer`).toBe(
        true,
      );
    }
  });

  it('makes Marcus test the assumption rather than confirm it', () => {
    expect(say(base(), 'marcus', 0).facts.buyer_ai).toBe(true);
    expect(say(base(), 'marcus', 1).facts.buyer_ai).toBeFalsy();
  });

  it('makes Nadia’s questions surface different details', () => {
    expect(say(base(), 'nadia', 1).facts.host_scale).toBe(true);
    expect(say(base(), 'nadia', 2).facts.host_blame).toBe(true);
  });

  it('keeps the predictor data dependency for the follow-up', () => {
    expect(say(base(), 'priya', 0).facts.data_dependency).toBeFalsy();
    expect(
      say({ ...base(), talked: { priya: 1 } }, 'priya', 0).facts
        .data_dependency,
    ).toBe(true);
  });

  it('does not give Iris’s insight for a number without a question', () => {
    expect(say(base(), 'iris', 0).facts.portfolio_insight).toBe(true);
    expect(say(base(), 'iris', 2).facts.portfolio_insight).toBeFalsy();
  });

  it('does not give Ruth’s checklist for an anonymisation dead end', () => {
    expect(say(base(), 'ruth', 0).facts.legal_safe_path).toBe(true);
    expect(say(base(), 'ruth', 1).facts.legal_safe_path).toBeFalsy();
  });

  it('turns the portfolio question into tomorrow’s Iris request', () => {
    const state: GameState = {
      ...base(),
      day: 2,
      flags: { ...base().flags, ask_portfolio: true },
      talked: { ...base().talked, nadia: 2 },
    };
    expect(getDayRequests(state)).toContain('iris');
  });

  it('shows the new consequences in the end-of-day recap', () => {
    let s: GameState = {
      ...base(),
      phase: 'work',
      slotsLeft: 0,
      flags: {
        ...base().flags,
        host_story_ready: true,
        fix_recommended: true,
        demo_trick: true,
        portfolio_suppressed: true,
      },
    };
    s = performAction(s, { type: 'chooseFocus', ids: ['demo-data'] } as Action);
    expect(s.recap?.assets).toContain(
      'Nadia’s front desk story is ready for the room.',
    );
    expect(s.recap?.assets).toContain(
      'Engineering recommends the fix before the AI.',
    );
    expect(s.recap?.assets).toContain(
      'Predictor demo can be dressed up, but it is still guessing.',
    );
    expect(s.recap?.assets).toContain(
      'Forty-location numbers kept out of the demo.',
    );
  });
});
