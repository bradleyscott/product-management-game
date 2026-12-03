import { writeFileSync } from 'node:fs';
import {
  createGame,
  getWip,
  hasNewBeat,
  performAction,
  TALKABLE,
} from '../src/engine/game';
import type { Action, GameState, Pending } from '../src/engine/types';

type Policy =
  | 'random'
  | 'pleaser'
  | 'greedy'
  | 'pm'
  | 'careful'
  | 'visionary';

const POLICIES: Policy[] = [
  'random',
  'pleaser',
  'greedy',
  'pm',
  'careful',
  'visionary',
];

// Local RNG so the report is reproducible even though the game itself is
// deterministic per seed.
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

function scoreOption(policy: Policy, opt: Pending['options'][number]): number {
  let score = 0;
  for (const e of opt.effects) {
    if (e.t === 'meter') {
      const weight =
        e.meter === 'team' ? 1.1 : e.meter === 'customer' ? 1 : e.meter === 'exec' ? 0.9 : 0.7;
      score += (e.d ?? 0) * weight;
    }
    if (e.t === 'risk') score -= (e.d ?? 0) * 0.7;
    if (e.t === 'debt') score -= (e.d ?? 0) * 0.5;
    if (e.t === 'fact') score += 2;
    if (e.t === 'card') score += 0.5;
    if (e.t === 'advance') score += 2;
    if (policy === 'pleaser') {
      if (/yes|tell them|three weeks|both|fix the scores|do it now/i.test(opt.label)) score += 6;
      if (/no|not|wait|next quarter|protect|hide/i.test(opt.label)) score -= 2;
      if (/card/i.test(opt.hint ?? '')) score += 1;
    }
    if (policy === 'pm') {
      if (
        /how many|smallest|root cause|what would you do|honest|anonymise|synthetic|pull the|what does|what is the smallest/i.test(
          opt.label,
        )
      ) {
        score += 3;
      }
      if (/wing|flashy|hide it|both\.|three weeks|tell them|yes\./i.test(opt.label)) score -= 3;
      if (e.t === 'fact') score += 1;
    }
    if (policy === 'greedy') {
      if (e.t === 'card') score += 3;
      if (e.t === 'advance') score += 3;
    }
    if (policy === 'careful') {
      if (
        /anonymise|synthetic|pull the dataset|consent|show the fix and the onboarding|honest/i.test(
          opt.label,
        )
      ) {
        score += 5;
      }
      if (/lead with the trust fix|show the fix and the onboarding/i.test(opt.label)) score += 6;
      if (/be honest: it is not ready/i.test(opt.label)) score -= 2;
      if (/ignore|proceed|hope|flashy|wing|both\./i.test(opt.label)) score -= 5;
      if (e.t === 'risk') score -= (e.d ?? 0) * 0.6;
    }
    if (policy === 'visionary') {
      if (
        /three weeks|approve the vision|push the demo|full vision|do it right/i.test(
          opt.label,
        )
      ) {
        score += 7;
      }
      if (/smallest|slice|just fix|button/i.test(opt.label)) score -= 3;
    }
  }
  return score;
}

function chooseOption(
  s: GameState,
  policy: Policy,
  rng: () => number,
): number {
  const opts = s.pending!.options;
  if (policy === 'random') return Math.floor(rng() * opts.length);
  let best = 0;
  let bestScore = -Infinity;
  for (let i = 0; i < opts.length; i++) {
    const score = scoreOption(policy, opts[i]);
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}

function chooseAction(
  s: GameState,
  policy: Policy,
  rng: () => number,
): Action | null {
  if (s.ended) return null;
  if (s.pending) {
    return { type: 'option', index: chooseOption(s, policy, rng) };
  }

  const talk: Action[] = TALKABLE.filter((a) => hasNewBeat(s, a)).map((a) => ({
    type: 'talk' as const,
    actor: a,
  }));
  const workable = s.cards.filter(
    (c) => c.column === 'now' && c.progress < c.cost,
  );
  const work: Action[] = workable.map((c) => ({
    type: 'work' as const,
    cardId: c.id,
  }));
  const coffee: Action[] =
    s.coffeeUsedDay !== s.day && s.meters.energy < 55
      ? [{ type: 'coffee' }]
      : [];

  if (policy === 'random') {
    const all = [...talk, ...work, ...coffee];
    if (all.length === 0) return null;
    return all[Math.floor(rng() * all.length)];
  }

  if (policy === 'pleaser') {
    const order = ['nadia', 'marcus', 'tom', 'ruth', 'priya', 'iris'];
    for (const a of order) {
      const found = talk.find((t) => t.type === 'talk' && t.actor === a);
      if (found) return found;
    }
    const promise = workable.find(
      (c) => c.id === 'meridian-tuning' || c.id === 'sso-promise',
    );
    if (promise) return { type: 'work', cardId: promise.id };
    if (workable.length > 0) {
      const best = [...workable].sort((a, b) => b.value - a.value)[0];
      return { type: 'work', cardId: best.id };
    }
    if (coffee.length) return coffee[0];
    return null;
  }

  if (policy === 'greedy') {
    if (workable.length > 0) {
      const best = [...workable].sort((a, b) => b.value - a.value)[0];
      return { type: 'work', cardId: best.id };
    }
    if (talk.length) return talk[0];
    if (coffee.length) return coffee[0];
    return null;
  }

  if (policy === 'careful') {
    const protectedIds = new Set([
      'privacy-anonymize',
      'synthetic-data',
      'trust-fix',
      'ai-demo',
      'onboarding-slice',
    ]);
    if (getWip(s) > 3) {
      const movable = [...workable]
        .filter((c) => !protectedIds.has(c.id))
        .sort((a, b) => a.value - b.value);
      if (movable[0]) {
        return { type: 'moveCard', cardId: movable[0].id, column: 'next' };
      }
    }
    const talkOrder =
      s.day === 1
        ? ['priya', 'nadia', 'tom', 'ruth', 'iris', 'marcus']
        : s.day === 2
          ? ['priya', 'nadia', 'ruth', 'iris', 'tom']
          : ['priya', 'nadia', 'tom'];
    const canTalk =
      s.day === 1 ? s.block < 4 : s.day === 2 ? s.block < 2 : s.block < 1;
    if (canTalk) {
      for (const a of talkOrder) {
        const found = talk.find((t) => t.type === 'talk' && t.actor === a);
        if (found) return found;
      }
    }
    const prio = [
      'incident',
      'privacy-anonymize',
      'synthetic-data',
      'trust-fix',
      'ai-demo',
      'onboarding-slice',
      'board-preread',
      'onboarding-min',
      'meridian-tuning',
      'sso-promise',
    ];
    for (const id of prio) {
      const found = work.find((w) => w.type === 'work' && w.cardId === id);
      if (found) return found;
    }
    if (workable.length) {
      const best = [...workable].sort((a, b) => b.value - a.value)[0];
      return { type: 'work', cardId: best.id };
    }
    if (talk.length) return talk[0];
    if (coffee.length) return coffee[0];
    return null;
  }

  if (policy === 'visionary') {
    const protectedIds = new Set([
      'onboarding-vision',
      'trust-fix',
      'ai-demo',
    ]);
    if (getWip(s) > 3) {
      const movable = [...workable]
        .filter((c) => !protectedIds.has(c.id))
        .sort((a, b) => a.value - b.value);
      if (movable[0]) {
        return { type: 'moveCard', cardId: movable[0].id, column: 'next' };
      }
    }
    const talkOrder = ['tom', 'priya', 'nadia', 'iris', 'ruth', 'marcus'];
    const canTalk =
      s.day === 1 ? s.block < 4 : s.day === 2 ? s.block < 3 : s.block < 1;
    if (canTalk) {
      for (const a of talkOrder) {
        const found = talk.find((t) => t.type === 'talk' && t.actor === a);
        if (found) return found;
      }
    }
    const prio = [
      'onboarding-vision',
      'ai-demo',
      'trust-fix',
      'onboarding-min',
      'incident',
      'privacy-anonymize',
      'synthetic-data',
      'board-preread',
    ];
    for (const id of prio) {
      const found = work.find((w) => w.type === 'work' && w.cardId === id);
      if (found) return found;
    }
    if (workable.length) {
      const best = [...workable].sort((a, b) => b.value - a.value)[0];
      return { type: 'work', cardId: best.id };
    }
    if (talk.length) return talk[0];
    if (coffee.length) return coffee[0];
    return null;
  }

  // A reasonable "senior PM" heuristic: triage first, protect WIP, do the
  // unglamorous trust work, then ship.
  if (getWip(s) > 3) {
    const low = [...workable].sort((a, b) => a.value - b.value)[0];
    if (low) return { type: 'moveCard', cardId: low.id, column: 'next' };
  }

  const workPriority = [
    'incident',
    'privacy-anonymize',
    'synthetic-data',
    'board-preread',
    'trust-fix',
    'ai-demo',
    'onboarding-slice',
    'onboarding-min',
    'meridian-tuning',
    'sso-promise',
  ];

  const talkOrder =
    s.day === 1
      ? ['priya', 'nadia', 'tom', 'iris', 'ruth', 'marcus']
      : s.day === 2
        ? ['ruth', 'priya', 'nadia', 'iris', 'tom', 'marcus']
        : ['priya', 'nadia', 'tom', 'iris', 'marcus'];

  const canTalk = s.day === 1 ? s.block < 4 : s.day === 2 ? s.block < 2 : s.block < 1;
  if (canTalk) {
    for (const a of talkOrder) {
      const found = talk.find((t) => t.type === 'talk' && t.actor === a);
      if (found) return found;
    }
  }

  for (const id of workPriority) {
    const found = work.find((w) => w.type === 'work' && w.cardId === id);
    if (found) return found;
  }

  if (workable.length > 0) {
    const best = [...workable].sort((a, b) => b.value - a.value)[0];
    return { type: 'work', cardId: best.id };
  }
  if (talk.length) return talk[0];
  if (coffee.length) return coffee[0];
  return { type: 'talk', actor: 'nadia' };
}

interface RunResult {
  policy: Policy;
  seed: number;
  ended: boolean;
  actions: number;
  decisions: number;
  archetype: string;
  grade: string;
  score: number;
  day: number;
  meters: GameState['meters'];
  risk: number;
  debt: number;
  demoCards: number;
  cards: string[];
  outcomeDemoLine: string;
}

function runOne(policy: Policy, seed: number): RunResult {
  const rng = mulberry32(seed ^ 0x9e3779b9);
  let s = createGame(seed);
  let actions = 0;
  let decisions = 0;
  const cap = 220;

  while (!s.ended && actions < cap) {
    const action = chooseAction(s, policy, rng);
    if (!action) break;
    if (action.type === 'option') decisions += 1;
    s = performAction(s, action);
    actions += 1;
  }

  return {
    policy,
    seed,
    ended: s.ended,
    actions,
    decisions,
    archetype: s.outcome?.archetype ?? 'Unfinished',
    grade: s.outcome?.grade ?? '-',
    score: s.outcome?.score ?? 0,
    day: s.day,
    meters: s.meters,
    risk: s.risk,
    debt: s.designDebt,
    demoCards: s.cards.filter((c) => c.tag === 'demo' && c.progress >= c.cost)
      .length,
    cards: s.cards
      .filter((c) => c.progress >= c.cost)
      .map((c) => c.id),
    outcomeDemoLine: s.outcome?.demoLine ?? '',
  };
}

function pct(n: number, total: number): string {
  return `${((n / total) * 100).toFixed(1)}%`;
}

function avg(nums: number[]): number {
  if (!nums.length) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function main() {
  const args = process.argv.slice(2);
  const seedsArg = args.find((a) => a.startsWith('--seeds='));
  const seeds = seedsArg ? Number(seedsArg.split('=')[1]) : 500;
  const results: RunResult[] = [];

  for (const policy of POLICIES) {
    for (let seed = 1; seed <= seeds; seed++) {
      results.push(runOne(policy, seed * 7919));
    }
  }

  const lines: string[] = [];
  lines.push('# Ship It — headless balance report');
  lines.push('');
  lines.push(
    `Generated from **${seeds} seeds per policy** (${results.length} runs). ` +
      'Deterministic engine, no UI. This is a structure check, not a fun check.',
  );
  lines.push('');

  for (const policy of POLICIES) {
    const rs = results.filter((r) => r.policy === policy);
    const wins = rs.filter((r) => ['S', 'A'].includes(r.grade)).length;
    const strong = rs.filter((r) => ['S', 'A', 'B'].includes(r.grade)).length;
    const unfinished = rs.filter((r) => !r.ended).length;
    lines.push(`## ${policy}`);
    lines.push('');
    lines.push(
      `- Resolved: **${pct(rs.length - unfinished, rs.length)}** · ` +
        `S/A: **${pct(wins, rs.length)}** · S/A/B: **${pct(strong, rs.length)}**`,
    );
    lines.push(
      `- Avg score: **${avg(rs.map((r) => r.score)).toFixed(1)}** · ` +
        `avg actions: ${avg(rs.map((r) => r.actions)).toFixed(1)} · ` +
        `avg decisions: ${avg(rs.map((r) => r.decisions)).toFixed(1)}`,
    );
    lines.push(
      `- Avg meters: team ${avg(rs.map((r) => r.meters.team)).toFixed(0)}, ` +
        `customer ${avg(rs.map((r) => r.meters.customer)).toFixed(0)}, ` +
        `exec ${avg(rs.map((r) => r.meters.exec)).toFixed(0)}, ` +
        `energy ${avg(rs.map((r) => r.meters.energy)).toFixed(0)}`,
    );
    lines.push(
      `- Avg risk: **${avg(rs.map((r) => r.risk)).toFixed(0)}** · ` +
        `avg design debt: ${avg(rs.map((r) => r.debt)).toFixed(0)} · ` +
        `avg demo cards: ${avg(rs.map((r) => r.demoCards)).toFixed(2)}`,
    );
    lines.push(
      `- Avg day reached: ${avg(rs.map((r) => r.day)).toFixed(2)}`,
    );
    const endings = new Map<string, number>();
    for (const r of rs) endings.set(r.archetype, (endings.get(r.archetype) ?? 0) + 1);
    lines.push(`- Endings: ${[...endings.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pct(v, rs.length)}`).join(' · ')}`);
    lines.push('');
  }

  // Cross-policy view, the bit that answers "is there a dominant strategy?"
  lines.push('## Archetype spread');
  lines.push('');
  lines.push(`| Archetype | ${POLICIES.join(' | ')} |`);
  lines.push(`| --- | ${POLICIES.map(() => '---:').join(' | ')} |`);
  const allArchetypes = [...new Set(results.map((r) => r.archetype))].sort();
  for (const a of allArchetypes) {
    const row = POLICIES.map((p) => {
      const rs = results.filter((r) => r.policy === p);
      const n = rs.filter((r) => r.archetype === a).length;
      return pct(n, rs.length);
    });
    lines.push(`| ${a} | ${row.join(' | ')} |`);
  }
  lines.push('');

  lines.push('## What the PM bot completed');
  lines.push('');
  const pm = results.filter((r) => r.policy === 'pm');
  const cardCounts = new Map<string, number>();
  for (const r of pm) for (const c of r.cards) cardCounts.set(c, (cardCounts.get(c) ?? 0) + 1);
  lines.push(
    [...cardCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `- ${k}: ${pct(v, pm.length)}`)
      .join('\n'),
  );
  lines.push('');

  lines.push('## Sample demo lines');
  lines.push('');
  for (const p of POLICIES) {
    const rs = results.filter((r) => r.policy === p && r.outcomeDemoLine);
    if (rs.length) {
      lines.push(`- **${p}**: ${rs[0].outcomeDemoLine}`);
    }
  }
  lines.push('');

  const report = lines.join('\n');
  console.log(report);
  writeFileSync('sim-report.md', report);
}

main();
