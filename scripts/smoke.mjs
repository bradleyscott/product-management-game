import { chromium } from 'playwright-core';

function readViewport() {
  const raw = process.env.SMOKE_VIEWPORT;
  if (!raw) return { width: 1440, height: 900 };
  const match = /^(\d+)x(\d+)$/.exec(raw);
  if (!match) {
    throw new Error(
      `SMOKE_VIEWPORT must be WIDTHxHEIGHT, received ${JSON.stringify(raw)}`,
    );
  }
  const width = Number(match[1]);
  const height = Number(match[2]);
  if (!width || !height) {
    throw new Error(
      `SMOKE_VIEWPORT must use positive dimensions, received ${JSON.stringify(raw)}`,
    );
  }
  return { width, height };
}

const viewport = readViewport();
const deviceScaleFactor = Number(process.env.SMOKE_DPR ?? 1);
if (!Number.isFinite(deviceScaleFactor) || deviceScaleFactor <= 0) {
  throw new Error(
    `SMOKE_DPR must be a positive number, received ${JSON.stringify(process.env.SMOKE_DPR)}`,
  );
}

const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : {}),
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader'],
});
const page = await browser.newPage({ viewport, deviceScaleFactor });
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
        if (
          s.phase === 'dialogue' &&
          scene.paused &&
          (!scene.running || scene.cameraTween || scene.ambienceTween)
        ) {
          sawDialoguePaused = true;
        }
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
// The ending overlay can mount a beat after the engine reaches 'ended' on a
// slow runner. Wait for the restart control rather than racing a fixed delay.
await page
  .waitForFunction(
    () =>
      [...document.querySelectorAll('button')].some(
        (button) => button.textContent?.trim() === 'Play again',
      ),
    null,
    { timeout: 5000 },
  )
  .catch(() => {});
if (process.env.SMOKE_SCREENSHOT) {
  await page.screenshot({
    path: process.env.SMOKE_SCREENSHOT,
    fullPage: false,
  });
}
// Regression: "Play again" must clear the demo party and restore the office
// to its fresh-run state without a refresh.
const restart = await page.evaluate(async () => {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const api = window.__tableStakes;
  if (!api) return { error: 'no dev hook' };
  const before = api.state;
  const playAgain = [...document.querySelectorAll('button')].find(
    (button) => button.textContent?.trim() === 'Play again',
  );
  if (!playAgain) return { error: 'Play again button is missing' };
  playAgain.click();
  await sleep(300);
  const scene = api.scene();
  return {
    beforeSeed: before.seed,
    beforePlayerName: before.playerName,
    beforePlayerAvatar: before.playerAvatar,
    phase: api.state.phase,
    playerName: api.state.playerName,
    playerAvatar: api.state.playerAvatar,
    ended: api.state.ended,
    demoGather: scene?.demoGather,
    guests: scene?.guests,
    npcs: scene?.npcs.map((npc) => ({
      actor: npc.actor,
      ...npc.pos,
    })),
  };
});
// Regression: the desktop stage camera must follow a scripted walk instead of
// holding on the previous focus. Walk from a final debrief to the board and
// keep the player inside the framed canvas the whole way. Run it in a fresh
// context so it starts from a clean save.
await page.close();
const cameraContext = await browser.newContext({
  viewport,
  deviceScaleFactor,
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

// Regression: a two-finger pinch on a touch layout zooms the follow camera,
// while a single-finger drag leaves the zoom and pan alone. Run it in a touch
// context so the scene selects the follow camera.
const pinchContext = await browser.newContext({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 2,
});
const pinchPage = await pinchContext.newPage();
pinchPage.on('console', (m) => {
  if (m.type() === 'error') errors.push(`console: ${m.text()}`);
});
pinchPage.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

const pinch = await (async () => {
  await pinchPage.goto(`${baseUrl}/?seed=4242`, { waitUntil: 'load' });
  await pinchPage.waitForFunction(() => Boolean(window.__tableStakes), {
    timeout: 30000,
  });
  await pinchPage.waitForTimeout(400);

  return pinchPage.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const api = window.__tableStakes;
    const canvas = document.querySelector('.office-canvas');
    if (!api || !canvas) return { error: 'no touch scene' };
    const rect = canvas.getBoundingClientRect();
    const sceneBefore = api.scene();

    const fire = (type, id, x, y) => {
      canvas.dispatchEvent(
        new PointerEvent(type, {
          pointerId: id,
          pointerType: 'touch',
          isPrimary: id < 20,
          clientX: x,
          clientY: y,
          button: 0,
          buttons: type === 'pointerup' ? 0 : 1,
          bubbles: true,
          cancelable: true,
        }),
      );
    };
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    // One finger is a tap or drag, never a pinch.
    fire('pointerdown', 1, cx - 20, cy);
    fire('pointermove', 1, cx + 40, cy + 30);
    fire('pointerup', 1, cx + 40, cy + 30);
    await sleep(50);
    const afterSingle = api.scene();

    // Two fingers moving apart zoom in around their midpoint.
    fire('pointerdown', 11, cx - 50, cy);
    fire('pointerdown', 12, cx + 50, cy);
    fire('pointermove', 11, cx - 100, cy);
    fire('pointermove', 12, cx + 100, cy);
    await sleep(50);
    const duringPinch = api.scene();
    fire('pointerup', 11, cx - 100, cy);
    fire('pointerup', 12, cx + 100, cy);
    await sleep(50);
    const afterPinch = api.scene();

    // A second gesture pinching back together restores the starting framing.
    fire('pointerdown', 21, cx - 100, cy);
    fire('pointerdown', 22, cx + 100, cy);
    fire('pointermove', 21, cx - 10, cy);
    fire('pointermove', 22, cx + 10, cy);
    await sleep(50);
    fire('pointerup', 21, cx - 10, cy);
    fire('pointerup', 22, cx + 10, cy);
    await sleep(50);
    const afterPinchOut = api.scene();

    return {
      follow: sceneBefore?.follow,
      singleZoom: afterSingle?.userZoom,
      singleFocus: afterSingle?.userFocus,
      pinching: duringPinch?.pinching,
      pinchZoom: duringPinch?.userZoom,
      pinchFocus: duringPinch?.userFocus,
      releasedZoom: afterPinch?.userZoom,
      resetZoom: afterPinchOut?.userZoom,
      resetFocus: afterPinchOut?.userFocus,
    };
  });
})();
await pinchContext.close();

// Mobile plan peek: the sheet starts collapsed, expands on demand, keeps
// 44px touch targets, and centres the player in the uncovered map band.
const mobile = await (async () => {
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  });
  const mobilePage = await mobileContext.newPage();
  mobilePage.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  mobilePage.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  await mobilePage.addInitScript(() => {
    try {
      localStorage.clear();
    } catch {}
  });
  await mobilePage.goto(`${baseUrl}/?seed=4242`, { waitUntil: 'load' });
  await mobilePage.waitForFunction(() => Boolean(window.__tableStakes));
  await mobilePage.evaluate(() => document.fonts.ready);
  const result = await mobilePage.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const api = window.__tableStakes;
    for (let i = 0; i < 240; i += 1) {
      const s = api.state;
      if (
        s.phase === 'hub' &&
        s.danaBriefed &&
        api.getCompletedBooked(s).includes('nadia')
      ) {
        break;
      }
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
        } else if (s.booked.length === 0) {
          api.dispatch({
            type: 'scheduleConversations',
            actors: ['nadia', 'priya'],
          });
        } else {
          api.dispatch({ type: 'talk', actor: 'nadia' });
        }
      } else if (s.phase === 'dialogue') {
        api.dispatch({ type: 'option', index: 0 });
      } else if (s.phase === 'response') {
        api.dispatch({ type: 'finishResponse' });
      } else if (s.phase === 'debrief') {
        api.dispatch({ type: 'continueAfterDebrief' });
      }
      await sleep(30);
    }
    await sleep(300);

    const settle = async (expectedClass) => {
      let lastHeight = -1;
      let stable = 0;
      for (let i = 0; i < 60; i += 1) {
        const sheet = document.querySelector('.hub-layer.is-compact');
        if (sheet.className.includes(expectedClass)) {
          const height = sheet.getBoundingClientRect().height;
          stable = Math.abs(height - lastHeight) <= 1 ? stable + 1 : 0;
          lastHeight = height;
          const scene = api.scene();
          if (
            stable >= 2 &&
            Math.abs(scene.safeBottom - height) <= 2 &&
            Math.abs(scene.playerScreen.y - (844 - height) / 2) <= 6
          ) {
            return;
          }
        }
        await sleep(50);
      }
    };

    const measure = () => {
      const sheet = document.querySelector('.hub-layer.is-compact');
      const sheetRect = sheet.getBoundingClientRect();
      const size = (selector) => {
        const element = document.querySelector(selector);
        if (!element) return null;
        const rect = element.getBoundingClientRect();
        return { w: Math.round(rect.width), h: Math.round(rect.height) };
      };
      const prompt = document.querySelector('.interact-prompt');
      const promptRect = prompt?.getBoundingClientRect();
      const promptHit = promptRect
        ? document.elementFromPoint(
            promptRect.x + promptRect.width / 2,
            promptRect.y + promptRect.height / 2,
          )
        : null;
      const scene = api.scene();
      return {
        className: sheet.className,
        sheetHeight: Math.round(sheetRect.height),
        safeBottom: scene.safeBottom,
        playerScreenY: Math.round(scene.playerScreen.y),
        expectedCenter: Math.round((844 - sheetRect.height) / 2),
        expand: size('.day-plan-expand'),
        go: size('.plan-go'),
        hit: size('.plan-row-hit'),
        edit: size('.day-plan-actions .secondary-button'),
        mobileHead: getComputedStyle(
          document.querySelector('.day-plan-mobile-head'),
        ).display,
        status: getComputedStyle(
          document.querySelector('.day-plan-wrap > .status-row'),
        ).display,
        desktopHead: getComputedStyle(document.querySelector('.day-plan-head'))
          .display,
        inlineSound: getComputedStyle(
          document.querySelector('.plan-sound-toggle'),
        ).display,
        globalSound: getComputedStyle(
          document.querySelector('.sound-toggle:not(.plan-sound-toggle)'),
        ).display,
        promptPointerEvents: prompt
          ? getComputedStyle(prompt).pointerEvents
          : null,
        promptHit: promptHit ? promptHit.className : null,
      };
    };

    await settle('is-peek');
    const peek = measure();
    document.querySelector('.day-plan-expand').click();
    await settle('is-expanded');
    const expanded = measure();
    document.querySelector('.day-plan-expand').click();
    await settle('is-peek');
    const collapsed = measure();
    return { peek, expanded, collapsed };
  });
  await mobileContext.close();
  return result;
})();

console.log(
  JSON.stringify({ errors, outcome, restart, camera, pinch, mobile }, null, 2),
);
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
if (pinch.error) {
  console.error(`Smoke test failed: ${pinch.error}.`);
  process.exit(1);
}
if (!pinch.follow) {
  console.error(
    'Smoke test failed: the touch smoke context did not use the follow camera.',
  );
  process.exit(1);
}
if (pinch.singleZoom !== 1 || pinch.singleFocus !== null) {
  console.error(
    'Smoke test failed: a single touch changed the scene zoom or pan.',
  );
  process.exit(1);
}
if (!pinch.pinching || pinch.pinchZoom <= 1 || !pinch.pinchFocus) {
  console.error(
    `Smoke test failed: a two-finger pinch did not zoom the follow camera (${pinch.pinchZoom}, ${pinch.pinching}).`,
  );
  process.exit(1);
}
if (pinch.releasedZoom !== pinch.pinchZoom) {
  console.error('Smoke test failed: releasing a pinch changed the zoom.');
  process.exit(1);
}
if (pinch.resetZoom !== 1 || pinch.resetFocus !== null) {
  console.error(
    'Smoke test failed: pinching back in did not restore the starting framing.',
  );
  process.exit(1);
}
const peek = mobile.peek;
if (!peek?.className.includes('is-peek')) {
  console.error('Smoke test failed: the mobile plan did not start collapsed.');
  process.exit(1);
}
if (peek.mobileHead !== 'flex' || peek.desktopHead !== 'none') {
  console.error(
    'Smoke test failed: the mobile plan did not use the merged header.',
  );
  process.exit(1);
}
if (peek.status !== 'flex') {
  console.error('Smoke test failed: the mobile clock is missing.');
  process.exit(1);
}
if (peek.inlineSound !== 'grid' || peek.globalSound !== 'none') {
  console.error(
    'Smoke test failed: the sound toggle was not moved into the mobile peek.',
  );
  process.exit(1);
}
if (
  !peek.expand ||
  peek.expand.h < 44 ||
  !peek.go ||
  peek.go.h < 44 ||
  !peek.hit ||
  peek.hit.h < 56 ||
  !peek.edit ||
  peek.edit.h < 44
) {
  console.error('Smoke test failed: a mobile plan target is under 44px.');
  process.exit(1);
}
if (Math.abs(peek.safeBottom - peek.sheetHeight) > 2) {
  console.error(
    `Smoke test failed: the camera safe bottom (${peek.safeBottom}) did not match the peek (${peek.sheetHeight}).`,
  );
  process.exit(1);
}
if (Math.abs(peek.playerScreenY - peek.expectedCenter) > 6) {
  console.error(
    `Smoke test failed: the player was not centred in the peek band (${peek.playerScreenY} vs ${peek.expectedCenter}).`,
  );
  process.exit(1);
}
if (
  peek.promptPointerEvents !== 'none' ||
  (peek.promptHit && String(peek.promptHit).includes('interact-prompt'))
) {
  console.error('Smoke test failed: the interaction prompt still eats taps.');
  process.exit(1);
}
if (!mobile.expanded?.className.includes('is-expanded')) {
  console.error('Smoke test failed: the mobile plan did not expand.');
  process.exit(1);
}
if (mobile.expanded.sheetHeight <= mobile.peek.sheetHeight) {
  console.error('Smoke test failed: the expanded plan is not taller.');
  process.exit(1);
}
if (
  Math.abs(mobile.expanded.playerScreenY - mobile.expanded.expectedCenter) > 6
) {
  console.error(
    'Smoke test failed: the player was not centred above the expanded plan.',
  );
  process.exit(1);
}
if (!mobile.collapsed?.className.includes('is-peek')) {
  console.error('Smoke test failed: the mobile plan did not collapse again.');
  process.exit(1);
}
if (Math.abs(mobile.collapsed.sheetHeight - peek.sheetHeight) > 6) {
  console.error('Smoke test failed: the peek did not return to its height.');
  process.exit(1);
}
const staffSpawns = {
  nadia: [4.4, 1.0],
  priya: [-1.2, -2.0],
  iris: [1.2, -2.0],
  marcus: [5.0, -2.0],
  ruth: [2.6, 5.35],
  dana: [5.5, 5.35],
};
const guestSpawns = {
  'ops-director': [2.2, 1.1],
  'flagship-gm': [7.9, 2.8],
};
if (restart.error) {
  console.error(`Smoke test failed: ${restart.error}.`);
  process.exit(1);
}
if (restart.phase !== 'company' || restart.ended) {
  console.error(
    `Smoke test failed: Play again did not resume after character select (${restart.phase}, ended=${restart.ended}).`,
  );
  process.exit(1);
}
if (
  restart.playerName !== restart.beforePlayerName ||
  restart.playerAvatar !== restart.beforePlayerAvatar
) {
  console.error('Smoke test failed: Play again lost the chosen character.');
  process.exit(1);
}
if (restart.demoGather) {
  console.error('Smoke test failed: demo gather state survived Play again.');
  process.exit(1);
}
if (
  !Array.isArray(restart.guests) ||
  JSON.stringify(restart.guests.map((guest) => guest.id)) !==
    JSON.stringify(Object.keys(guestSpawns))
) {
  console.error(
    'Smoke test failed: the visitors are not in fresh-run order after Play again.',
  );
  process.exit(1);
}
for (const guest of restart.guests) {
  const spawn = guestSpawns[guest.id];
  if (!spawn) {
    console.error(`Smoke test failed: unknown visitor ${guest.id}.`);
    process.exit(1);
  }
  if (guest.visible || guest.labelVisible || guest.walking) {
    console.error(
      `Smoke test failed: ${guest.id} is still present after Play again.`,
    );
    process.exit(1);
  }
  if (Math.hypot(guest.pos.x - spawn[0], guest.pos.z - spawn[1]) > 0.01) {
    console.error(
      `Smoke test failed: ${guest.id} was not returned to its entry point.`,
    );
    process.exit(1);
  }
}
for (const [actor, spawn] of Object.entries(staffSpawns)) {
  const npc = restart.npcs?.find((entry) => entry.actor === actor);
  if (!npc) {
    console.error(`Smoke test failed: staff member ${actor} is missing.`);
    process.exit(1);
  }
  if (Math.hypot(npc.x - spawn[0], npc.z - spawn[1]) > 0.01) {
    console.error(
      `Smoke test failed: ${actor} was not returned to a fresh-run position.`,
    );
    process.exit(1);
  }
}
console.log(
  `Smoke test passed: ${outcome.outcome.archetype} · grade ${outcome.outcome.grade}`,
);
