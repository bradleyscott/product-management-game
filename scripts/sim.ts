import { writeFileSync } from 'node:fs';
import {
  createGame,
  getWorkOptions,
  hasNewBeat,
  performAction,
} from '../src/engine/game';
import { PERSON_ORDER } from '../src/engine/content';
import type { Action, ActorId, GameState } from '../src/engine/types';

type Policy = 'random' | 'pm' | 'careful' | 'visionary' | 'pleaser';
const POLICIES: Policy[] = ['random', 'pm', 'careful', 'visionary', 'pleaser'];

function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TALK_ORDER: Record<Policy, ActorId[]> = {
  random: PERSON_ORDER,
  pm: ['nadia', 'marcus', 'ruth', 'iris', 'priya'],
  careful: ['nadia', 'ruth', 'iris', 'marcus', 'priya'],
  visionary: ['marcus', 'priya', 'iris', 'nadia', 'ruth'],
  pleaser: ['marcus', 'nadia', 'priya', 'iris', 'ruth'],
};

const WORK_ORDER: Record<Policy, string[]> = {
  random: [],
  pm: ['waitlist-fix', 'demo-data', 'predictor-spike', 'portfolio-case'],
  careful: ['demo-data', 'waitlist-fix', 'portfolio-case', 'predictor-spike'],
  visionary: [
    'predictor-build',
    'predictor-build',
    'demo-data',
    'waitlist-fix',
  ],
  pleaser: ['predictor-build', 'waitlist-fix', 'demo-data', 'portfolio-case'],
};

function chooseOption(s: GameState, policy: Policy, rng: () => number): number {
  const options = s.pending?.options ?? [];
  if (!options.length) return 0;
  if (policy === 'random') return Math.floor(rng() * options.length);
  let best = 0;
  let bestScore = -Infinity;
  options.forEach((option, index) => {
    let score = 0;
    for (const e of option.effects) {
      if (e.t === 'fact') score += 5;
    }
    if (
      policy === 'pleaser' &&
      /yes|promise|date|everyone|live/i.test(option.label)
    )
      score += 3;
    if (
      policy === 'careful' &&
      /safe|synthetic|anonymise|no|not promising/i.test(option.label)
    )
      score += 3;
    if (
      policy === 'visionary' &&
      /ai|predictor|live|wow|build/i.test(option.label)
    )
      score += 3;
    if (
      policy === 'pm' &&
      /what|how|why|smallest|data|fix|roadmap/i.test(option.label)
    )
      score += 2;
    if (score > bestScore) {
      bestScore = score;
      best = index;
    }
  });
  return best;
}

function chooseTalk(
  s: GameState,
  policy: Policy,
  rng: () => number,
): Action | null {
  if (s.slotsLeft <= 0) return { type: 'goToWork' };
  const available = PERSON_ORDER.filter((a) => hasNewBeat(s, a));
  if (!available.length) return { type: 'goToWork' };
  if (policy === 'random') {
    return {
      type: 'talk',
      actor: available[Math.floor(rng() * available.length)],
    };
  }
  // A competent player meets the unheard people before spending slots on
  // follow-ups. On the final day, use the slot to deepen the most useful
  // relationship instead of meeting someone new.
  const fresh = available.filter((a) => (s.talked[a] ?? 0) === 0);
  const followUps = available.filter((a) => (s.talked[a] ?? 0) === 1);
  const pool =
    s.day === 3 && followUps.length > 0
      ? followUps
      : fresh.length > 0
        ? fresh
        : available;
  for (const actor of TALK_ORDER[policy]) {
    if (pool.includes(actor)) return { type: 'talk', actor };
  }
  return { type: 'talk', actor: pool[0] };
}

function chooseFocus(
  s: GameState,
  policy: Policy,
  rng: () => number,
): Action | null {
  const options = getWorkOptions(s).filter((o) => o.available && !o.done);
  if (!options.length) return null;
  const order =
    policy === 'random'
      ? [...options].sort(() => rng() - 0.5).map((o) => o.id)
      : WORK_ORDER[policy];
  for (const id of order) {
    const first = options.find((o) => o.id === id);
    if (!first) continue;
    if (first.days >= 1) return { type: 'chooseFocus', ids: [first.id] };
    const partner = options.find((o) => o.days === 0.5 && o.id !== first.id);
    if (partner) return { type: 'chooseFocus', ids: [first.id, partner.id] };
  }
  const multi = options.find((o) => o.days > 1);
  if (multi) return { type: 'chooseFocus', ids: [multi.id] };
  const full = options.find((o) => o.days === 1);
  if (full) return { type: 'chooseFocus', ids: [full.id] };
  const halves = options.filter((o) => o.days === 0.5);
  if (halves.length >= 2) {
    return { type: 'chooseFocus', ids: [halves[0].id, halves[1].id] };
  }
  if (halves.length === 1) {
    return { type: 'chooseFocus', ids: [halves[0].id] };
  }
  return null;
}

function chooseFraming(policy: Policy): Action {
  if (policy === 'careful') return { type: 'chooseFraming', id: 'host-first' };
  if (policy === 'visionary')
    return { type: 'chooseFraming', id: 'vision-first' };
  if (policy === 'pleaser')
    return { type: 'chooseFraming', id: 'vision-first' };
  return { type: 'chooseFraming', id: 'problem-first' };
}

function runOne(policy: Policy, seed: number) {
  const rng = mulberry32(seed ^ 0x9e3779b9);
  let s = createGame(seed);
  let actions = 0;
  const cap = 120;
  while (!s.ended && actions < cap) {
    let action: Action | null = null;
    if (s.phase === 'character')
      action = { type: 'chooseCharacter', name: 'Sim', avatar: 'alex' };
    else if (s.phase === 'company') action = { type: 'continueCompany' };
    else if (s.phase === 'brief') action = { type: 'start' };
    else if (s.phase === 'hub') {
      if (s.slotsLeft > 0) action = chooseTalk(s, policy, rng);
      else if (s.day === 3) action = { type: 'startDemo' };
      else action = { type: 'goToWork' };
    } else if (s.phase === 'dialogue') {
      action = { type: 'option', index: chooseOption(s, policy, rng) };
    } else if (s.phase === 'response') {
      action = { type: 'finishResponse' };
    } else if (s.phase === 'debrief') action = { type: 'continueAfterDebrief' };
    else if (s.phase === 'work') action = chooseFocus(s, policy, rng);
    else if (s.phase === 'recap') action = { type: 'nextDay' };
    else if (s.phase === 'arrival') action = { type: 'enterDemo' };
    else if (s.phase === 'demo') action = chooseFraming(policy);
    if (!action) break;
    s = performAction(s, action);
    actions += 1;
  }
  return {
    policy,
    seed,
    ended: s.ended,
    actions,
    grade: s.outcome?.grade ?? '-',
    archetype: s.outcome?.archetype ?? 'Unfinished',
    score: s.outcome?.score ?? 0,
    day: s.day,
    facts: Object.keys(s.facts).length,
    work: s.workDone,
    legal: !!s.flags.legal_review,
    predictor: !!s.flags.predictor_built,
    fixed: !!s.flags.waitlist_fixed,
  };
}

function pct(n: number, total: number): string {
  return `${((n / total) * 100).toFixed(1)}%`;
}
function avg(nums: number[]): number {
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
}

function main() {
  const args = process.argv.slice(2);
  const seedsArg = args.find((a) => a.startsWith('--seeds='));
  const seeds = seedsArg ? Number(seedsArg.split('=')[1]) : 300;
  const results = POLICIES.flatMap((policy) =>
    Array.from({ length: seeds }, (_, i) => runOne(policy, (i + 1) * 7919)),
  );
  const lines: string[] = [];
  lines.push('# Table Stakes — restaurant sprint balance report');
  lines.push('');
  lines.push(
    `Generated from **${seeds} seeds per policy** (${results.length} runs). Deterministic engine, no UI.`,
  );
  lines.push('');
  for (const policy of POLICIES) {
    const rs = results.filter((r) => r.policy === policy);
    const strong = rs.filter((r) => ['S', 'A'].includes(r.grade)).length;
    const endings = new Map<string, number>();
    for (const r of rs)
      endings.set(r.archetype, (endings.get(r.archetype) ?? 0) + 1);
    lines.push(`## ${policy}`);
    lines.push('');
    lines.push(
      `- Resolved: **${pct(rs.filter((r) => r.ended).length, rs.length)}** · ` +
        `S/A: **${pct(strong, rs.length)}** · avg score: **${avg(rs.map((r) => r.score)).toFixed(1)}**`,
    );
    lines.push(
      `- Avg facts: ${avg(rs.map((r) => r.facts)).toFixed(1)} · ` +
        `waitlist fix: ${pct(rs.filter((r) => r.fixed).length, rs.length)} · ` +
        `predictor: ${pct(rs.filter((r) => r.predictor).length, rs.length)} · ` +
        `legal review: ${pct(rs.filter((r) => r.legal).length, rs.length)}`,
    );
    lines.push(
      `- Endings: ${[...endings.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => `${k} ${pct(v, rs.length)}`)
        .join(' · ')}`,
    );
    lines.push('');
  }
  const report = lines.join('\n');
  console.log(report);
  writeFileSync('sim-report.md', report);
}

main();
