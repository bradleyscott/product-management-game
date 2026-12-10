/**
 * PWA smoke test. Runs against a production preview (service workers are not
 * registered by the dev stub), checks the manifest and install assets, then
 * proves the built app shell and a start of the game work with the network off.
 */
import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : {}),
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader'],
});

const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
});

const baseUrl = (process.env.SMOKE_URL ?? 'http://127.0.0.1:4173').replace(
  /\/$/,
  '',
);

const errors = [];
const check = (condition, message) => {
  if (!condition) throw new Error(message);
};

try {
  const page = await context.newPage();
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(`console: ${message.text()}`);
    }
  });
  page.on('pageerror', (error) => {
    errors.push(`pageerror: ${error.message}`);
  });

  await page.goto(`${baseUrl}/?seed=4242`, { waitUntil: 'load' });

  const manifestHref = await page
    .locator('link[rel="manifest"]')
    .getAttribute('href');
  check(Boolean(manifestHref), 'the page does not link a web app manifest');

  const manifestUrl = new URL(manifestHref, page.url()).href;
  const manifestResponse = await page.request.get(manifestUrl);
  check(manifestResponse.ok(), `manifest request failed: ${manifestUrl}`);
  const manifest = await manifestResponse.json();

  check(manifest.name === 'Table Stakes', 'manifest name is wrong');
  check(
    manifest.display === 'standalone',
    'manifest display must be standalone',
  );
  check(Boolean(manifest.start_url), 'manifest start_url is missing');
  check(
    new URL(manifest.start_url, manifestUrl).origin === new URL(baseUrl).origin,
    'manifest start_url must stay on this origin',
  );

  const iconSizes = new Set(manifest.icons?.map((icon) => icon.sizes) ?? []);
  check(iconSizes.has('192x192'), 'manifest is missing the 192px icon');
  check(iconSizes.has('512x512'), 'manifest is missing the 512px icon');
  check(
    Boolean(manifest.icons?.some((icon) => icon.purpose?.includes('maskable'))),
    'manifest is missing a maskable icon',
  );

  for (const icon of manifest.icons ?? []) {
    const iconUrl = new URL(icon.src, manifestUrl).href;
    const iconResponse = await page.request.get(iconUrl);
    check(iconResponse.ok(), `icon request failed: ${iconUrl}`);
    check(
      (iconResponse.headers()['content-type'] ?? '').startsWith('image/png'),
      `icon is not served as PNG: ${iconUrl}`,
    );
  }

  await page.waitForFunction(
    async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      return Boolean(registration?.active);
    },
    undefined,
    { timeout: 30000 },
  );

  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (
      await page.evaluate(() => Boolean(navigator.serviceWorker.controller))
    ) {
      break;
    }
    await page.waitForTimeout(500);
    await page.reload({ waitUntil: 'load' });
  }
  check(
    await page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    'the page is not controlled by the service worker',
  );

  await context.setOffline(true);
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('.character-panel', { timeout: 20000 });
  check(
    (await page.locator('.character-panel h2').textContent())?.includes(
      'Choose your character',
    ),
    'the offline app shell did not render the start screen',
  );

  await page.getByRole('button', { name: /Start the week/ }).click();
  await page.waitForSelector('.company-panel', { timeout: 20000 });
  check(
    (await page.locator('.company-panel').textContent())?.includes(
      'You are the PM',
    ),
    'the game did not start offline',
  );

  await context.setOffline(false);
  await page.goto(`${baseUrl}/share/s-synthesizer/`, { waitUntil: 'load' });
  await page.waitForSelector('#share-card', { timeout: 20000 });
  check(
    (await page.title()).startsWith('Table Stakes'),
    'the share page did not render its own document',
  );
  check(
    (await page.locator('.game-root').count()) === 0,
    'the app shell replaced the share page',
  );

  check(errors.length === 0, errors.join('\n'));
  console.log('PWA smoke test passed: manifest, service worker, offline shell');
} catch (error) {
  console.error(
    `PWA smoke test failed: ${
      error instanceof Error ? error.message : String(error)
    }`,
  );
  process.exitCode = 1;
} finally {
  await browser.close();
}
