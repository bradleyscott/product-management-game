import {
  ACTORS,
  CARD_DEFS,
  FACT_INFO,
  getBeatById,
  getBeatForActor,
  type BeatDef,
} from './content';
import { clamp, rand } from './rng';
import { computeOutcome } from './score';
import type {
  Action,
  ActorId,
  Card,
  Column,
  Effect,
  GameState,
  LogEntry,
  Pending,
  ResolvedOption,
  Tone,
  World,
} from './types';

export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday'];
export const BLOCK_TIMES = ['9:00', '10:30', '12:00', '14:00', '16:30'];
export const TALKABLE: ActorId[] = [
  'nadia',
  'priya',
  'tom',
  'iris',
  'marcus',
  'ruth',
];

export function addLog(s: GameState, text: string, tone: Tone = 'info'): void {
  const entry: LogEntry = {
    id: s.nextLogId++,
    text,
    tone,
    day: s.day,
    block: s.block,
  };
  s.log.push(entry);
  if (s.log.length > 80) s.log.splice(0, s.log.length - 80);
}

function wipCount(s: GameState): number {
  return s.cards.filter(
    (c) => c.column === 'now' && c.progress < c.cost,
  ).length;
}

function worldCard(s: GameState, id: string, column?: Column): Card | null {
  const def = CARD_DEFS[id];
  if (!def) return null;
  let cost = def.cost;
  let value = def.value;
  if (id === 'ai-demo') cost = s.world.aiDemoCost;
  if (id === 'trust-fix') cost = s.world.trustFixCost;
  if (id === 'onboarding-slice') cost = s.world.sliceCost;
  if (id === 'onboarding-vision') {
    cost = s.world.visionCost;
    value = s.world.visionWorthIt ? 55 : 38;
  }
  return {
    ...def,
    cost,
    value,
    column: column ?? def.column,
    progress: 0,
  };
}

function addCard(s: GameState, id: string, column?: Column): void {
  if (s.cards.some((c) => c.id === id)) return;
  const card = worldCard(s, id, column);
  if (!card) return;
  s.cards.push(card);
  const nowCount = wipCount(s);
  if (card.column === 'now' && nowCount > 3) {
    s.meters.energy = clamp(s.meters.energy - 4);
    s.meters.team = clamp(s.meters.team - 3);
    addLog(
      s,
      'The board is over its WIP limit. Context switching is already costing you.',
      'bad',
    );
  }
  addLog(s, `New card: ${card.title}`, 'info');
}

function advanceCard(s: GameState, id: string, amount: number): void {
  const card = s.cards.find((c) => c.id === id);
  if (!card || card.progress >= card.cost) return;
  card.progress = Math.min(card.cost, card.progress + amount);
  if (card.progress >= card.cost) {
    addLog(s, `${card.title} is done.`, 'good');
    if (id === 'onboarding-spike') {
      s.facts.tom_value_density = true;
    }
    if (id === 'investigate-fp') {
      s.facts.fp_concentrated = true;
      addLog(s, 'Notebook: One noisy format', 'story');
    }
    if (id === 'meridian-tuning') {
      s.meters.customer = clamp(s.meters.customer + 4);
      s.flags.meridian_fixed = true;
      addLog(
        s,
        'Meridian is happy. The root cause is still there, waiting.',
        'good',
      );
    }
    if (id === 'incident') {
      s.meters.customer = clamp(s.meters.customer + 5);
      s.risk = clamp(s.risk - 5);
      addLog(
        s,
        'The incident is contained. The customer is still shaken.',
        'good',
      );
    }
    if (id === 'board-preread') {
      s.meters.exec = clamp(s.meters.exec + 4);
      addLog(s, 'Dana has the pre-read. She even says thanks.', 'good');
    }
  }
}

function moveCard(s: GameState, id: string, column: Column): void {
  const card = s.cards.find((c) => c.id === id);
  if (!card || card.column === column) return;
  if (column === 'now' && card.column !== 'now' && wipCount(s) >= 3) {
    s.meters.energy = clamp(s.meters.energy - 3);
    s.meters.team = clamp(s.meters.team - 2);
    addLog(
      s,
      'You pull another card into Now. The team feels the whiplash.',
      'bad',
    );
  }
  card.column = column;
  addLog(s, `${card.title} moved to ${column}.`, 'info');
}

function applyEffects(s: GameState, effects: Effect[]): void {
  for (const e of effects) {
    switch (e.t) {
      case 'meter': {
        if (!e.meter) break;
        s.meters[e.meter] = clamp(s.meters[e.meter] + (e.d ?? 0));
        break;
      }
      case 'risk':
        s.risk = clamp(s.risk + (e.d ?? 0));
        break;
      case 'debt':
        s.designDebt = clamp(s.designDebt + (e.d ?? 0));
        break;
      case 'fact': {
        if (!e.id || s.facts[e.id]) break;
        s.facts[e.id] = true;
        const info = FACT_INFO[e.id];
        if (info) {
          addLog(s, `Notebook: ${info.title}`, 'story');
        }
        break;
      }
      case 'card':
        if (e.id) addCard(s, e.id, e.column);
        break;
      case 'advance':
        if (e.id) advanceCard(s, e.id, e.d ?? 1);
        break;
      case 'move':
        if (e.id && e.column) moveCard(s, e.id, e.column);
        break;
      case 'flag':
        if (e.key) s.flags[e.key] = e.value ?? true;
        break;
      case 'log':
        if (e.text) addLog(s, e.text, e.tone ?? 'info');
        break;
      case 'removeCard':
        if (e.id) {
          s.cards = s.cards.filter((c) => c.id !== e.id);
          addLog(s, 'A card comes off the board.', 'info');
        }
        break;
      case 'revealRisk':
        s.riskRevealed = true;
        break;
    }
  }
}

function buildPending(
  s: GameState,
  beat: BeatDef,
  costsBlock: boolean,
  cancellable: boolean,
): Pending {
  const info = ACTORS[beat.actor];
  const raw =
    typeof beat.options === 'function' ? beat.options(s) : beat.options;
  const options: ResolvedOption[] = raw
    .filter((o) => !o.requires || o.requires(s))
    .map((o) => ({
      label: o.label,
      hint: o.hint,
      effects: o.effects,
      next: o.next,
      startConversation: o.startConversation,
      end: o.end,
    }));
  return {
    id: beat.id,
    actor: beat.actor,
    speaker: info.name,
    role: info.role,
    text: typeof beat.text === 'function' ? beat.text(s) : beat.text,
    options:
      options.length > 0
        ? options
        : [{ label: 'Back to work', effects: [] }],
    costsBlock,
    cancellable,
    slack: beat.actor === 'dana',
  };
}

export function createGame(seed = Date.now() >>> 0): GameState {
  const holder = { rng: seed >>> 0 };
  const world: World = {
    breadthCount: 3 + Math.floor(rand(holder) * 3),
    trustFixCost: rand(holder) < 0.55 ? 2 : 3,
    aiDemoCost: rand(holder) < 0.65 ? 2 : 3,
    sliceCost: rand(holder) < 0.55 ? 2 : 3,
    visionCost: rand(holder) < 0.45 ? 4 : 5,
    visionWorthIt: rand(holder) < 0.35,
    consentArrives: rand(holder) < 0.6,
    incidentThreshold: 38 + Math.floor(rand(holder) * 12),
  };

  const s: GameState = {
    seed,
    rng: holder.rng,
    world,
    day: 1,
    block: 0,
    meters: { team: 55, customer: 50, exec: 48, energy: 70 },
    risk: 15,
    designDebt: 0,
    riskRevealed: false,
    cards: [],
    facts: {},
    flags: {},
    usedBeats: {},
    pending: null,
    log: [],
    nextLogId: 1,
    talkCount: {},
    coffeeUsedDay: 0,
    ended: false,
  };

  const starter = worldCard(s, 'ai-demo');
  if (starter) s.cards.push(starter);
  addLog(s, 'Monday. 9:00am. The week begins.', 'story');

  const intro = getBeatById('intro');
  if (intro) s.pending = buildPending(s, intro, false, false);
  return s;
}

export function hasNewBeat(s: GameState, actor: ActorId): boolean {
  return !!getBeatForActor(s, actor);
}

function genericBeat(s: GameState, actor: ActorId): Pending {
  const info = ACTORS[actor];
  return {
    id: `nothing-${actor}-${s.day}-${s.block}`,
    actor,
    speaker: info.name,
    role: info.role,
    text:
      s.talkCount[actor] > 1
        ? 'Nothing new. They are heads-down, and they know you have a demo to ship.'
        : 'Nothing new right now. They are heads-down.',
    options: [{ label: 'Leave them to it', effects: [] }],
    costsBlock: false,
    cancellable: false,
  };
}

function greeting(s: GameState, actor: ActorId, beat: BeatDef): Pending {
  const info = ACTORS[actor];
  return {
    id: `greet-${actor}`,
    actor,
    speaker: info.name,
    role: info.role,
    text: info.greeting,
    options: [
      {
        label: 'Hear them out',
        hint: '1 time block',
        effects: [],
        next: beat.id,
        startConversation: true,
      },
      {
        label: 'Not now',
        hint: 'No cost',
        effects: [],
      },
    ],
    costsBlock: false,
    cancellable: false,
    foot: 'Saying hello is free. Hearing them out costs one block.',
  };
}

function resolveOption(s: GameState, index: number): GameState {
  const pending = s.pending;
  if (!pending) return s;
  const option = pending.options[index];
  if (!option) return s;

  s.usedBeats[pending.id] = true;
  applyEffects(s, option.effects);

  if (option.end) {
    finishGame(s);
    return s;
  }

  if (option.next) {
    const next = getBeatById(option.next);
    if (next) {
      const costsBlock = option.startConversation
        ? true
        : pending.costsBlock;
      const cancellable = option.startConversation ? true : false;
      s.pending = buildPending(s, next, costsBlock, cancellable);
      return s;
    }
  }

  s.pending = null;
  if (pending.costsBlock) {
    s.meters.energy = clamp(s.meters.energy - 4);
    advanceTime(s);
  }
  return s;
}

function duePenalties(s: GameState): void {
  for (const card of s.cards) {
    if (card.progress >= card.cost) continue;
    if (card.penalized) continue;
    if (card.dueDay > s.day) continue;

    let handled = true;
    switch (card.id) {
      case 'board-preread':
        s.meters.exec = clamp(s.meters.exec - 8);
        s.flags.board_missed = true;
        addLog(s, 'Dana had to write the pre-read herself. She noticed.', 'bad');
        break;
      case 'meridian-tuning':
        s.meters.customer = clamp(s.meters.customer - 8);
        s.risk = clamp(s.risk + 5);
        addLog(s, 'The bespoke Meridian fix never landed. Nadia covered for you.', 'bad');
        break;
      case 'sso-promise':
        s.meters.exec = clamp(s.meters.exec - 6);
        s.meters.customer = clamp(s.meters.customer - 6);
        addLog(s, 'The SSO promise comes due. Marcus is not returning your messages.', 'bad');
        break;
      case 'privacy-anonymize':
      case 'synthetic-data':
        s.flags.privacy_missed = true;
        s.risk = clamp(s.risk + 8);
        addLog(s, 'The demo data was never made safe. Legal is keeping a note.', 'bad');
        break;
      case 'incident':
        s.meters.customer = clamp(s.meters.customer - 10);
        s.risk = clamp(s.risk + 10);
        addLog(s, 'The false-positive complaint escalated. A customer is furious.', 'bad');
        break;
      default:
        if (card.tag === 'promise') {
          s.meters.exec = clamp(s.meters.exec - 5);
          s.meters.customer = clamp(s.meters.customer - 5);
          addLog(s, `You did not deliver: ${card.title}.`, 'bad');
        } else {
          handled = false;
        }
        break;
    }
    if (handled) card.penalized = true;
  }
}

function endDay(s: GameState): void {
  addLog(s, `End of ${DAY_NAMES[s.day - 1]}.`, 'story');
  duePenalties(s);

  if (s.meters.energy < 25) {
    s.meters.team = clamp(s.meters.team - 4);
    s.risk = clamp(s.risk + 3);
    addLog(
      s,
      'The team can feel that you are running on empty. Nobody says it.',
      'bad',
    );
  }

  if (s.day === 2) {
    const privacyAddressed =
      s.flags.privacy_handled ||
      s.flags.privacy_ignored ||
      s.flags.consent_requested ||
      s.flags.synthetic ||
      s.flags.privacy_fixed ||
      s.flags.privacy_missed;
    if (!privacyAddressed) {
      s.risk = clamp(s.risk + 12);
      addLog(
        s,
        'Ruth never got an answer about the demo data. Legal signs off on nothing.',
        'bad',
      );
    }
  }

  s.day += 1;
  s.block = 0;
  s.meters.energy = clamp(s.meters.energy + 14);
  s.coffeeUsedDay = 0;
  if (s.day >= 2) s.riskRevealed = true;

  if (s.day === 3) {
    const incident =
      s.risk > s.world.incidentThreshold ||
      (s.flags.privacy_ignored && !s.flags.privacy_fixed) ||
      (s.flags.nadia_dismissed && !s.flags.nadia_loop);
    if (incident) {
      addCard(s, 'incident');
      s.risk = clamp(s.risk + 5);
    }
    const beat = getBeatById('dana-d3');
    if (beat) s.pending = buildPending(s, beat, false, false);
  } else {
    const beat = getBeatById('dana-d2');
    if (beat) s.pending = buildPending(s, beat, false, false);
  }
  addLog(s, `${DAY_NAMES[s.day - 1]}. 9:00am.`, 'story');
}

function advanceTime(s: GameState): void {
  s.block += 1;
  if (s.day === 3 && s.block >= 4) {
    startDemo(s);
    return;
  }
  if (s.block >= 5) {
    endDay(s);
  }
}

function startDemo(s: GameState): void {
  duePenalties(s);

  const privacySafe =
    s.cards.some(
      (c) => c.id === 'privacy-anonymize' && c.progress >= c.cost,
    ) ||
    s.cards.some((c) => c.id === 'synthetic-data' && c.progress >= c.cost) ||
    !!s.flags.consent_granted ||
    !!s.flags.no_data;
  if (!privacySafe) {
    s.risk = Math.max(s.risk, 45);
    addLog(
      s,
      'Ruth is standing at the back of the room. Nobody introduced her.',
      'bad',
    );
    addLog(
      s,
      'The demo is running on customer data that Legal never approved.',
      'bad',
    );
  }

  const done = s.cards.filter(
    (c) => c.tag === 'demo' && c.progress >= c.cost,
  );
  const titles = done.map((c) => c.title);
  const text =
    `4:30pm. The meeting room is full. Dana nods. Nadia grips her coffee. ` +
    `Meridian's VP opens a notebook. On the wall: ` +
    (titles.length > 0 ? titles.join(' · ') : 'mostly ambition') +
    '. Your turn.';

  const options: ResolvedOption[] = [];

  if (s.cards.some((c) => c.id === 'trust-fix' && c.progress >= c.cost)) {
    options.push({
      label: 'Lead with the trust fix: show the false positives, then the fix.',
      hint: 'Earn the room with honesty.',
      effects: [
        { t: 'meter', meter: 'customer', d: 8 },
        { t: 'meter', meter: 'exec', d: 6 },
        { t: 'risk', d: -5 },
        { t: 'flag', key: 'demo_honest' },
        { t: 'log', text: 'You show the broken score, then the fixed one. The room goes quiet in the good way.', tone: 'good' },
      ],
      end: true,
    });
  }

  if (s.cards.some((c) => c.id === 'onboarding-slice' && c.progress >= c.cost)) {
    options.push({
      label: 'Tell the onboarding story with the slice.',
      hint: 'Make it about a store manager, not a model.',
      effects: [
        { t: 'meter', meter: 'customer', d: 7 },
        { t: 'meter', meter: 'exec', d: 4 },
        { t: 'flag', key: 'demo_human' },
        { t: 'log', text: 'Tom clicks through the sample-data moment. Meridian\'s VP leans forward.', tone: 'good' },
      ],
      end: true,
    });
  }

  const hasTrustFix = s.cards.some(
    (c) => c.id === 'trust-fix' && c.progress >= c.cost,
  );
  const hasSlice = s.cards.some(
    (c) => c.id === 'onboarding-slice' && c.progress >= c.cost,
  );
  if (hasTrustFix && hasSlice) {
    options.push({
      label: 'Show the fix and the onboarding story together.',
      hint: 'The whole argument, not one slide.',
      effects: [
        { t: 'meter', meter: 'customer', d: 10 },
        { t: 'meter', meter: 'exec', d: 8 },
        { t: 'risk', d: -3 },
        { t: 'flag', key: 'demo_synth' },
        { t: 'log', text: 'You show the broken score, the fix, and the store manager who started trusting the alert again. The room exhales.', tone: 'good' },
      ],
      end: true,
    });
  }

  if (
    s.cards.some(
      (c) => c.id === 'onboarding-vision' && c.progress >= c.cost,
    )
  ) {
    const worth = s.world.visionWorthIt;
    options.push({
      label: 'Show the finished onboarding vision.',
      hint: worth
        ? 'The big bet paid off. Let them see it.'
        : 'Three weeks of craft. Was it the right three weeks?',
      effects: [
        { t: 'meter', meter: 'customer', d: worth ? 10 : 2 },
        { t: 'meter', meter: 'exec', d: worth ? 8 : -4 },
        { t: 'flag', key: 'demo_vision' },
        {
          t: 'log',
          text: worth
            ? 'The guided first week lands exactly as Tom promised. The room leans in.'
            : 'It is beautiful. The room admires it. Nobody asks when they can have it.',
          tone: worth ? 'good' : 'info',
        },
      ],
      end: true,
    });
  }

  if (s.cards.some((c) => c.id === 'onboarding-min' && c.progress >= c.cost)) {
    options.push({
      label: 'Show the small onboarding fix.',
      hint: 'It is not a story. It is a button.',
      effects: [
        { t: 'meter', meter: 'customer', d: 2 },
        { t: 'meter', meter: 'exec', d: -1 },
        { t: 'flag', key: 'demo_small' },
        { t: 'log', text: 'You show the button. It is fixed. Nobody claps.', tone: 'info' },
      ],
      end: true,
    });
  }

  const risky =
    s.risk > 50 ||
    (s.flags.privacy_ignored && !s.flags.privacy_fixed);
  options.push({
    label: 'Lead with the flashy AI on the old model.',
    hint: risky ? 'The room can smell the risk.' : 'Impressive. Fragile.',
    effects:
      risky
        ? [
            { t: 'meter', meter: 'customer', d: -15 },
            { t: 'meter', meter: 'exec', d: -10 },
            { t: 'risk', d: 15 },
            { t: 'flag', key: 'demo_flashy' },
            { t: 'log', text: 'A false flag appears on the big screen. It is a store manager\'s own name.', tone: 'bad' },
          ]
        : [
            { t: 'meter', meter: 'exec', d: 8 },
            { t: 'meter', meter: 'customer', d: 2 },
            { t: 'risk', d: 8 },
            { t: 'flag', key: 'demo_flashy' },
            { t: 'log', text: 'The AI demo lands. It is impressive. You know what it is hiding.', tone: 'info' },
          ],
    end: true,
  });

  options.push({
    label: 'Be honest: it is not ready. Show them the plan.',
    hint: 'Trust is a long game.',
    effects: [
      { t: 'meter', meter: 'customer', d: s.meters.customer > 55 ? 4 : -6 },
      { t: 'meter', meter: 'exec', d: s.meters.exec > 55 ? 2 : -6 },
      { t: 'risk', d: -8 },
      { t: 'flag', key: 'demo_plan' },
      { t: 'log', text: 'You put up the plan. It is not the demo they wanted, but it is true.', tone: 'story' },
    ],
    end: true,
  });

  options.push({
    label: 'Wing it.',
    hint: 'What could go wrong.',
    effects: [{ t: 'flag', key: 'demo_wing' }],
    end: true,
  });

  s.pending = {
    id: 'demo',
    actor: 'you',
    speaker: 'The room',
    role: 'Wednesday, 4:30pm',
    text,
    options,
    costsBlock: false,
    cancellable: false,
  };
  s.flags.demo_started = true;
  addLog(s, '4:30pm. The demo begins.', 'story');
}

function finishGame(s: GameState): void {
  if (s.flags.demo_wing && !s.flags.demo_wing_resolved) {
    const roll = rand(s);
    if (roll < 0.4) {
      s.meters.customer = clamp(s.meters.customer + 4);
      s.meters.exec = clamp(s.meters.exec + 6);
      s.flags.demo_winged_good = true;
      addLog(s, 'You wing it. The story holds. Nobody can quite explain why.', 'good');
    } else if (roll < 0.7) {
      s.meters.exec = clamp(s.meters.exec + 2);
      s.meters.customer = clamp(s.meters.customer - 3);
      s.risk = clamp(s.risk + 8);
      s.flags.demo_winged_mixed = true;
      addLog(s, 'You wing it. It is fine. Fine is doing a lot of work.', 'info');
    } else {
      s.meters.customer = clamp(s.meters.customer - 10);
      s.meters.exec = clamp(s.meters.exec - 8);
      s.risk = clamp(s.risk + 12);
      s.flags.demo_winged_bad = true;
      addLog(s, 'You wing it. The demo does not wing back.', 'bad');
    }
    s.flags.demo_wing_resolved = true;
  }
  s.outcome = computeOutcome(s);
  s.ended = true;
  s.pending = null;
}

export function performAction(state: GameState, action: Action): GameState {
  const s: GameState = structuredClone(state);
  if (s.ended) return s;

  if (action.type === 'cancel') {
    if (s.pending?.cancellable) {
      const costsBlock = s.pending.costsBlock;
      s.pending = null;
      // Greetings are free. Once someone has started telling you the actual
      // problem, the time block is committed even if you walk away.
      if (costsBlock) {
        s.meters.energy = clamp(s.meters.energy - 4);
        advanceTime(s);
      }
    }
    return s;
  }

  if (action.type === 'option') {
    return resolveOption(s, action.index);
  }

  if (s.pending) return s;

  switch (action.type) {
    case 'talk': {
      const actor = action.actor;
      if (!TALKABLE.includes(actor)) return s;
      const beat = getBeatForActor(s, actor);
      s.talkCount[actor] = (s.talkCount[actor] ?? 0) + 1;
      if (!beat) {
        s.pending = genericBeat(s, actor);
        return s;
      }
      s.pending = greeting(s, actor, beat);
      return s;
    }
    case 'work': {
      const card = s.cards.find((c) => c.id === action.cardId);
      if (!card || card.column !== 'now' || card.progress >= card.cost) {
        return s;
      }
      addLog(s, `You spend a block on ${card.title}.`, 'info');
      advanceCard(s, card.id, 1);
      s.meters.energy = clamp(s.meters.energy - 7);
      advanceTime(s);
      return s;
    }
    case 'moveCard':
      moveCard(s, action.cardId, action.column);
      return s;
    case 'coffee': {
      if (s.coffeeUsedDay === s.day) return s;
      s.coffeeUsedDay = s.day;
      s.meters.energy = clamp(s.meters.energy + 20);
      addLog(s, 'You make a coffee. The machine hisses like it has opinions.', 'good');
      advanceTime(s);
      return s;
    }
    default:
      return s;
  }
}

export function getTimeLabel(s: GameState): string {
  const day = DAY_NAMES[Math.min(s.day - 1, DAY_NAMES.length - 1)];
  const time =
    s.day === 3 && s.block >= 4
      ? '16:30'
      : BLOCK_TIMES[Math.min(s.block, BLOCK_TIMES.length - 1)];
  return `${day} · ${time}`;
}

export type HintTarget = 'talk' | 'board' | 'coffee' | 'none';

export interface NextHint {
  actor: ActorId | null;
  target: HintTarget;
  title: string;
  body: string;
  cardId?: string;
}

function openCard(s: GameState, id: string): boolean {
  const card = s.cards.find((c) => c.id === id);
  return !!card && card.progress < card.cost;
}

function doneCard(s: GameState, id: string): boolean {
  const card = s.cards.find((c) => c.id === id);
  return !!card && card.progress >= card.cost;
}

function privacyIsSafe(s: GameState): boolean {
  return (
    doneCard(s, 'privacy-anonymize') ||
    doneCard(s, 'synthetic-data') ||
    !!s.flags.consent_granted ||
    !!s.flags.no_data
  );
}

export function getNextHint(s: GameState): NextHint {
  if (s.ended) {
    return {
      actor: null,
      target: 'none',
      title: 'The week is over.',
      body: 'Read the retro, then run it back with a different choice.',
    };
  }
  if (s.pending?.id === 'demo') {
    return {
      actor: null,
      target: 'none',
      title: 'The room is waiting.',
      body: 'Pick the story you can stand behind.',
    };
  }

  const has = (actor: ActorId) => !!getBeatForActor(s, actor);
  const privacySafe = privacyIsSafe(s);

  if (s.day >= 2 && !privacySafe) {
    const privacyCard = openCard(s, 'privacy-anonymize')
      ? 'privacy-anonymize'
      : openCard(s, 'synthetic-data')
        ? 'synthetic-data'
        : undefined;
    if (privacyCard) {
      return {
        actor: null,
        target: 'board',
        title: 'Finish the privacy card',
        body: 'Choosing the safe option is not the same as doing it. Open the board and spend a block.',
        cardId: privacyCard,
      };
    }
    if (has('ruth')) {
      return {
        actor: 'ruth',
        target: 'talk',
        title: 'Talk to Ruth about the demo data',
        body: 'You cannot show live customer data without consent or anonymisation. A privacy choice is not a completed card.',
      };
    }
  }

  if (s.day === 2 && openCard(s, 'board-preread')) {
    return {
      actor: null,
      target: 'board',
      title: 'Work the board pre-read',
      body: 'Dana needs it by 5pm. Open the board, move it to Now, and spend a block.',
      cardId: 'board-preread',
    };
  }

  if (openCard(s, 'incident')) {
    return {
      actor: null,
      target: 'board',
      title: 'Contain the false-positive incident',
      body: 'Customer Success is fielding calls. Work the incident card before the demo.',
      cardId: 'incident',
    };
  }

  if (openCard(s, 'trust-fix')) {
    return {
      actor: null,
      target: 'board',
      title: 'Work the confidence-score fix',
      body: 'Priya is blocked. The honest demo needs this card finished.',
      cardId: 'trust-fix',
    };
  }

  if (
    openCard(s, 'onboarding-slice') &&
    (s.flags.onboarding_is_key || s.facts.onboarding_churn_driver)
  ) {
    return {
      actor: null,
      target: 'board',
      title: 'Finish the onboarding slice',
      body: 'The room wants the human story. One more block makes it land.',
      cardId: 'onboarding-slice',
    };
  }

  if (s.day >= 2 && openCard(s, 'ai-demo')) {
    return {
      actor: null,
      target: 'board',
      title: 'Work the AI triage demo',
      body: 'This is the core of Wednesday. Open the board and spend a block.',
      cardId: 'ai-demo',
    };
  }

  if (s.day === 3) {
    const lateDemo = s.cards
      .filter((c) => c.tag === 'demo' && c.progress < c.cost)
      .sort((a, b) => b.value - a.value)[0];
    if (lateDemo) {
      return {
        actor: null,
        target: 'board',
        title: `Work on ${lateDemo.title}`,
        body: 'The demo is close. Spend the block on the thing you will actually show.',
        cardId: lateDemo.id,
      };
    }
  }

  if (s.day === 1) {
    if (has('nadia') && !s.usedBeats['nadia-d1']) {
      return {
        actor: 'nadia',
        target: 'talk',
        title: 'Talk to Nadia',
        body: 'She is waiting by the kitchen with a customer problem. Find out how big it really is.',
      };
    }
    if (has('priya') && !s.facts.confidence_scores_broken) {
      return {
        actor: 'priya',
        target: 'talk',
        title: 'Talk to Priya',
        body: 'The demo is hiding something. Ask what is on her screen.',
      };
    }
    if (has('tom') && !s.flags.tom_negotiated && !s.flags.tom_vision_approved && !s.flags.tom_overridden && !s.flags.tom_deferred) {
      return {
        actor: 'tom',
        target: 'talk',
        title: 'Talk to Tom about scope',
        body: 'The onboarding vision is three weeks. Find the version that earns its cost.',
      };
    }
    if (
      has('ruth') &&
      !s.flags.privacy_handled &&
      !s.flags.privacy_ignored &&
      !s.flags.consent_requested &&
      !s.flags.synthetic
    ) {
      return {
        actor: 'ruth',
        target: 'talk',
        title: 'Answer Ruth about the demo data',
        body: 'The demo uses live customer reports. Decide what to do before Wednesday.',
      };
    }
    if (has('iris') && !s.facts.onboarding_churn_driver) {
      return {
        actor: 'iris',
        target: 'talk',
        title: 'Ask Iris what is driving churn',
        body: 'The usage data may tell a different story from the tickets.',
      };
    }
    if (has('marcus') && !s.flags.overpromised && !s.flags.said_no_sales && !s.flags.marcus_waiting) {
      return {
        actor: 'marcus',
        target: 'talk',
        title: 'Talk to Marcus before he promises SSO',
        body: 'Sales will sell whatever you let them. Find out what Meridian actually needs.',
      };
    }
  }

  if (s.day === 2 && has('nadia')) {
    return {
      actor: 'nadia',
      target: 'talk',
      title: 'Check in with Nadia',
      body: 'The renewal call is close. She needs a story she can tell.',
    };
  }

  if (wipCount(s) > 3) {
    return {
      actor: null,
      target: 'board',
      title: 'The board is over WIP',
      body: 'Move a card to Next or Later. Every extra card is a context switch.',
    };
  }

  for (const actor of TALKABLE) {
    if (has(actor)) {
      return {
        actor,
        target: 'talk',
        title: `Check in with ${ACTORS[actor].name}`,
        body: 'They have something to say. It may change what you ship.',
      };
    }
  }

  if (s.meters.energy < 25 && s.coffeeUsedDay !== s.day) {
    return {
      actor: null,
      target: 'coffee',
      title: 'Get a coffee',
      body: 'You are running on empty. One block now protects the demo.',
    };
  }

  const demo = s.cards
    .filter((c) => c.tag === 'demo' && c.progress < c.cost)
    .sort((a, b) => b.value - a.value)[0];
  if (demo) {
    return {
      actor: null,
      target: 'board',
      title: `Work on ${demo.title}`,
      body: 'Open the board and spend a block. The demo will not build itself.',
      cardId: demo.id,
    };
  }

  return {
    actor: null,
    target: 'none',
    title: 'The demo is close',
    body: 'You have done the work. Pick the story you can stand behind.',
  };
}

export function getObjective(s: GameState): string {
  return getNextHint(s).title;
}

export function getWip(s: GameState): number {
  return wipCount(s);
}

export { wipCount };
