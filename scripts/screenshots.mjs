import { mkdirSync, rmSync } from 'node:fs';
import net from 'node:net';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const outDir = resolve('docs/screenshots');
const seed = '4242';

function freePort() {
  return new Promise((resolvePort, reject) => {
    const server = net.createServer();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolvePort(port));
    });
  });
}

async function openGame(page, url) {
  await page.goto(`${url}/?seed=${seed}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__tableStakes), null, {
    timeout: 30000,
  });
  const needsFreshRun = await page.evaluate((nextSeed) => {
    const api = window.__tableStakes;
    return (
      api.state.phase !== 'character' || api.state.seed !== Number(nextSeed)
    );
  }, seed);
  if (needsFreshRun) {
    // A restart keeps the chosen character and resumes at the company brief,
    // so start from a cleared save to capture character select again.
    await page.evaluate(() => {
      try {
        localStorage.clear();
      } catch {}
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__tableStakes), null, {
      timeout: 30000,
    });
  }
  await page.waitForFunction(
    () => window.__tableStakes.state.phase === 'character',
    null,
    { timeout: 5000 },
  );
  await page.evaluate(() => document.fonts.ready);
}

async function chooseCharacter(page) {
  await page.evaluate(() => {
    const api = window.__tableStakes;
    if (api.state.phase === 'character') {
      api.dispatch({ type: 'chooseCharacter', name: 'Alex', avatar: 'alex' });
    }
  });
  await page.waitForFunction(
    () => window.__tableStakes.state.phase === 'company',
    null,
    { timeout: 15000 },
  );
}

async function enterBrief(page) {
  await page.evaluate(() => {
    if (window.__tableStakes.state.phase === 'company') {
      window.__tableStakes.dispatch({ type: 'continueCompany' });
    }
  });
  // continueCompany lands in the office with Dana waiting to be approached.
  await page.waitForFunction(
    () => window.__tableStakes.state.phase === 'hub',
    null,
    { timeout: 5000 },
  );
  await page.evaluate(() => {
    const api = window.__tableStakes;
    if (api.state.phase === 'hub' && !api.state.danaBriefed) {
      api.dispatch({ type: 'talk', actor: 'dana' });
    }
  });
  await page.waitForFunction(
    () => window.__tableStakes.state.phase === 'brief',
    null,
    { timeout: 5000 },
  );
}

async function enterHub(page) {
  await page.evaluate(() => {
    if (window.__tableStakes.state.phase === 'brief') {
      window.__tableStakes.dispatch({ type: 'start' });
    }
  });
  await page.waitForFunction(
    () => window.__tableStakes.state.phase === 'hub',
    null,
    {
      timeout: 5000,
    },
  );
  await page.waitForSelector('.day-plan');
}

async function bookConversations(page, actors = ['nadia', 'priya']) {
  await page.evaluate((ids) => {
    const api = window.__tableStakes;
    if (
      api.state.phase === 'hub' &&
      api.state.danaBriefed &&
      api.state.booked.length === 0
    ) {
      api.dispatch({ type: 'scheduleConversations', actors: ids });
    }
  }, actors);
  await page.waitForFunction(
    (ids) => window.__tableStakes.state.booked.length === ids.length,
    actors,
    { timeout: 5000 },
  );
}

async function shot(page, name) {
  await page.waitForTimeout(250);
  await page.screenshot({
    path: resolve(outDir, name),
    animations: 'disabled',
    timeout: 60000,
  });
  console.log(`wrote docs/screenshots/${name}`);
}

async function playToEnding(page) {
  const ended = await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const api = window.__tableStakes;
    const order = ['priya', 'ruth', 'iris', 'nadia', 'marcus'];
    for (let i = 0; i < 300; i += 1) {
      const s = api.state;
      if (s.phase === 'character') {
        api.dispatch({ type: 'chooseCharacter', name: 'Alex', avatar: 'alex' });
      } else if (s.phase === 'company') {
        api.dispatch({ type: 'continueCompany' });
      } else if (s.phase === 'brief') {
        api.dispatch({ type: 'start' });
      } else if (s.phase === 'hub') {
        if (!s.danaBriefed) {
          api.dispatch({ type: 'talk', actor: 'dana' });
        } else if (s.slotsLeft <= 0) {
          api.dispatch(
            s.day === 3 ? { type: 'startDemo' } : { type: 'goToWork' },
          );
        } else {
          const next = api.getNextBooked(s);
          if (next) {
            api.dispatch({ type: 'talk', actor: next });
          } else {
            const requests = api.getDayRequests(s);
            const actors = [
              ...order.filter((id) => requests.includes(id)),
              ...requests.filter((id) => !order.includes(id)),
            ].slice(0, s.slotsTotal);
            if (actors.length !== s.slotsTotal) return false;
            api.dispatch({ type: 'scheduleConversations', actors });
          }
        }
      } else if (s.phase === 'dialogue') {
        api.dispatch({ type: 'option', index: 0 });
      } else if (s.phase === 'response') {
        api.dispatch({ type: 'finishResponse' });
      } else if (s.phase === 'debrief') {
        api.dispatch({ type: 'continueAfterDebrief' });
      } else if (s.phase === 'work') {
        const options = api
          .getWorkOptions(s)
          .filter((option) => option.available && !option.done);
        const fix = options.find((option) => option.id === 'waitlist-fix');
        const demo = options.find((option) => option.id === 'demo-data');
        const portfolio = options.find(
          (option) => option.id === 'portfolio-case',
        );
        const ids = fix
          ? [fix.id]
          : demo && portfolio
            ? [demo.id, portfolio.id]
            : demo
              ? [demo.id]
              : portfolio
                ? [portfolio.id]
                : options[0]
                  ? [options[0].id]
                  : [];
        if (!ids.length) return false;
        api.dispatch({ type: 'chooseFocus', ids });
      } else if (s.phase === 'recap') {
        api.dispatch({ type: 'nextDay' });
      } else if (s.phase === 'arrival') {
        api.dispatch({ type: 'enterDemo' });
      } else if (s.phase === 'demo') {
        api.dispatch({ type: 'chooseFraming', id: 'problem-first' });
      } else if (s.phase === 'ended') {
        return true;
      }
      await sleep(15);
    }
    return false;
  });
  if (!ended) throw new Error('the scripted run never reached the ending');
  await page.waitForSelector('.ending', { timeout: 5000 });
}

const port = await freePort();
const server = await createServer({
  configFile: resolve('vite.config.ts'),
  logLevel: 'silent',
  server: { host: '127.0.0.1', port, strictPort: true },
});
await server.listen();
const url = `http://127.0.0.1:${port}`;

const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : {}),
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--use-gl=angle',
    '--use-angle=swiftshader',
  ],
});

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const errors = [];

try {
  const desktop = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  });
  const page = await desktop.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.addInitScript(() => {
    try {
      localStorage.clear();
      localStorage.setItem('table-stakes.sound', 'off');
    } catch {}
  });

  await openGame(page, url);
  await page.waitForSelector('.character-panel');
  await shot(page, 'character.png');

  await chooseCharacter(page);
  await page.waitForSelector('.company-panel');
  await shot(page, 'company.png');

  await enterBrief(page);
  await page.waitForSelector('.briefing-dialogue');
  await shot(page, 'briefing.png');

  await enterHub(page);
  await shot(page, 'office.png');

  await bookConversations(page);
  await page.evaluate(() =>
    window.__tableStakes.dispatch({ type: 'talk', actor: 'nadia' }),
  );
  await page.waitForSelector('.dialogue-overlay');
  await page.waitForSelector('.options.is-revealed .option', {
    timeout: 15000,
  });
  await shot(page, 'dialogue.png');

  await openGame(page, url);
  await chooseCharacter(page);
  await enterBrief(page);
  await enterHub(page);
  await bookConversations(page);
  await page.evaluate(() =>
    window.__tableStakes.dispatch({ type: 'goToWork' }),
  );
  await page.waitForSelector('.work-panel');
  await page.click('[data-work="waitlist-fix"]');
  await shot(page, 'work.png');

  await openGame(page, url);
  await playToEnding(page);
  await shot(page, 'ending.png');

  await desktop.close();

  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  const mobilePage = await mobile.newPage();
  mobilePage.on('pageerror', (error) => errors.push(error.message));
  mobilePage.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await mobilePage.addInitScript(() => {
    try {
      localStorage.clear();
      localStorage.setItem('table-stakes.sound', 'off');
    } catch {}
  });
  await openGame(mobilePage, url);
  await chooseCharacter(mobilePage);
  await enterBrief(mobilePage);
  await enterHub(mobilePage);
  await shot(mobilePage, 'mobile.png');
  await mobile.close();
} finally {
  await browser.close();
  await server.close();
}

if (errors.length) {
  console.error(`Screenshot run had browser errors:\n${errors.join('\n')}`);
  process.exit(1);
}

console.log('Screenshots rebuilt.');
