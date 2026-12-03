import { chromium } from 'playwright-core';

const exe =
  process.env.CHROMIUM_PATH ??
  '/root/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const browser = await chromium.launch({
  executablePath: exe,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`console: ${m.text()}`);
});
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

await page.goto('http://localhost:5173/?seed=15838', {
  waitUntil: 'networkidle',
});
await page.waitForTimeout(800);

const outcome = await page.evaluate(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const api = window.__shipit;
  if (!api) throw new Error('no dev hook');

  const scoreOption = (opt) => {
    let sc = 0;
    for (const e of opt.effects) {
      if (e.t === 'meter') {
        const w =
          e.meter === 'team' ? 1.1 : e.meter === 'customer' ? 1 : e.meter === 'exec' ? 0.9 : 0.7;
        sc += (e.d ?? 0) * w;
      }
      if (e.t === 'risk') sc -= (e.d ?? 0) * 0.7;
      if (e.t === 'debt') sc -= (e.d ?? 0) * 0.5;
      if (e.t === 'fact') sc += 2;
      if (e.t === 'card') sc += 0.5;
      if (e.t === 'advance') sc += 2;
    }
    if (/smallest|root cause|what would you do|honest|anonymise|synthetic|how many|pull the/i.test(opt.label)) sc += 3;
    if (/wing|flashy|hide it|both\.|three weeks|tell them|yes\./i.test(opt.label)) sc -= 3;
    return sc;
  };

  const choose = (opts) => {
    let best = 0;
    let bs = -Infinity;
    opts.forEach((o, i) => {
      const s = scoreOption(o);
      if (s > bs) { bs = s; best = i; }
    });
    return best;
  };

  for (let i = 0; i < 160; i++) {
    const s = api.state;
    if (s.ended) break;
    if (s.pending) {
      const idx = choose(s.pending.options);
      api.dispatch({ type: 'option', index: idx });
      await sleep(70);
      continue;
    }

    const workable = s.cards.filter((c) => c.column === 'now' && c.progress < c.cost);
    if (api.getWip(s) > 3) {
      const low = [...workable].sort((a, b) => a.value - b.value)[0];
      if (low) {
        api.dispatch({ type: 'moveCard', cardId: low.id, column: 'next' });
        await sleep(40);
        continue;
      }
    }

    const order =
      s.day === 1
        ? ['priya', 'nadia', 'tom', 'iris', 'ruth', 'marcus']
        : s.day === 2
          ? ['ruth', 'priya', 'nadia', 'iris', 'tom', 'marcus']
          : ['priya', 'nadia', 'tom', 'iris', 'marcus'];
    const canTalk = s.day === 1 ? s.block < 4 : s.day === 2 ? s.block < 2 : s.block < 1;
    if (canTalk) {
      const actor = order.find((a) => api.hasNewBeat(s, a));
      if (actor) {
        api.dispatch({ type: 'talk', actor });
        await sleep(60);
        continue;
      }
    }

    const prio = [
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
    const card = prio.map((id) => workable.find((c) => c.id === id)).find(Boolean)
      ?? [...workable].sort((a, b) => b.value - a.value)[0];
    if (card) {
      api.dispatch({ type: 'work', cardId: card.id });
      await sleep(60);
      continue;
    }

    if (s.coffeeUsedDay !== s.day) {
      api.dispatch({ type: 'coffee' });
      await sleep(60);
      continue;
    }
    break;
  }

  return {
    ended: api.state.ended,
    outcome: api.state.outcome,
    day: api.state.day,
    block: api.state.block,
    cards: api.state.cards.map((c) => `${c.id}:${c.progress}/${c.cost}`),
    flags: api.state.flags,
    logTail: api.state.log.slice(-12).map((l) => `${l.tone}: ${l.text}`),
  };
});

await page.waitForTimeout(700);
if (process.env.SMOKE_SCREENSHOT) {
  await page.screenshot({ path: process.env.SMOKE_SCREENSHOT, fullPage: false });
}
console.log(JSON.stringify({ errors, outcome }, null, 2));
await browser.close();

if (!outcome.ended || !outcome.outcome) {
  console.error('Smoke test failed: the run did not reach an ending.');
  process.exit(1);
}
if (errors.some((e) => !e.includes('404'))) {
  console.error('Smoke test failed: page errors were logged.');
  process.exit(1);
}
console.log(
  `Smoke test passed: ${outcome.outcome.archetype} · grade ${outcome.outcome.grade}`,
);
