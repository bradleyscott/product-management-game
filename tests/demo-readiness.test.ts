import { describe, expect, it } from 'vitest';
import { getDemoReadiness } from '../src/engine/demo';
import { createGame, performAction } from '../src/engine/game';
import type { Action, GameState } from '../src/engine/types';

function base(): GameState {
  let s = createGame(77);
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

describe('demo readiness', () => {
  it('shows the legal risk and missing assets for an unprepared demo', () => {
    const readiness = getDemoReadiness(base());
    expect(readiness.legal.risk).toBe(true);
    expect(readiness.framings['host-first'].status).toBe('risk');
    expect(readiness.framings['host-first'].missing).toContain(
      'the waitlist fix',
    );
    expect(readiness.framings['vision-first'].missing).toContain(
      'a built AI demo',
    );
    expect(readiness.assets.find((asset) => asset.id === 'legal')?.ready).toBe(
      false,
    );
  });

  it('marks the front desk framing ready when the fix, story and sign-off exist', () => {
    const state: GameState = {
      ...base(),
      flags: {
        ...base().flags,
        waitlist_fixed: true,
        host_story_ready: true,
        demo_data_safe: true,
        legal_review: true,
        buyer_real_need: true,
      },
      facts: {
        ...base().facts,
        host_story: true,
        buyer_real_need: true,
      },
    };
    const readiness = getDemoReadiness(state);
    expect(readiness.legal.risk).toBe(false);
    expect(readiness.framings['host-first'].status).toBe('ready');
    expect(readiness.framings['problem-first'].status).toBe('ready');
    expect(readiness.framings['vision-first'].status).toBe('workable');
    expect(readiness.framings['vision-first'].missing).toContain(
      'a built AI demo',
    );
  });

  it('treats a pulled story as safe but thinner', () => {
    const state: GameState = {
      ...base(),
      flags: {
        ...base().flags,
        waitlist_fixed: true,
        predictor_built: true,
        no_guest_story: true,
      },
      facts: {
        ...base().facts,
        buyer_real_need: true,
      },
    };
    const readiness = getDemoReadiness(state);
    expect(readiness.legal.risk).toBe(false);
    expect(readiness.legal.label).toContain('Guest story pulled');
    expect(readiness.framings['vision-first'].status).toBe('ready');
  });
});
