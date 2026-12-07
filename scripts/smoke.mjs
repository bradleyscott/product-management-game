import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : {}),
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`console: ${m.text()}`);
});
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

const baseUrl = process.env.SMOKE_URL ?? 'http://localhost:5173';
await page.addInitScript(() => {
  try {
    localStorage.clear();
  } catch {}
});
await page.goto(`${baseUrl}/?seed=4242`, { waitUntil: 'load' });
await page.waitForFunction(() => Boolean(window.__tableStakes), {
  timeout: 30000,
});
await page.waitForTimeout(800);

const initialScene = await page.evaluate(() => window.__tableStakes.scene());
if (!initialScene) {
  console.error('Smoke test failed: office scene debug hook is missing.');
  process.exit(1);
}
if (initialScene.running || !initialScene.paused) {
  console.error(
    'Smoke test failed: scene loop should be stopped while paused.',
  );
  process.exit(1);
}
if (initialScene.pixelRatio > 1.5 + Number.EPSILON) {
  console.error('Smoke test failed: renderer pixel ratio exceeds 1.5.');
  process.exit(1);
}
const canvasCount = await page.locator('.office-canvas').count();
const labelLayerCount = await page.locator('.office-labels').count();
if (canvasCount !== 1 || labelLayerCount !== 1) {
  console.error(
    `Smoke test failed: expected one office canvas and one label layer, got ${canvasCount}/${labelLayerCount}.`,
  );
  process.exit(1);
}

const outcome = await page.evaluate(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const api = window.__tableStakes;
  if (!api) throw new Error('no dev hook');

  let sawHubRunning = false;
  let sawDialoguePaused = false;
  let sceneCalls = 0;
  let sceneTriangles = 0;
  let contextLost = false;
  let scenePixelRatio = 0;

  for (let i = 0; i < 140; i++) {
    const s = api.state;
    if (s.ended) break;
    if (s.phase === 'hub' || s.phase === 'dialogue') {
      const scene = api.scene();
      if (scene) {
        if (s.phase === 'hub' && scene.running) sawHubRunning = true;
        if (s.phase === 'dialogue' && !scene.running) sawDialoguePaused = true;
        sceneCalls = Math.max(sceneCalls, scene.calls);
        sceneTriangles = Math.max(sceneTriangles, scene.triangles);
        contextLost = contextLost || scene.contextLost;
        scenePixelRatio = Math.max(scenePixelRatio, scene.pixelRatio);
      }
    }
    if (s.phase === 'character') {
      api.dispatch({ type: 'chooseCharacter', name: 'Tester', avatar: 'alex' });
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
          const actors = api.getDayRequests(s).slice(0, s.slotsTotal);
          if (actors.length === s.slotsTotal) {
            api.dispatch({ type: 'scheduleConversations', actors });
          } else {
            api.dispatch({ type: 'goToWork' });
          }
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
        .filter((o) => o.available && !o.done);
      let ids = [];
      const single = options.find((o) => o.days >= 1);
      if (single) {
        ids = [single.id];
      } else {
        const halves = options.filter((o) => o.days === 0.5);
        if (halves.length >= 2) ids = [halves[0].id, halves[1].id];
        else if (halves.length === 1) ids = [halves[0].id];
      }
      if (ids.length) api.dispatch({ type: 'chooseFocus', ids });
      else break;
    } else if (s.phase === 'recap') {
      api.dispatch({ type: 'nextDay' });
    } else if (s.phase === 'arrival') {
      api.dispatch({ type: 'enterDemo' });
    } else if (s.phase === 'demo') {
      api.dispatch({ type: 'chooseFraming', id: 'problem-first' });
    } else {
      break;
    }
    await sleep(40);
  }

  return {
    ended: api.state.ended,
    phase: api.state.phase,
    outcome: api.state.outcome,
    facts: Object.keys(api.state.facts),
    work: api.state.workDone,
    flags: api.state.flags,
    scene: {
      sawHubRunning,
      sawDialoguePaused,
      calls: sceneCalls,
      triangles: sceneTriangles,
      contextLost,
      pixelRatio: scenePixelRatio,
    },
  };
});

await page.waitForTimeout(600);
if (process.env.SMOKE_SCREENSHOT) {
  await page.screenshot({
    path: process.env.SMOKE_SCREENSHOT,
    fullPage: false,
  });
}
// Regression: the desktop stage camera must follow a scripted walk instead of
// holding on the previous focus. Walk from a final debrief to the board and
// keep the player inside the framed canvas the whole way. Run it in a fresh
// context so it starts from a clean save.
await page.close();
const cameraContext = await browser.newContext({
  viewport: { width: 1440, height: 900 },
});
const cameraPage = await cameraContext.newPage();
cameraPage.on('console', (m) => {
  if (m.type() === 'error') errors.push(`console: ${m.text()}`);
});
cameraPage.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

const camera = await (async () => {
  await cameraPage.goto(`${baseUrl}/?seed=4242`, { waitUntil: 'load' });
  await cameraPage.waitForFunction(() => Boolean(window.__tableStakes));

  const ready = await cameraPage.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const api = window.__tableStakes;
    for (let i = 0; i < 120; i++) {
      const s = api.state;
      if (s.phase === 'character') {
        api.dispatch({
          type: 'chooseCharacter',
          name: 'Tester',
          avatar: 'alex',
        });
      } else if (s.phase === 'company') {
        api.dispatch({ type: 'continueCompany' });
      } else if (s.phase === 'brief') {
        api.dispatch({ type: 'start' });
      } else if (s.phase === 'hub') {
        if (!s.danaBriefed) {
          api.dispatch({ type: 'talk', actor: 'dana' });
        } else {
          const next = api.getNextBooked(s);
          if (next) {
            api.dispatch({ type: 'talk', actor: next });
          } else {
            const actors = api.getDayRequests(s).slice(0, s.slotsTotal);
            if (actors.length !== s.slotsTotal) return false;
            api.dispatch({ type: 'scheduleConversations', actors });
          }
        }
      } else if (s.phase === 'dialogue') {
        api.dispatch({ type: 'option', index: 0 });
      } else if (s.phase === 'response') {
        api.dispatch({ type: 'finishResponse' });
      } else if (s.phase === 'debrief') {
        if (s.slotsLeft > 0) api.dispatch({ type: 'continueAfterDebrief' });
        else return true;
      } else {
        return false;
      }
      await sleep(30);
    }
    return false;
  });
  if (!ready) return { error: 'could not reach the final debrief' };

  await cameraPage.getByRole('button', { name: 'Continue' }).click();
  await cameraPage.waitForFunction(
    () => window.__tableStakes.state.phase === 'hub',
    { timeout: 10000 },
  );
  await cameraPage.getByRole('button', { name: /Go to the board/i }).click();
  const samples = [];
  for (let i = 0; i < 100; i++) {
    const sample = await cameraPage.evaluate(() => {
      const scene = window.__tableStakes.scene();
      const rect = document
        .querySelector('.office-canvas')
        .getBoundingClientRect();
      return {
        phase: window.__tableStakes.state.phase,
        interlude: Boolean(document.querySelector('.interlude-layer')),
        player: scene?.player,
        playerScreen: scene?.playerScreen,
        rect: {
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
        },
      };
    });
    samples.push(sample);
    if (sample.phase === 'work') break;
    await cameraPage.waitForTimeout(40);
  }

  const framed = samples.filter((s) => s.playerScreen);
  const outside = framed.filter(({ playerScreen: p, rect }) => {
    return (
      p.x < rect.left || p.x > rect.right || p.y < rect.top || p.y > rect.bottom
    );
  });
  const first = framed[0];
  const last = framed[framed.length - 1];
  return {
    interludeSeen: samples.some((s) => s.interlude),
    samples: framed.length,
    outside: outside.length,
    moved:
      Boolean(first && last) &&
      Math.hypot(
        last.player.x - first.player.x,
        last.player.z - first.player.z,
      ) > 1,
  };
})();
await cameraContext.close();

console.log(JSON.stringify({ errors, outcome, camera }, null, 2));
await browser.close();

if (!outcome.ended || !outcome.outcome) {
  console.error('Smoke test failed: the run did not reach an ending.');
  process.exit(1);
}
if (errors.some((e) => !e.includes('404'))) {
  console.error('Smoke test failed: page errors were logged.');
  process.exit(1);
}
const scene = outcome.scene;
if (!scene?.sawHubRunning) {
  console.error('Smoke test failed: the hub never started the scene loop.');
  process.exit(1);
}
if (!scene?.sawDialoguePaused) {
  console.error(
    'Smoke test failed: the scene loop was not paused in dialogue.',
  );
  process.exit(1);
}
if (scene.contextLost) {
  console.error('Smoke test failed: WebGL context was lost.');
  process.exit(1);
}
if (scene.pixelRatio > 1.5 + Number.EPSILON) {
  console.error('Smoke test failed: renderer pixel ratio exceeds 1.5.');
  process.exit(1);
}
if (scene.calls > 800 || scene.triangles > 60000) {
  console.error(
    `Smoke test failed: scene budget exceeded (${scene.calls} calls, ${scene.triangles} triangles).`,
  );
  process.exit(1);
}
if (camera.error) {
  console.error(`Smoke test failed: ${camera.error}.`);
  process.exit(1);
}
if (!camera.interludeSeen) {
  console.error('Smoke test failed: the board walk interlude never appeared.');
  process.exit(1);
}
if (camera.samples === 0) {
  console.error('Smoke test failed: no camera samples were taken.');
  process.exit(1);
}
if (!camera.moved) {
  console.error('Smoke test failed: the player never walked in the interlude.');
  process.exit(1);
}
if (camera.outside > 0) {
  console.error(
    `Smoke test failed: the player left the stage frame on ${camera.outside} of ${camera.samples} frames while walking to the board.`,
  );
  process.exit(1);
}
console.log(
  `Smoke test passed: ${outcome.outcome.archetype} · grade ${outcome.outcome.grade}`,
);
