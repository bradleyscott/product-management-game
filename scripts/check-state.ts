import { BEATS } from '../src/engine/content';
import {
  createGame,
  getDayRequests,
  getWorkOptions,
  performAction,
} from '../src/engine/game';
import type { ActorId, GameState } from '../src/engine/types';

function base(): GameState {
  let s = createGame(12345);
  s = performAction(s, {
    type: 'chooseCharacter',
    name: 'Tester',
    avatar: 'alex',
  });
  s = performAction(s, { type: 'continueCompany' });
  s = performAction(s, { type: 'talk', actor: 'dana' });
  s = performAction(s, { type: 'start' });
  return s;
}

function hub(
  s: GameState,
  flags: Record<string, boolean | number | string> = {},
  talked: Partial<Record<ActorId, number>> = {},
): GameState {
  return {
    ...s,
    flags: { ...s.flags, ...flags },
    talked: { ...s.talked, ...talked },
    phase: 'hub',
    slotsTotal: 2,
    slotsLeft: 2,
    danaBriefed: true,
    booked: [],
    pending: null,
    response: null,
    debrief: null,
  };
}

function scheduled(
  s: GameState,
  actor: ActorId,
  flags: Record<string, boolean | number | string> = {},
  talked: Partial<Record<ActorId, number>> = {},
): GameState {
  return {
    ...hub(s, flags, talked),
    slotsTotal: 1,
    slotsLeft: 1,
    booked: [actor],
  };
}

function textOf(s: GameState, actor: ActorId, flags = {}, talked = {}): string {
  const r = performAction(scheduled(s, actor, flags, talked), {
    type: 'talk',
    actor,
  });
  return r.pending?.text ?? '';
}

function responseOf(
  s: GameState,
  actor: ActorId,
  index: number,
  flags = {},
  talked = {},
): string {
  const r = performAction(scheduled(s, actor, flags, talked), {
    type: 'talk',
    actor,
  });
  const r2 = performAction(r, { type: 'option', index });
  return r2.response?.text ?? '';
}

function labelsOf(s: GameState, actor: ActorId, flags = {}, talked = {}) {
  const r = performAction(scheduled(s, actor, flags, talked), {
    type: 'talk',
    actor,
  });
  return r.pending?.options.map((o) => o.label) ?? [];
}

let failures = 0;
function check(name: string, ok: boolean, detail = '') {
  if (!ok) {
    failures += 1;
    console.log(`FAIL ${name} ${detail}`);
  } else {
    console.log(`ok   ${name}`);
  }
}

const s = base();

// Nadia: before and after the fix.
check('nadia-1 before fix', /drowning/.test(textOf(s, 'nadia')));
check(
  'nadia-1 after fix',
  /on the mend/.test(textOf(s, 'nadia', { waitlist_fixed: true })),
);
check(
  'nadia-1 after fix not drowning',
  !/drowning/.test(textOf(s, 'nadia', { waitlist_fixed: true })),
);
check(
  'nadia-2 before fix is hypothetical',
  /walked me through/.test(textOf(s, 'nadia', {}, { nadia: 1 })),
);
check(
  'nadia-2 before fix does not claim run',
  !/ran the new flow/.test(textOf(s, 'nadia', {}, { nadia: 1 })),
);
check(
  'nadia-2 after fix reports run',
  /ran the new flow/.test(
    textOf(s, 'nadia', { waitlist_fixed: true }, { nadia: 1 }),
  ),
);
check(
  'nadia-1 response after fix is past',
  /before the fix/.test(responseOf(s, 'nadia', 1, { waitlist_fixed: true })),
);
check(
  'nadia-1 response before fix is present',
  /at the flagship/.test(responseOf(s, 'nadia', 1)),
);
check(
  'nadia-1 training label after fix',
  /Was this/.test(labelsOf(s, 'nadia', { waitlist_fixed: true })[2] ?? ''),
);

// Priya: before, after fix, after predictor.
check(
  'priya-1 before fix says map broken',
  /does not update/.test(textOf(s, 'priya')),
);
check(
  'priya-1 after fix says map works',
  /already in/.test(textOf(s, 'priya', { waitlist_fixed: true })),
);
check(
  'priya-1 after fix not broken',
  !/does not update/.test(textOf(s, 'priya', { waitlist_fixed: true })),
);
check(
  'priya-1 after predictor says built',
  /predictor demo is built/.test(textOf(s, 'priya', { predictor_built: true })),
);
check(
  'priya-1 ship response after fix',
  /The fix is in/.test(responseOf(s, 'priya', 0, { waitlist_fixed: true })),
);
check(
  'priya-1 AI response after predictor',
  /It is built/.test(responseOf(s, 'priya', 1, { predictor_built: true })),
);
check(
  'priya-2 before fix proposes fix',
  /We can fix the waitlist/.test(textOf(s, 'priya', {}, { priya: 1 })),
);
check(
  'priya-2 after fix says generating',
  /already generating/.test(
    textOf(s, 'priya', { waitlist_fixed: true }, { priya: 1 }),
  ),
);
check(
  'priya-2 after predictor says built',
  /predictor demo is built/.test(
    textOf(s, 'priya', { predictor_built: true }, { priya: 1 }),
  ),
);
check(
  'priya-2 fix response after fix',
  /already generating/.test(
    responseOf(s, 'priya', 0, { waitlist_fixed: true }, { priya: 1 }),
  ),
);
check(
  'priya-2 fake response after predictor',
  /already convincing/.test(
    responseOf(s, 'priya', 1, { predictor_built: true }, { priya: 1 }),
  ),
);
check(
  'priya-2 fix label after fix',
  /build on the fix/.test(
    labelsOf(s, 'priya', { waitlist_fixed: true }, { priya: 1 })[0] ?? '',
  ),
);

// Iris: numbers pulled and predictor built.
check(
  'iris-1 before case offers pull',
  /I can pull the numbers/.test(textOf(s, 'iris')),
);
check(
  'iris-1 after case says pulled',
  /already pulled the numbers/.test(
    textOf(s, 'iris', { portfolio_case: true }),
  ),
);
check(
  'iris-2 before predictor says slide',
  /would be a slide/.test(textOf(s, 'iris', {}, { iris: 1 })),
);
check(
  'iris-2 after predictor says demo model',
  /demo model/.test(textOf(s, 'iris', { predictor_built: true }, { iris: 1 })),
);
check(
  'iris-2 after predictor not slide',
  !/would be a slide/.test(
    textOf(s, 'iris', { predictor_built: true }, { iris: 1 }),
  ),
);
check(
  'iris-2 case label puts slide in demo',
  /Put the forty-location slide in the demo\./.test(
    labelsOf(s, 'iris', { portfolio_case: true }, { iris: 1 })[0] ?? '',
  ),
);
check(
  'iris-1 number response after case',
  /already pulled/.test(responseOf(s, 'iris', 2, { portfolio_case: true })),
);

// Ruth: no data, safe data, reviewed data.
check(
  'ruth-1 before data warns real',
  /demo dataset includes real guest/.test(textOf(s, 'ruth')),
);
check(
  'ruth-1 before data separates build and sign-off',
  /build it by Tuesday night/.test(textOf(s, 'ruth')) &&
    /before the demo/.test(textOf(s, 'ruth')),
);
check(
  'ruth-1 after safe says built',
  /synthetic demo set is built/.test(
    textOf(s, 'ruth', { demo_data_safe: true }),
  ),
);
check(
  'ruth-1 after review says reviewed',
  /built, reviewed and signed off/.test(
    textOf(s, 'ruth', { demo_data_safe: true, legal_review: true }),
  ),
);
check(
  'ruth-1 safe label names sign-off',
  /review and sign off/.test(
    labelsOf(s, 'ruth', { demo_data_safe: true })[0] ?? '',
  ),
);
check(
  'ruth-1 safe response signs off',
  /reviewed and signed off/.test(
    responseOf(s, 'ruth', 0, { demo_data_safe: true }),
  ),
);
check(
  'ruth-1 reviewed response says reviewed',
  /reviewed and signed off/.test(
    responseOf(s, 'ruth', 0, { demo_data_safe: true, legal_review: true }),
  ),
);
check(
  'ruth-2 before data separates build and sign-off',
  /Build the synthetic set by Tuesday night/.test(
    textOf(s, 'ruth', {}, { ruth: 1 }),
  ) && /before the demo/.test(textOf(s, 'ruth', {}, { ruth: 1 })),
);
check(
  'ruth-2 after safe says built',
  /The synthetic set is built/.test(
    textOf(s, 'ruth', { demo_data_safe: true }, { ruth: 1 }),
  ),
);
check(
  'ruth-2 after review says reviewed',
  /built, reviewed and signed off/.test(
    textOf(
      s,
      'ruth',
      { demo_data_safe: true, legal_review: true },
      { ruth: 1 },
    ),
  ),
);
check(
  'ruth-2 safe label names sign-off',
  /review and sign off/.test(
    labelsOf(s, 'ruth', { demo_data_safe: true }, { ruth: 1 })[0] ?? '',
  ),
);
check(
  'ruth-2 review label says signed off',
  /is signed off/.test(
    labelsOf(
      s,
      'ruth',
      { demo_data_safe: true, legal_review: true },
      { ruth: 1 },
    )[0] ?? '',
  ),
);
check(
  'ruth-2 safe response signs off',
  /reviewed and signed off/.test(
    responseOf(s, 'ruth', 0, { demo_data_safe: true }, { ruth: 1 }),
  ),
);
check(
  'ruth-2 review response says signed off',
  /reviewed and signed off/.test(
    responseOf(
      s,
      'ruth',
      0,
      { demo_data_safe: true, legal_review: true },
      { ruth: 1 },
    ),
  ),
);

// Tuesday brief and interruption reflect the dataset state.
function tuesday(flags: Record<string, boolean>): GameState {
  const state = hub(s, flags);
  state.day = 1;
  state.phase = 'recap';
  return performAction(state, { type: 'nextDay' });
}
const tuePlain = tuesday({});
check(
  'tuesday plain warns real data',
  /real guest names/.test(tuePlain.briefing),
);
check(
  'tuesday plain interruption warns real data',
  /real guest names/.test(tuePlain.interruption ?? ''),
);
const tueSafe = tuesday({ demo_data_safe: true });
check(
  'tuesday safe says built',
  /synthetic demo data is built/.test(tueSafe.briefing),
);
check(
  'tuesday safe says Ruth can sign it off',
  /can sign it off/.test(tueSafe.briefing),
);
check(
  'tuesday safe interruption says Ruth can sign it off',
  /can sign off/.test(tueSafe.interruption ?? ''),
);
const tueReviewed = tuesday({ demo_data_safe: true, legal_review: true });
check(
  'tuesday reviewed says reviewed',
  /built, reviewed and signed off/.test(tueReviewed.briefing),
);
check(
  'tuesday reviewed interruption signed off',
  /signed off/.test(tueReviewed.interruption ?? ''),
);

// Wednesday: the Tuesday review window has passed.
const wed = { ...s, day: 3 };
check(
  'ruth-1 wednesday no data says too late',
  /demo is today/.test(textOf(wed, 'ruth')) &&
    !/Tuesday night/.test(textOf(wed, 'ruth')),
);
check(
  'ruth-2 wednesday no data says no time',
  /no time to build a synthetic set/.test(textOf(wed, 'ruth', {}, { ruth: 1 })),
);
check(
  'ruth-1 wednesday safe offers sign-off',
  /Sign it off with me now/.test(textOf(wed, 'ruth', { demo_data_safe: true })),
);
check(
  'ruth-2 wednesday safe offers sign-off',
  /Sign it off with me now/.test(
    textOf(wed, 'ruth', { demo_data_safe: true }, { ruth: 1 }),
  ),
);
check(
  'ruth-1 wednesday no data response pulls story',
  /Pull the guest story/.test(responseOf(wed, 'ruth', 0)),
);
check(
  'ruth-1 wednesday safe response signs off',
  /reviewed and signed off/.test(
    responseOf(wed, 'ruth', 0, { demo_data_safe: true }),
  ),
);
check(
  'ruth-2 wednesday no data label pulls story',
  /Pull the guest story/.test(labelsOf(wed, 'ruth', {}, { ruth: 1 })[0] ?? ''),
);
check(
  'ruth-2 wednesday no data response pulls story',
  /front desk workflow/.test(responseOf(wed, 'ruth', 0, {}, { ruth: 1 })),
);

// Legal review works in either order: build then talk, or talk then build.
function buildThenTalkRuth(day: number, ignored = false) {
  let state = base();
  state = {
    ...state,
    day: 1,
    phase: 'work',
    slotsLeft: 0,
    flags: { ...state.flags, ...(ignored ? { legal_ignored: true } : {}) },
  };
  state = performAction(state, { type: 'chooseFocus', ids: ['demo-data'] });
  state = {
    ...state,
    day,
    phase: 'hub',
    slotsTotal: 1,
    slotsLeft: 1,
    danaBriefed: true,
    booked: ['ruth'],
    pending: null,
    response: null,
    debrief: null,
    recap: null,
  };
  state = performAction(state, { type: 'talk', actor: 'ruth' });
  state = performAction(state, { type: 'option', index: 0 });
  return performAction(state, { type: 'finishResponse' });
}
const reviewAfterTalk = buildThenTalkRuth(2);
check(
  'legal review records when Ruth signs off after build',
  !!reviewAfterTalk.flags.legal_review &&
    !!reviewAfterTalk.flags.demo_data_safe,
);
const lateReview = buildThenTalkRuth(3);
check(
  'legal review records on Wednesday before the demo',
  !!lateReview.flags.legal_review,
);
let unsignedState = scheduled(s, 'ruth');
unsignedState = performAction(unsignedState, { type: 'talk', actor: 'ruth' });
unsignedState = performAction(unsignedState, { type: 'option', index: 0 });
const unsigned = performAction(
  { ...unsignedState, phase: 'work', slotsLeft: 0 },
  { type: 'chooseFocus', ids: ['demo-data'] },
);
check(
  'building a clean set alone does not sign it off',
  !!unsigned.flags.demo_data_safe && !unsigned.flags.legal_review,
);
const ignoredReview = buildThenTalkRuth(2, true);
check(
  'ignored legal is not marked reviewed',
  !ignoredReview.flags.legal_review,
);

const spikeBefore = getWorkOptions(base()).some(
  (o) => o.id === 'predictor-spike',
);
check('predictor spike card is available before a build', spikeBefore);
const spikeStarted = getWorkOptions({
  ...base(),
  workProgress: { 'predictor-build': 1 },
}).some((o) => o.id === 'predictor-spike');
check('predictor spike card is hidden once a build starts', !spikeStarted);
const spikeBuilt = getWorkOptions({
  ...base(),
  flags: { ...base().flags, predictor_built: true },
}).some((o) => o.id === 'predictor-spike');
check('predictor spike card is hidden after a build', !spikeBuilt);

const carriedState = performAction(
  { ...base(), phase: 'work', day: 1, slotsLeft: 0 },
  { type: 'chooseFocus', ids: ['predictor-build'] },
);
const carriedTuesday = {
  ...carriedState,
  day: 2,
  phase: 'hub' as const,
  slotsTotal: 2,
  slotsLeft: 2,
  booked: [],
  danaBriefed: true,
};
check(
  'open questions mark tomorrow’s calendar',
  getDayRequests(carriedTuesday).includes('priya'),
);
const resolvedTuesday = {
  ...carriedTuesday,
  facts: { ...carriedTuesday.facts, data_dependency: true },
};
check(
  'answered questions do not mark tomorrow’s calendar',
  !getDayRequests(resolvedTuesday).includes('priya'),
);

// Work focus: one full day of capacity, or one multi-day focus.
function focusState(
  flags: Record<string, boolean | number | string> = {},
  facts: Record<string, boolean> = {},
): GameState {
  const state = base();
  return {
    ...state,
    phase: 'work',
    day: 1,
    slotsLeft: 0,
    flags: { ...state.flags, ...flags },
    facts: { ...state.facts, ...facts },
    workDone: [],
    workProgress: {},
    dayWorkTitle: undefined,
    dayWorkResult: undefined,
    recap: null,
  };
}
function focus(
  flags: Record<string, boolean> = {},
  facts: Record<string, boolean> = {},
  ids: string[] = [],
) {
  return performAction(focusState(flags, facts), { type: 'chooseFocus', ids });
}

const fixOnly = focus({}, {}, ['waitlist-fix']);
check(
  'focus: unestimated full day reserves two days',
  fixOnly.phase === 'recap' &&
    !fixOnly.flags.waitlist_fixed &&
    fixOnly.workProgress['waitlist-fix'] === 1,
);
const fixEstimated = focus({}, { eng_estimates: true }, ['waitlist-fix']);
check(
  'focus: estimated full day accepted',
  fixEstimated.phase === 'recap' && !!fixEstimated.flags.waitlist_fixed,
);
const predictorEstimated = focus({}, { eng_estimates: true }, [
  'predictor-build',
]);
check(
  'focus: estimated predictor finishes in one day',
  predictorEstimated.phase === 'recap' &&
    !!predictorEstimated.flags.predictor_built,
);
const halfOnly = focus({}, {}, ['demo-data']);
check(
  'focus: half day alone accepted',
  halfOnly.phase === 'recap' && !!halfOnly.flags.demo_data_safe,
);
const twoHalves = focus({}, { portfolio_insight: true }, [
  'demo-data',
  'portfolio-case',
]);
check(
  'focus: two half days accepted',
  twoHalves.phase === 'recap' &&
    !!twoHalves.flags.demo_data_safe &&
    !!twoHalves.flags.portfolio_case,
);
const fullPlusHalf = focus({}, { portfolio_insight: true }, [
  'waitlist-fix',
  'portfolio-case',
]);
check('focus: full day plus half day rejected', fullPlusHalf.phase === 'work');
const multiOnly = focus({}, {}, ['predictor-build']);
check(
  'focus: multi-day alone accepted',
  multiOnly.phase === 'recap' &&
    multiOnly.workProgress['predictor-build'] === 1,
);
const multiPlusHalf = focus({}, {}, ['predictor-build', 'demo-data']);
check(
  'focus: multi-day plus half day rejected',
  multiPlusHalf.phase === 'work',
);
const lockedPortfolio = focus({}, {}, ['portfolio-case']);
check('focus: locked portfolio rejected', lockedPortfolio.phase === 'work');

// All resolved labels must be strings, not functions.
const forLabels = performAction(scheduled(s, 'ruth'), {
  type: 'talk',
  actor: 'ruth',
});
check(
  'labels resolved to strings',
  (forLabels.pending?.options ?? []).every((o) => typeof o.label === 'string'),
);

// Every dialogue beat must offer choices that can change the outcome. A beat
// whose options only change the response text is a fake choice.
for (const beats of Object.values(BEATS)) {
  if (!beats) continue;
  for (const beat of beats) {
    const signatures = new Set(
      beat.options.map((option) => {
        const parts = option.effects.flatMap((effect) => {
          if (effect.t === 'fact' && effect.id) return `fact:${effect.id}`;
          if (effect.t === 'flag' && effect.key) return `flag:${effect.key}`;
          return [];
        });
        if (option.signOff) parts.push('sign-off');
        return [...new Set(parts)].sort().join('|');
      }),
    );
    check(
      `dialogue ${beat.id} has distinct outcomes`,
      signatures.size > 1,
      `(${signatures.size} signature${signatures.size === 1 ? '' : 's'})`,
    );
  }
}

if (failures > 0) {
  console.log(`\n${failures} state checks failed`);
  process.exit(1);
}
console.log('\nAll state checks passed');
