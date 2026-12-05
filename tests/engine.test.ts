import { describe, expect, it } from 'vitest';
import { createGame, getWorkOptions, performAction } from '../src/engine/game';
import { computeOutcome } from '../src/engine/score';
import type { Action, ActorId, GameState } from '../src/engine/types';

function base(): GameState {
  let s = createGame(1234);
  s = performAction(s, {
    type: 'chooseCharacter',
    name: 'Tester',
    avatar: 'alex',
  } as Action);
  s = performAction(s, { type: 'continueCompany' } as Action);
  s = performAction(s, { type: 'start' } as Action);
  return s;
}

function hub(s: GameState, patch: Partial<GameState> = {}): GameState {
  return {
    ...s,
    phase: 'hub',
    slotsLeft: 2,
    pending: null,
    response: null,
    debrief: null,
    ...patch,
  };
}

function focus(
  s: GameState,
  ids: string[],
  patch: Partial<GameState> = {},
): GameState {
  return performAction({ ...s, phase: 'work', slotsLeft: 0, ...patch }, {
    type: 'chooseFocus',
    ids,
  } as Action);
}

function say(s: GameState, actor: ActorId, index = 0): GameState {
  let next = performAction(hub(s), { type: 'talk', actor } as Action);
  next = performAction(next, { type: 'option', index } as Action);
  return next;
}

describe('game flow', () => {
  it('starts at character selection and reaches the brief', () => {
    let s = createGame(1);
    expect(s.phase).toBe('character');
    s = performAction(s, {
      type: 'chooseCharacter',
      name: 'Tester',
      avatar: 'sam',
    } as Action);
    expect(s.phase).toBe('company');
    s = performAction(s, { type: 'continueCompany' } as Action);
    expect(s.phase).toBe('brief');
    expect(s.playerName).toBe('Tester');
    expect(s.playerAvatar).toBe('sam');
  });

  it('keeps the speaker on the debrief so the stage can frame them', () => {
    let s = performAction(hub(base()), {
      type: 'talk',
      actor: 'nadia',
    } as Action);
    s = performAction(s, { type: 'option', index: 0 } as Action);
    if (s.phase === 'response') {
      s = performAction(s, { type: 'finishResponse' } as Action);
    }
    expect(s.phase).toBe('debrief');
    expect(s.debrief?.actor).toBe('nadia');
  });
});

describe('team focus capacity', () => {
  it('accepts a half-day task alone', () => {
    const s = focus(base(), ['demo-data']);
    expect(s.phase).toBe('recap');
    expect(s.flags.demo_data_safe).toBe(true);
  });

  it('accepts two half-day tasks', () => {
    const s = focus(base(), ['demo-data', 'portfolio-case'], {
      facts: { portfolio_insight: true },
    });
    expect(s.phase).toBe('recap');
    expect(s.flags.demo_data_safe).toBe(true);
    expect(s.flags.portfolio_case).toBe(true);
  });

  it('rejects a full day plus a half day', () => {
    const s = focus(base(), ['waitlist-fix', 'demo-data']);
    expect(s.phase).toBe('work');
    expect(s.flags.waitlist_fixed).toBeUndefined();
  });

  it('accepts a multi-day focus alone and rejects mixing it', () => {
    const accepted = focus(base(), ['predictor-build']);
    expect(accepted.phase).toBe('recap');
    expect(accepted.workProgress['predictor-build']).toBe(1);

    const rejected = focus(base(), ['predictor-build', 'demo-data']);
    expect(rejected.phase).toBe('work');
  });
});

describe('unestimated work', () => {
  function option(s: GameState, id: string) {
    const found = getWorkOptions(s).find((o) => o.id === id);
    if (!found) throw new Error(`missing work option ${id}`);
    return found;
  }

  it('reserves two days until Priya has estimated the waitlist fix', () => {
    const before = option(base(), 'waitlist-fix');
    expect(before.days).toBe(2);
    expect(before.uncertain).toBe(true);

    const after = option(
      {
        ...base(),
        facts: { ...base().facts, eng_estimates: true },
      },
      'waitlist-fix',
    );
    expect(after.days).toBe(1);
    expect(after.uncertain).toBe(false);
  });

  it('does not ship the waitlist fix in one day without an estimate', () => {
    const first = focus(base(), ['waitlist-fix']);
    expect(first.phase).toBe('recap');
    expect(first.flags.waitlist_fixed).toBeFalsy();
    expect(first.workProgress['waitlist-fix']).toBe(1);

    const second = focus({ ...first, day: 2 }, ['waitlist-fix']);
    expect(second.flags.waitlist_fixed).toBe(true);
  });

  it('ships the waitlist fix in one day once estimated', () => {
    const s = focus(base(), ['waitlist-fix'], {
      facts: { ...base().facts, eng_estimates: true },
    });
    expect(s.phase).toBe('recap');
    expect(s.flags.waitlist_fixed).toBe(true);
    expect(s.workProgress['waitlist-fix']).toBe(1);
  });
});

describe('legal review', () => {
  it('records review when Ruth is talked to before building', () => {
    let s = say(base(), 'ruth');
    s = focus(s, ['demo-data']);
    expect(s.flags.demo_data_safe).toBe(true);
    expect(s.flags.legal_review).toBe(true);
  });

  it('records review when clean data was built before Ruth', () => {
    let s = focus(base(), ['demo-data']);
    s = say({ ...s, day: 2 }, 'ruth');
    expect(s.flags.demo_data_safe).toBe(true);
    expect(s.flags.legal_review).toBe(true);
  });

  it('does not record review after the Tuesday deadline', () => {
    let s = focus(base(), ['demo-data']);
    s = say({ ...s, day: 3 }, 'ruth');
    expect(s.flags.legal_review).toBeFalsy();
  });

  it('does not mark data reviewed after the player ignores legal', () => {
    let s: GameState = {
      ...base(),
      flags: { ...base().flags, legal_ignored: true },
    };
    s = focus(s, ['demo-data']);
    s = say(s, 'ruth');
    expect(s.flags.demo_data_safe).toBe(true);
    expect(s.flags.legal_review).toBeFalsy();
  });
});

describe('outcomes', () => {
  it('rewards the safe fix + portfolio story', () => {
    const state: GameState = {
      ...base(),
      flags: {
        ...base().flags,
        waitlist_fixed: true,
        demo_data_safe: true,
        legal_review: true,
        portfolio_case: true,
      },
      facts: {
        ...base().facts,
        host_story: true,
        eng_estimates: true,
        legal_safe_path: true,
        portfolio_insight: true,
        portfolio_data: true,
      },
    };
    const outcome = computeOutcome(state, 'problem-first');
    expect(outcome.score).toBe(131);
    expect(outcome.grade).toBe('A');
    expect(outcome.archetype).toBe('The Closer');
  });

  it('makes unsafe data The Gambler', () => {
    const state: GameState = {
      ...base(),
      flags: {
        ...base().flags,
        waitlist_fixed: true,
        demo_data_safe: true,
        legal_review: false,
        portfolio_case: true,
      },
      facts: {
        ...base().facts,
        host_story: true,
        legal_safe_path: true,
      },
    };
    const outcome = computeOutcome(state, 'problem-first');
    expect(outcome.archetype).toBe('The Gambler');
  });
});

describe('work cards', () => {
  it('hides the predictor spike after a build starts', () => {
    const before = getWorkOptions(base()).some(
      (o) => o.id === 'predictor-spike',
    );
    const after = getWorkOptions({
      ...base(),
      workProgress: { 'predictor-build': 1 },
    }).some((o) => o.id === 'predictor-spike');
    expect(before).toBe(true);
    expect(after).toBe(false);
  });
});
