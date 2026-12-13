import {
  ACTORS,
  BEAT_RESPONSES,
  BEATS,
  DANA_BRIEF,
  FACT_INFO,
  PERSON_ORDER,
  TUESDAY_BRIEF,
  WEDNESDAY_BRIEF,
  WORK_OPTIONS,
  type WorkOptionDef,
  type WorkUnknownDef,
} from './content';
import { getLegalTier } from './legal';
import { computeOutcome } from './score';
import type {
  Action,
  ActorId,
  DebriefData,
  Effect,
  GameState,
  Pending,
  RecapData,
  Tone,
} from './types';

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday'];
const DEMO_DAY = 3;

function addLog(s: GameState, text: string, tone: Tone = 'info'): void {
  s.log.push({ id: s.nextLogId++, text, tone, day: s.day });
  if (s.log.length > 60) s.log.splice(0, s.log.length - 60);
}

function snapshotDay(s: GameState): void {
  s.dayFacts = [];
  s.dayWorkTitle = undefined;
  s.dayWorkResult = undefined;
}

export function createGame(
  seed = Date.now() >>> 0,
  character?: { name: string; avatar: string },
): GameState {
  const s: GameState = {
    seed: seed >>> 0,
    playerName: character?.name ?? '',
    playerAvatar: character?.avatar ?? 'alex',
    day: 1,
    phase: character ? 'company' : 'character',
    slotsLeft: 2,
    slotsTotal: 2,
    booked: [],
    danaBriefed: false,
    facts: {},
    factsLearned: [],
    factDays: {},
    flags: {},
    talked: {},
    pending: null,
    response: null,
    debrief: null,
    recap: null,
    workProgress: {},
    workDone: [],
    lastWorkIds: [],
    dayFacts: [],
    briefing: DANA_BRIEF,
    log: [],
    nextLogId: 1,
    ended: false,
  };
  addLog(
    s,
    character ? `You are ${character.name}.` : 'Choose your PM.',
    'story',
  );
  return s;
}

export function getBeatForActor(s: GameState, actor: ActorId) {
  if (actor === 'dana') return null;
  const beats = BEATS[actor];
  if (!beats) return null;
  const count = s.talked[actor] ?? 0;
  if (count >= 2) return null;
  return beats[count];
}

export function hasNewBeat(s: GameState, actor: ActorId): boolean {
  return (
    s.phase === 'hub' &&
    s.slotsLeft > 0 &&
    actor !== 'dana' &&
    !!getBeatForActor(s, actor)
  );
}

export function getOpenQuestions(s: GameState) {
  return PERSON_ORDER.flatMap((actor) => {
    const workQuestions = getOpenWorkQuestionsForActor(s, actor);
    const fact = ACTORS[actor].openFact;
    const question =
      workQuestions[0] ??
      (fact && !s.facts[fact] ? ACTORS[actor].openQuestion : '');
    if (!question) return [];
    return [{ actor, name: ACTORS[actor].name, question }];
  });
}

/**
 * The notebook is a read-only view of the whole attempt. Facts are shown in
 * the order they were learned, with provenance; open questions are the current
 * state, one actionable question per person, taken from the same helper as the
 * end-of-day brief.
 */
export function getNotebookFacts(s: GameState) {
  return s.factsLearned.flatMap((id) => {
    const info = FACT_INFO[id];
    if (!info) return [];
    return [
      {
        id,
        ...info,
        source: ACTORS[info.actor].name,
        day: s.factDays?.[id],
        updatedFrom:
          info.supersedes && s.facts[info.supersedes]
            ? FACT_INFO[info.supersedes]?.title
            : undefined,
      },
    ];
  });
}

export function getNotebookData(s: GameState) {
  return {
    facts: getNotebookFacts(s),
    openQuestions: getOpenQuestions(s),
    assets: getDemoAssets(s),
    focus: s.dayWorkTitle,
    tomorrow: getTomorrowRequests(s),
  };
}

/**
 * The exact open questions this person can answer. The board uses the same
 * question strings, so the calendar and the work screen point at one another.
 * A finished card keeps its question while the question is still carried.
 */
export function getOpenWorkQuestionsForActor(
  s: GameState,
  actor: ActorId,
): string[] {
  const carried = new Set(s.lastWorkIds ?? []);
  return [
    ...new Set(
      getWorkOptions(s)
        .filter(
          (option) =>
            option.unknown?.open &&
            option.unknown.actor === actor &&
            (option.available || carried.has(option.id)),
        )
        .map((option) => option.unknown!.question),
    ),
  ];
}

/**
 * Everyone in the office who can still hold a real conversation. The calendar
 * lists the whole team rather than a shortlist, so the player is never funnelled
 * into one answer.
 */
export function getBookableActors(s: GameState): ActorId[] {
  if (!s.danaBriefed) return [];
  return PERSON_ORDER.filter((actor) => !!getBeatForActor(s, actor));
}

/**
 * The people who asked for time today. This is a hint on the calendar, not a
 * gate: every bookable character can be chosen. Carried open questions are
 * kept at the front of this list.
 */
const DAY_REQUEST_ORDER: Record<number, ActorId[]> = {
  1: ['nadia', 'priya', 'marcus', 'iris', 'ruth'],
  2: ['ruth', 'iris', 'marcus', 'nadia', 'priya'],
  3: ['priya', 'ruth', 'marcus', 'nadia', 'iris'],
};

export function getDayRequests(s: GameState): ActorId[] {
  if (!s.danaBriefed) return [];
  const count = Math.min(3, s.slotsTotal + 1);
  const priority = DAY_REQUEST_ORDER[s.day] ?? PERSON_ORDER;
  const hasBeat = (actor: ActorId) => !!getBeatForActor(s, actor);
  const fresh = priority.filter(
    (actor) => (s.talked[actor] ?? 0) === 0 && hasBeat(actor),
  );
  const followUps = priority.filter(
    (actor) => (s.talked[actor] ?? 0) === 1 && hasBeat(actor),
  );
  const pool =
    s.day === 1
      ? priority
      : s.day === 2
        ? [...fresh, ...followUps]
        : [...followUps, ...fresh];
  // The open question on yesterday's committed work becomes a guaranteed
  // request today. It keeps the one-more-than-slots rule: carried requests
  // take the place of the lowest-priority names in the pool.
  const carried =
    s.day > 1
      ? (s.lastWorkIds ?? [])
          .map((id) => WORK_OPTIONS.find((option) => option.id === id))
          .filter((option): option is WorkOptionDef => !!option?.unknown)
          .filter((option) => !isUnknownResolved(option.unknown!, s))
          .map((option) => option.unknown!.actor)
          .filter(hasBeat)
      : [];
  // Asking Nadia about the other restaurants points the next day at Iris.
  const portfolioLead: ActorId[] =
    s.flags.ask_portfolio && hasBeat('iris') ? ['iris'] : [];
  const seen = new Set<ActorId>();
  return [...carried, ...portfolioLead, ...pool]
    .filter((actor) => {
      if (seen.has(actor) || !hasBeat(actor)) return false;
      seen.add(actor);
      return true;
    })
    .slice(0, count);
}

export function getCompletedBooked(s: GameState): ActorId[] {
  const count = Math.max(
    0,
    Math.min(s.booked.length, s.slotsTotal - s.slotsLeft),
  );
  return s.booked.slice(0, count);
}

export function getPendingBooked(s: GameState): ActorId[] {
  return s.booked.slice(getCompletedBooked(s).length);
}

export function getNextBooked(s: GameState): ActorId | null {
  return getPendingBooked(s)[0] ?? null;
}

export function isDanaIntro(s: GameState): boolean {
  return s.phase === 'hub' && s.day === 1 && !s.danaBriefed;
}

/**
 * Free office chat. This deliberately never grants facts or spends a slot.
 * It explains the calendar when the player approaches someone out of turn.
 */
export function getSmallTalkLine(s: GameState, actor: ActorId): string {
  if (!s.danaBriefed) {
    return actor === 'dana'
      ? 'Dana is ready with the brief.'
      : 'Dana is waiting for you at the meeting nook. Go on — I’ll be here.';
  }
  if (actor === 'dana') {
    return 'You have my brief. Book your day at your desk.';
  }
  if (getCompletedBooked(s).includes(actor)) {
    return 'Thanks for hearing me out.';
  }
  const pending = getPendingBooked(s);
  const next = pending[0];
  if (pending.includes(actor) && actor !== next) {
    return next
      ? `I’m after ${ACTORS[next].name}. You can reorder at your desk.`
      : 'I’m later today. You can reorder at your desk.';
  }
  if (s.slotsLeft === 0) {
    return s.day === 3
      ? 'Cedar & Salt is waiting. Go on.'
      : 'The board is waiting. I’ll catch you after.';
  }
  if (getDayRequests(s).includes(actor)) {
    return 'I didn’t make the cut today. I’ll be around.';
  }
  return ACTORS[actor].greeting;
}

export function getDayName(day: number): string {
  return DAY_NAMES[Math.min(Math.max(day, 1), DAY_NAMES.length) - 1];
}

function plannedDays(option: WorkOptionDef, s: GameState): number {
  return !s.facts.eng_estimates && option.unestimatedDays !== undefined
    ? option.unestimatedDays
    : option.days;
}

function isUnknownResolved(unknown: WorkUnknownDef, s: GameState): boolean {
  if (s.facts[unknown.fact]) return true;
  return !!unknown.alsoResolvedBy?.some((fact) => s.facts[fact]);
}

function resolveUnknown(unknown: WorkUnknownDef | undefined, s: GameState) {
  if (!unknown) return undefined;
  const open = !isUnknownResolved(unknown, s);
  return {
    fact: unknown.fact,
    actor: unknown.actor,
    actorName: ACTORS[unknown.actor].name,
    question: unknown.question,
    known: unknown.known,
    open,
    consequence: open ? unknown.consequence?.(s) : undefined,
  };
}

export function getWorkOptions(s: GameState) {
  const predictorStarted =
    !!s.flags.predictor_built || (s.workProgress['predictor-build'] ?? 0) > 0;
  return WORK_OPTIONS.filter(
    (option) => option.id !== 'predictor-spike' || !predictorStarted,
  ).map((option) => {
    const available = option.available(s);
    const progress = s.workProgress[option.id] ?? 0;
    const days = plannedDays(option, s);
    const title =
      option.id === 'waitlist-fix' && progress > 0 && !s.flags.waitlist_fixed
        ? 'Continue the waitlist fix'
        : option.id === 'predictor-build' &&
            progress > 0 &&
            !s.flags.predictor_built
          ? 'Continue the AI predictor demo'
          : option.title;
    return {
      id: option.id,
      title,
      summary: option.summary,
      days,
      uncertain: days !== option.days,
      effort: option.effort(s),
      risk: option.risk(s),
      unknown: resolveUnknown(option.unknown, s),
      available,
      lockedReason: available ? undefined : option.lockedReason?.(s),
      progress,
      done: !!s.flags[
        option.id === 'waitlist-fix'
          ? 'waitlist_fixed'
          : option.id === 'predictor-build'
            ? 'predictor_built'
            : option.id === 'predictor-spike'
              ? 'predictor_spiked'
              : option.id === 'demo-data'
                ? 'demo_data_safe'
                : option.id === 'portfolio-case'
                  ? 'portfolio_case'
                  : ''
      ],
    };
  });
}

function applyEffects(
  s: GameState,
  effects: Effect[],
): { newFact?: { id: string; title: string; body: string } } {
  let newFact: { id: string; title: string; body: string } | undefined;
  for (const e of effects) {
    if (e.t === 'fact' && e.id) {
      if (!s.facts[e.id]) {
        s.facts[e.id] = true;
        s.factsLearned.push(e.id);
        s.factDays = s.factDays ?? {};
        s.factDays[e.id] = s.day;
        s.dayFacts.push(e.id);
        const info = FACT_INFO[e.id];
        if (info) {
          newFact = { id: e.id, title: info.title, body: info.body };
          addLog(s, `Notebook: ${info.title}`, 'story');
        }
      }
    } else if (e.t === 'flag' && e.key) {
      s.flags[e.key] = e.value ?? true;
    } else if (e.t === 'log' && e.text) {
      addLog(s, e.text, e.tone ?? 'info');
    }
  }
  return { newFact };
}

function nextLabel(s: GameState): string {
  if (s.slotsLeft > 0) {
    return `${s.slotsLeft} ${s.slotsLeft === 1 ? 'conversation' : 'conversations'} left today.`;
  }
  if (s.day === DEMO_DAY) return 'Cedar & Salt is next.';
  return 'The team is ready for today’s focus.';
}

function buildDebrief(
  s: GameState,
  actor: ActorId,
  speaker: string,
  optionLabel: string,
  newFact?: { id: string; title: string; body: string },
  warning = false,
): DebriefData {
  return {
    actor,
    speaker,
    title: `After ${speaker}.`,
    text: `You asked: “${optionLabel}.”`,
    fact: newFact,
    warning,
    next: nextLabel(s),
  };
}

export function getDemoAssets(s: GameState): string[] {
  const assets: string[] = [];
  if (s.flags.waitlist_fixed) assets.push('Waitlist and quote fix shipped.');
  if (s.flags.predictor_built)
    assets.push('AI predictor demo ready (demo-quality).');
  else if (s.flags.predictor_spiked)
    assets.push('Predictor effort and data dependency mapped; not built.');
  const legalTier = getLegalTier(s);
  if (
    s.flags.demo_data_safe &&
    legalTier !== 'pulled' &&
    legalTier !== 'ignored'
  ) {
    assets.push(
      legalTier === 'signed-off'
        ? 'Synthetic demo data ready and signed off.'
        : 'Synthetic demo data ready; Ruth has not signed it off.',
    );
  }
  if (legalTier === 'pulled')
    assets.push('Guest story pulled; no guest data in the demo.');
  if (legalTier === 'ignored')
    assets.push('Real guest data risk; legal has not cleared the demo.');
  if (legalTier === 'none') assets.push('No safe demo data yet.');
  if (s.flags.portfolio_case) {
    assets.push(
      s.facts.portfolio_data
        ? 'Forty-location no-show and table-turn slide ready.'
        : 'Flagship slide ready; no group numbers.',
    );
  }
  if (s.flags.host_story_ready)
    assets.push('Nadia’s front desk story is ready for the room.');
  if (s.flags.fix_recommended)
    assets.push('Engineering recommends the fix before the AI.');
  if (s.flags.demo_trick)
    assets.push('Predictor demo can be dressed up, but it is still guessing.');
  if (s.flags.portfolio_suppressed)
    assets.push('Forty-location numbers kept out of the demo.');
  if (assets.length === 0) assets.push('No demo assets built yet.');
  return assets;
}

export function getTomorrowRequests(
  s: GameState,
): { actor: ActorId; name: string }[] {
  if (s.day >= DEMO_DAY) return [];
  const nextDay = s.day + 1;
  const nextSlots = nextDay === DEMO_DAY ? 1 : 2;
  return getDayRequests({
    ...s,
    day: nextDay,
    slotsTotal: nextSlots,
    slotsLeft: nextSlots,
  }).map((actor) => ({ actor, name: ACTORS[actor].name }));
}

function buildRecap(s: GameState): RecapData {
  const facts = s.dayFacts
    .map((id) => {
      const info = FACT_INFO[id];
      if (!info) return null;
      return {
        id,
        title: info.title,
        body: info.body,
        actor: info.actor,
        source: ACTORS[info.actor].name,
        day: s.day,
        updatedFrom:
          info.supersedes && s.facts[info.supersedes]
            ? FACT_INFO[info.supersedes]?.title
            : undefined,
      };
    })
    .filter((fact): fact is NonNullable<typeof fact> => !!fact);
  return {
    day: s.day,
    workTitle: s.dayWorkTitle ?? 'No team focus',
    workResult: s.dayWorkResult ?? 'The team did not get to a focus.',
    facts,
    openQuestions: getOpenQuestions(s),
    assets: getDemoAssets(s),
    tomorrow: getTomorrowRequests(s),
  };
}

function beginDay(s: GameState, day: number): void {
  s.day = day;
  s.phase = 'hub';
  s.slotsTotal = day === 3 ? 1 : 2;
  s.slotsLeft = s.slotsTotal;
  s.booked = [];
  s.danaBriefed = day > 1;
  s.pending = null;
  s.debrief = null;
  s.recap = null;
  const legalTier = getLegalTier(s);
  s.briefing =
    day === 1
      ? DANA_BRIEF
      : day === 2
        ? legalTier === 'signed-off'
          ? 'Tuesday. Two conversations left. The synthetic demo data is built, reviewed and signed off. Keep the sample-data label visible and use the test phone. The flagship’s Friday night is still the proof point.'
          : legalTier === 'clean'
            ? 'Tuesday. Two conversations left. The synthetic demo data is built. Ruth can sign it off any time before the demo. Keep the sample-data label visible and use the test phone. The flagship’s Friday night is still the proof point.'
            : legalTier === 'pulled'
              ? 'Tuesday. Two conversations left. You are demoing without the guest story. No guest data will be shown, and the front desk workflow is still the proof point.'
              : TUESDAY_BRIEF
        : WEDNESDAY_BRIEF;
  s.interruption =
    day === 2
      ? legalTier === 'signed-off'
        ? 'Ruth signed off on the synthetic demo data. Keep the sample-data label visible and the test phone in the demo.'
        : legalTier === 'clean'
          ? 'Ruth can sign off the synthetic demo data any time before the demo. Keep the sample-data label visible and the test phone ready.'
          : legalTier === 'pulled'
            ? 'You are demoing without the guest story. Keep it that way; no guest data in the room.'
            : 'Ruth flagged the demo data: real guest names and phone numbers cannot be shown or texted.'
      : undefined;
  snapshotDay(s);
}

type ActionHandlers = {
  [K in Action['type']]: (
    s: GameState,
    action: Extract<Action, { type: K }>,
  ) => GameState;
};

const actionHandlers: ActionHandlers = {
  chooseCharacter: (s, action) => {
    if (s.phase !== 'character') return s;
    const name = action.name.trim().replace(/\s+/g, ' ').slice(0, 24) || 'Alex';
    s.playerName = name;
    s.playerAvatar = action.avatar || 'alex';
    s.phase = 'company';
    addLog(s, `You are ${name}.`, 'story');
    return s;
  },
  continueCompany: (s) => {
    if (s.phase !== 'company') return s;
    beginDay(s, 1);
    addLog(s, 'Monday. Dana is ready with the brief.', 'story');
    return s;
  },
  start: (s) => {
    if (s.phase !== 'brief') return s;
    s.danaBriefed = true;
    s.phase = 'hub';
    addLog(
      s,
      'Dana has set the day. Book two conversations at your desk.',
      'story',
    );
    return s;
  },
  scheduleConversations: (s, action) => {
    if (s.phase !== 'hub' || !s.danaBriefed) return s;
    const actors = action.actors;
    if (actors.length !== s.slotsTotal) return s;
    if (new Set(actors).size !== actors.length) return s;
    const completed = getCompletedBooked(s);
    if (
      actors
        .slice(0, completed.length)
        .some((actor, index) => actor !== completed[index])
    ) {
      return s;
    }
    for (const actor of actors.slice(completed.length)) {
      if (!getBeatForActor(s, actor)) return s;
    }
    s.booked = [...actors];
    addLog(
      s,
      `Calendar booked: ${actors
        .map((actor) => ACTORS[actor].name)
        .join(', then ')}.`,
      'story',
    );
    return s;
  },
  talk: (s, action) => {
    if (s.phase !== 'hub') return s;
    if (!s.danaBriefed) {
      if (action.actor !== 'dana') return s;
      s.phase = 'brief';
      addLog(s, 'Dana is ready with the brief.', 'story');
      return s;
    }
    if (s.slotsLeft <= 0) return s;
    const actor = action.actor;
    if (actor === 'dana') return s;
    if (getNextBooked(s) !== actor) return s;
    const beat = getBeatForActor(s, actor);
    if (!beat) return s;
    s.talked[actor] = (s.talked[actor] ?? 0) + 1;
    s.slotsLeft -= 1;
    const beatText = typeof beat.text === 'function' ? beat.text(s) : beat.text;
    const pending: Pending = {
      id: beat.id,
      actor,
      speaker: ACTORS[actor].name,
      role: ACTORS[actor].role,
      text: beatText.replace(/\{name\}/g, s.playerName || 'you'),
      options: beat.options.map((o, index) => {
        const response = BEAT_RESPONSES[beat.id]?.[index];
        return {
          ...o,
          label: typeof o.label === 'function' ? o.label(s) : o.label,
          response: typeof response === 'function' ? response(s) : response,
        };
      }),
    };
    s.pending = pending;
    s.phase = 'dialogue';
    addLog(s, `You talk to ${ACTORS[actor].name}.`, 'info');
    return s;
  },
  option: (s, action) => {
    if (s.phase !== 'dialogue' || !s.pending) return s;
    const option = s.pending.options[action.index];
    if (!option) return s;
    const speaker = s.pending.speaker;
    const role = s.pending.role;
    const actor = s.pending.actor;
    const beatId = s.pending.id;
    const wasIgnored = !!s.flags.legal_ignored;
    const effects = [...option.effects];
    // On demo day, the only Ruth action left without a synthetic set is to
    // pull the guest story. Keep that state tied to the actual action.
    if (
      actor === 'ruth' &&
      s.day >= DEMO_DAY &&
      !s.flags.demo_data_safe &&
      !s.flags.legal_ignored &&
      option.signOff
    ) {
      effects.push({ t: 'flag', key: 'no_guest_story' });
    }
    const { newFact } = applyEffects(s, effects);
    // Sign-off is explicit and can happen any time before the demo. Building
    // the set alone is the middle safe tier, never the signed-off tier.
    if (option.signOff && s.flags.demo_data_safe && !s.flags.legal_ignored) {
      s.flags.legal_review = true;
      addLog(
        s,
        'Ruth reviewed and signed off the synthetic demo dataset.',
        'good',
      );
    }
    const warning =
      (!wasIgnored && !!s.flags.legal_ignored) ||
      newFact?.id === 'legal_warning';
    const debrief = buildDebrief(
      s,
      actor,
      speaker,
      option.label,
      newFact,
      warning,
    );
    s.pending = null;
    // Responses can depend on state the chosen option just changed, such as
    // Ruth signing off the dataset. Resolve them after effects have applied.
    const responseDef = BEAT_RESPONSES[beatId]?.[action.index];
    const responseText =
      typeof responseDef === 'function' ? responseDef(s) : responseDef;
    const response = responseText ?? option.response;
    if (response) {
      s.response = {
        actor,
        speaker,
        role,
        text: response.replace(/\{name\}/g, s.playerName || 'you'),
        debrief,
      };
      s.phase = 'response';
    } else {
      s.debrief = debrief;
      s.phase = 'debrief';
    }
    return s;
  },
  finishResponse: (s) => {
    if (s.phase !== 'response' || !s.response) return s;
    s.debrief = s.response.debrief;
    s.response = null;
    s.phase = 'debrief';
    return s;
  },
  leave: (s) => {
    if (s.phase !== 'dialogue') return s;
    s.pending = null;
    s.phase = 'hub';
    addLog(s, 'You leave the conversation. The slot is spent.', 'info');
    return s;
  },
  continueAfterDebrief: (s) => {
    if (s.phase !== 'debrief') return s;
    s.debrief = null;
    if (s.slotsLeft > 0) {
      s.phase = 'hub';
    } else if (s.day === DEMO_DAY) {
      s.phase = 'arrival';
    } else {
      // Keep the player in the office with the board highlighted. They can
      // walk there (or use the plan strip) when they are ready.
      s.phase = 'hub';
    }
    return s;
  },
  goToWork: (s) => {
    if (s.phase !== 'hub' || !s.danaBriefed) return s;
    if (s.slotsLeft > 0 && s.booked.length === 0) return s;
    if (s.slotsLeft > 0) {
      addLog(s, 'You leave the remaining conversations on the table.', 'info');
      s.slotsLeft = 0;
    }
    s.phase = s.day === DEMO_DAY ? 'arrival' : 'work';
    return s;
  },
  leaveWork: (s) => {
    if (s.phase !== 'work') return s;
    s.phase = 'hub';
    return s;
  },
  chooseFocus: (s, action) => {
    if (s.phase !== 'work') return s;
    const ids = [...new Set(action.ids)];
    if (ids.length === 0) return s;
    const selected = [];
    for (const id of ids) {
      const option = WORK_OPTIONS.find((o) => o.id === id);
      if (!option || !option.available(s)) return s;
      selected.push(option);
    }
    const multiDay = selected.some((o) => plannedDays(o, s) > 1);
    const totalDays = selected.reduce((sum, o) => sum + plannedDays(o, s), 0);
    if (multiDay ? selected.length !== 1 : totalDays > 1) return s;

    const titles: string[] = [];
    const results: string[] = [];
    for (const option of selected) {
      const result = option.resolve(s);
      applyEffects(s, result.effects);
      if (result.progress) {
        const next =
          (s.workProgress[result.progress.id] ?? 0) + result.progress.amount;
        s.workProgress[result.progress.id] = next;
      }
      s.workDone.push(option.id);
      titles.push(result.title);
      results.push(result.result);
    }
    s.lastWorkIds = selected.map((option) => option.id);
    s.dayWorkTitle = titles.join(' + ');
    s.dayWorkResult = results.join(' ');
    s.recap = buildRecap(s);
    s.phase = 'recap';
    addLog(s, `Team focus committed: ${s.dayWorkTitle}.`, 'story');
    return s;
  },
  nextDay: (s) => {
    if (s.phase !== 'recap') return s;
    if (s.day >= DEMO_DAY) return s;
    beginDay(s, s.day + 1);
    addLog(
      s,
      `${getDayName(s.day)}. ${s.slotsTotal} conversation${s.slotsTotal === 1 ? '' : 's'}.`,
      'story',
    );
    return s;
  },
  startDemo: (s) => {
    if (s.phase !== 'hub' || s.day !== DEMO_DAY || !s.danaBriefed) return s;
    s.slotsLeft = 0;
    s.phase = 'arrival';
    addLog(s, 'The room fills. Cedar & Salt is here.', 'story');
    return s;
  },
  enterDemo: (s) => {
    if (s.phase !== 'arrival') return s;
    s.phase = 'demo';
    addLog(s, 'The demo begins.', 'story');
    return s;
  },
  chooseFraming: (s, action) => {
    if (s.phase !== 'demo') return s;
    s.framing = action.id;
    s.outcome = computeOutcome(s, action.id);
    s.ended = true;
    s.phase = 'ended';
    addLog(s, 'The demo is over. The week is not.', 'story');
    return s;
  },
  // A replay keeps the name and look chosen for the previous run, so the
  // player lands on the company brief instead of picking a character again.
  restart: (s, action) =>
    createGame(
      action.seed,
      s.playerName ? { name: s.playerName, avatar: s.playerAvatar } : undefined,
    ),
};

export function performAction(state: GameState, action: Action): GameState {
  const s: GameState = structuredClone(state);
  if (s.ended && action.type !== 'restart') return s;
  const handler = actionHandlers[action.type] as
    ((s: GameState, action: Action) => GameState) | undefined;
  return handler ? handler(s, action) : s;
}

export function getKnownForActor(s: GameState, actor: ActorId): string | null {
  const fact = ACTORS[actor].openFact;
  if (!fact) return null;
  return s.facts[fact] ? (FACT_INFO[fact]?.title ?? null) : null;
}

export function getOpenQuestionForActor(s: GameState, actor: ActorId): string {
  const workQuestions = getOpenWorkQuestionsForActor(s, actor);
  if (workQuestions.length > 0) return workQuestions[0];
  const fact = ACTORS[actor].openFact;
  if (!fact || s.facts[fact]) return '';
  return ACTORS[actor].openQuestion;
}

export function getCurrentWork(state: GameState): string {
  if (state.dayWorkTitle) return state.dayWorkTitle;
  if (state.flags.waitlist_fixed) return 'The waitlist and quote fix';
  if (state.flags.predictor_built) return 'The AI predictor demo';
  if (state.flags.demo_data_safe) return 'The synthetic demo data';
  return 'No work committed yet';
}
