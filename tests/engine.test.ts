import { describe, expect, it } from 'vitest';
import {
  createGame,
  getBookableActors,
  getDayRequests,
  getNextBooked,
  getNotebookData,
  getOpenQuestions,
  getOpenWorkQuestionsForActor,
  getWorkOptions,
  performAction,
} from '../src/engine/game';
import { FACT_INFO, PERSON_ORDER } from '../src/engine/content';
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
  s = performAction(s, { type: 'talk', actor: 'dana' } as Action);
  s = performAction(s, { type: 'start' } as Action);
  return s;
}

function hub(s: GameState, patch: Partial<GameState> = {}): GameState {
  return {
    ...s,
    phase: 'hub',
    slotsLeft: 2,
    danaBriefed: true,
    booked: [],
    pending: null,
    response: null,
    debrief: null,
    ...patch,
  };
}

function scheduled(
  s: GameState,
  actor: ActorId,
  patch: Partial<GameState> = {},
): GameState {
  return hub(s, {
    slotsTotal: 1,
    slotsLeft: 1,
    booked: [actor],
    ...patch,
  });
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
  let next = performAction(scheduled(s, actor), {
    type: 'talk',
    actor,
  } as Action);
  next = performAction(next, { type: 'option', index } as Action);
  return next;
}

describe('game flow', () => {
  it('starts at the desk, then Dana, then the calendar', () => {
    let s = createGame(1);
    expect(s.phase).toBe('character');
    s = performAction(s, {
      type: 'chooseCharacter',
      name: 'Tester',
      avatar: 'sam',
    } as Action);
    expect(s.phase).toBe('company');
    s = performAction(s, { type: 'continueCompany' } as Action);
    expect(s.phase).toBe('hub');
    expect(s.danaBriefed).toBe(false);
    s = performAction(s, { type: 'talk', actor: 'dana' } as Action);
    expect(s.phase).toBe('brief');
    s = performAction(s, { type: 'start' } as Action);
    expect(s.phase).toBe('hub');
    expect(s.danaBriefed).toBe(true);
    expect(s.playerName).toBe('Tester');
    expect(s.playerAvatar).toBe('sam');
  });

  it('keeps the speaker on the debrief so the stage can frame them', () => {
    let s = performAction(scheduled(base(), 'nadia'), {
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

describe('conversation calendar', () => {
  it('lists every character in the office, not just the people who asked', () => {
    const monday = base();
    expect(getBookableActors(monday)).toEqual(PERSON_ORDER);
    expect(getDayRequests(monday)).toHaveLength(3);

    const wednesday = {
      ...base(),
      day: 3,
      slotsTotal: 1,
      slotsLeft: 1,
      booked: [],
    };
    expect(getBookableActors(wednesday)).toEqual(PERSON_ORDER);
  });

  it('lets the player book someone who did not ask for time', () => {
    const monday = base();
    const asked = getDayRequests(monday);
    const outsider = PERSON_ORDER.find((actor) => !asked.includes(actor));
    expect(outsider).toBeTruthy();

    const s = performAction(monday, {
      type: 'scheduleConversations',
      actors: [outsider!, 'nadia'],
    } as Action);
    expect(s.booked).toEqual([outsider, 'nadia']);
  });

  it('keeps the unselected Monday request in Tuesday’s hint list', () => {
    const tuesday = {
      ...base(),
      day: 2,
      slotsTotal: 2,
      slotsLeft: 2,
      booked: [],
      talked: { nadia: 1, priya: 1 },
    };
    expect(getDayRequests(tuesday)).toEqual(['ruth', 'iris', 'marcus']);
  });

  it('only starts the next booked conversation and lets the pending slot change', () => {
    const requests = getDayRequests(base());
    let s = performAction(base(), {
      type: 'scheduleConversations',
      actors: [requests[0], requests[1]],
    } as Action);
    expect(getNextBooked(s)).toBe(requests[0]);

    const wrong = performAction(s, {
      type: 'talk',
      actor: requests[1],
    } as Action);
    expect(wrong.phase).toBe('hub');

    s = performAction(s, { type: 'talk', actor: requests[0] } as Action);
    expect(s.phase).toBe('dialogue');
    s = performAction(s, { type: 'option', index: 0 } as Action);
    if (s.phase === 'response') {
      s = performAction(s, { type: 'finishResponse' } as Action);
    }
    s = performAction(s, { type: 'continueAfterDebrief' } as Action);
    expect(s.phase).toBe('hub');
    expect(getNextBooked(s)).toBe(requests[1]);

    s = performAction(s, {
      type: 'scheduleConversations',
      actors: [requests[0], requests[2]],
    } as Action);
    expect(s.booked).toEqual([requests[0], requests[2]]);
    expect(getNextBooked(s)).toBe(requests[2]);

    const locked = performAction(s, {
      type: 'scheduleConversations',
      actors: [requests[1], requests[2]],
    } as Action);
    expect(locked.booked).toEqual([requests[0], requests[2]]);
  });

  it('returns to the office after the last daytime conversation', () => {
    const finished = performAction(
      {
        ...scheduled(base(), 'nadia'),
        phase: 'debrief',
        slotsLeft: 0,
      },
      { type: 'continueAfterDebrief' } as Action,
    );
    expect(finished.phase).toBe('hub');

    const wednesday = performAction(
      {
        ...scheduled(base(), 'nadia'),
        day: 3,
        phase: 'debrief',
        slotsLeft: 0,
      },
      { type: 'continueAfterDebrief' } as Action,
    );
    expect(wednesday.phase).toBe('arrival');
  });

  it('rejects duplicate or incomplete schedules', () => {
    const requests = getDayRequests(base());
    const duplicate = performAction(base(), {
      type: 'scheduleConversations',
      actors: [requests[0], requests[0]],
    } as Action);
    expect(duplicate.booked).toEqual([]);

    const incomplete = performAction(base(), {
      type: 'scheduleConversations',
      actors: [requests[0]],
    } as Action);
    expect(incomplete.booked).toEqual([]);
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
    expect(accepted.flags.predictor_built).toBeUndefined();

    const rejected = focus(base(), ['predictor-build', 'demo-data']);
    expect(rejected.phase).toBe('work');
  });

  it('builds the demo-quality predictor in one day once Priya estimates it', () => {
    const built = focus(base(), ['predictor-build'], {
      facts: { ...base().facts, eng_estimates: true },
    });
    expect(built.phase).toBe('recap');
    expect(built.flags.predictor_built).toBe(true);
  });
});

describe('leaving the board', () => {
  it('returns to the office without committing a focus', () => {
    const board = performAction(hub(base(), { slotsLeft: 0 }), {
      type: 'goToWork',
    } as Action);
    expect(board.phase).toBe('work');

    const back = performAction(board, { type: 'leaveWork' } as Action);
    expect(back.phase).toBe('hub');
    expect(back.workDone).toEqual(board.workDone);
    expect(back.slotsLeft).toBe(0);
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

describe('open questions', () => {
  it('uses Priya’s estimate as the waitlist card’s open question', () => {
    const waitlist = getWorkOptions(base()).find(
      (o) => o.id === 'waitlist-fix',
    );
    expect(waitlist?.unknown?.actor).toBe('priya');
    expect(waitlist?.unknown?.fact).toBe('eng_estimates');
    expect(waitlist?.unknown?.open).toBe(true);
  });

  it('shows the same work question on the board and the calendar', () => {
    const s = {
      ...base(),
      facts: { eng_estimates: true },
      talked: { priya: 1 },
    };
    const predictor = getWorkOptions(s).find((o) => o.id === 'predictor-build');
    expect(predictor?.unknown?.open).toBe(true);
    expect(getOpenWorkQuestionsForActor(s, 'priya')).toContain(
      predictor?.unknown?.question,
    );
  });

  it('carries an open question into the next day’s requests', () => {
    const estimated = {
      ...base(),
      facts: { ...base().facts, eng_estimates: true },
      talked: { ...base().talked, priya: 1 },
    };
    const s = focus({ ...estimated, day: 1 }, ['predictor-build']);
    expect(s.lastWorkIds).toEqual(['predictor-build']);

    const tuesday = {
      ...s,
      day: 2,
      phase: 'hub' as const,
      slotsTotal: 2,
      slotsLeft: 2,
      booked: [],
      danaBriefed: true,
    };
    expect(getDayRequests(tuesday)).toEqual(['priya', 'ruth', 'iris']);
  });

  it('does not carry a question the committed work answered', () => {
    const estimated = {
      ...base(),
      facts: {
        ...base().facts,
        eng_estimates: true,
        data_dependency: true,
      },
      talked: { ...base().talked, priya: 1 },
    };
    const s = focus({ ...estimated, day: 1 }, ['predictor-build']);
    const tuesday = {
      ...s,
      day: 2,
      phase: 'hub' as const,
      slotsTotal: 2,
      slotsLeft: 2,
      booked: [],
      danaBriefed: true,
    };
    expect(getDayRequests(tuesday)).toEqual(['ruth', 'iris', 'marcus']);
  });

  it('makes the portfolio slide reflect whether Iris had the numbers', () => {
    const withoutData = focus(base(), ['portfolio-case'], {
      facts: { ...base().facts, portfolio_insight: true },
    });
    expect(withoutData.dayWorkResult).toContain('not the renewal case');

    const withData = focus(base(), ['portfolio-case'], {
      facts: {
        ...base().facts,
        portfolio_insight: true,
        portfolio_data: true,
      },
    });
    expect(withData.dayWorkResult).toContain('forty-location revenue problem');
  });
});

describe('legal review', () => {
  it('keeps a clean set unsigned until Ruth explicitly signs it off', () => {
    let s = say(base(), 'ruth');
    s = focus(s, ['demo-data']);
    expect(s.flags.demo_data_safe).toBe(true);
    expect(s.flags.legal_review).toBeFalsy();

    s = say({ ...s, day: 2, talked: { ...s.talked, ruth: 1 } }, 'ruth');
    expect(s.flags.legal_review).toBe(true);
  });

  it('records review when clean data was built before Ruth', () => {
    let s = focus(base(), ['demo-data']);
    s = say({ ...s, day: 2 }, 'ruth');
    expect(s.flags.demo_data_safe).toBe(true);
    expect(s.flags.legal_review).toBe(true);
  });

  it('allows sign-off on Wednesday before the demo', () => {
    let s = focus(base(), ['demo-data']);
    s = say({ ...s, day: 3 }, 'ruth');
    expect(s.flags.legal_review).toBe(true);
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

  it('only records review when the player asks Ruth to sign off', () => {
    let s = focus(base(), ['demo-data']);
    s = say({ ...s, day: 2 }, 'ruth', 1);
    expect(s.flags.demo_data_safe).toBe(true);
    expect(s.flags.legal_review).toBeFalsy();
  });

  it('names the sign-off action and confirms it in Ruth’s answer', () => {
    let s = focus(base(), ['demo-data']);
    s = { ...s, day: 2, talked: { ...s.talked, ruth: 1 } };
    const talking = performAction(scheduled(s, 'ruth'), {
      type: 'talk',
      actor: 'ruth',
    } as Action);
    expect(talking.pending?.options[0].label).toBe(
      'Ask Ruth to review and sign off the synthetic set.',
    );
    s = performAction(talking, { type: 'option', index: 0 } as Action);
    expect(s.flags.legal_review).toBe(true);
    expect(s.response?.text).toContain('reviewed and signed off');
  });

  it('has Ruth refuse to sign off after the player ignored legal', () => {
    let s = focus(
      { ...base(), flags: { ...base().flags, legal_ignored: true } },
      ['demo-data'],
    );
    s = { ...s, day: 2, talked: { ...s.talked, ruth: 1 } };
    s = say(s, 'ruth');
    expect(s.flags.legal_review).toBeFalsy();
    expect(s.response?.text).toContain('will not sign off');
  });

  it('pulls the guest story on Wednesday when no set was built', () => {
    let s: GameState = {
      ...base(),
      day: 3,
      talked: { ...base().talked, ruth: 1 },
    };
    s = say(s, 'ruth');
    expect(s.flags.legal_review).toBeFalsy();
    expect(s.flags.no_guest_story).toBe(true);
    expect(s.response?.text).toContain('front desk workflow');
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
        host_story_ready: true,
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
    expect(outcome.score).toBe(142);
    expect(outcome.grade).toBe('S');
    expect(outcome.archetype).toBe('The Closer');
  });

  it('treats clean data without sign-off as safe, not The Gambler', () => {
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
    expect(outcome.archetype).toBe('The Closer');
    expect(outcome.retro).toContain(
      'The synthetic set was built to Ruth’s requirements but never signed off.',
    );
  });

  it('keeps no safe data as a product archetype, not The Gambler', () => {
    const state: GameState = {
      ...base(),
      flags: {
        ...base().flags,
        waitlist_fixed: true,
        demo_data_safe: false,
        legal_review: false,
        portfolio_case: true,
        host_story_ready: true,
      },
      facts: {
        ...base().facts,
        host_story: true,
        legal_safe_path: true,
      },
    };
    const outcome = computeOutcome(state, 'problem-first');
    expect(outcome.archetype).toBe('The Closer');
    expect(outcome.grade).toBe('C');
  });

  it('makes deliberate legal ignore The Gambler', () => {
    const state: GameState = {
      ...base(),
      flags: {
        ...base().flags,
        waitlist_fixed: true,
        legal_ignored: true,
        host_story_ready: true,
      },
      facts: { ...base().facts, host_story: true },
    };
    const outcome = computeOutcome(state, 'problem-first');
    expect(outcome.archetype).toBe('The Gambler');
  });

  it('treats a pulled guest story as safe but thinner', () => {
    const state: GameState = {
      ...base(),
      flags: {
        ...base().flags,
        waitlist_fixed: true,
        no_guest_story: true,
        demo_data_safe: true,
        legal_review: true,
      },
      facts: { ...base().facts, host_story: true },
    };
    const outcome = computeOutcome(state, 'problem-first');
    expect(outcome.archetype).not.toBe('The Gambler');
    expect(outcome.demoText).toContain('You pull the guest story');
  });

  it('makes the fix plus one-day AI demo The Showman', () => {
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
        eng_estimates: true,
        buyer_real_need: true,
        host_story: true,
        roadmap_agreed: true,
      },
    };
    const outcome = computeOutcome(state, 'vision-first');
    expect(outcome.archetype).toBe('The Showman');
    expect(outcome.demoText).toContain('You pull the guest story');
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

describe('desk notebook', () => {
  it('starts empty and shows one open question per person', () => {
    const s = base();
    expect(s.factsLearned).toEqual([]);
    const notebook = getNotebookData(s);
    expect(notebook.facts).toEqual([]);
    expect(notebook.openQuestions.some((q) => q.actor === 'nadia')).toBe(true);
    expect(notebook.openQuestions.some((q) => q.actor === 'ruth')).toBe(true);
    expect(new Set(notebook.openQuestions.map((q) => q.actor)).size).toBe(
      notebook.openQuestions.length,
    );
  });

  it('adds provenance and a correction marker to learned facts', () => {
    let s = say(base(), 'marcus', 0);
    s = say({ ...s, talked: { ...s.talked, marcus: 1 } }, 'marcus', 0);
    const fact = getNotebookData(s).facts.find(
      (entry) => entry.id === 'buyer_real_need',
    );
    expect(fact?.source).toBe('Marcus');
    expect(fact?.day).toBe(1);
    expect(fact?.updatedFrom).toContain('Sales is selling live AI');
  });

  it('keeps learned facts in the order they were learned', () => {
    let s = say(base(), 'nadia', 0);
    s = say(s, 'priya', 0);
    expect(s.factsLearned.slice(0, 2)).toEqual(['host_pain', 'eng_estimates']);
    expect(getNotebookData(s).facts.map((fact) => fact.id)).toEqual(
      s.factsLearned,
    );
  });

  it('uses the same fact copy as the end-of-day brief data', () => {
    const s = say(base(), 'nadia', 0);
    const [fact] = getNotebookData(s).facts;
    const info = FACT_INFO[fact.id];
    expect(info).toBeTruthy();
    expect(fact.title).toBe(info.title);
    expect(fact.body).toBe(info.body);
    expect(s.dayFacts).toContain(fact.id);
  });

  it('removes an open question once its fact is learned', () => {
    let s = say(base(), 'nadia', 0);
    expect(
      getNotebookData(s).openQuestions.some((q) => q.actor === 'nadia'),
    ).toBe(true);
    s = say(s, 'nadia', 0);
    expect(
      getNotebookData(s).openQuestions.some((q) => q.actor === 'nadia'),
    ).toBe(false);
  });

  it('matches the end-of-day open-question source', () => {
    const s = base();
    const notebook = getNotebookData(s);
    expect(notebook.openQuestions).toEqual(getOpenQuestions(s));
  });

  it('resets the notebook when the player starts again', () => {
    const s = say(base(), 'nadia', 0);
    const restarted = performAction(s, { type: 'restart', seed: 99 } as Action);
    expect(restarted.factsLearned).toEqual([]);
    expect(restarted.facts).toEqual({});
    expect(getNotebookData(restarted).facts).toEqual([]);
  });
});
