/**
 * Regenerate the PWA icon PNGs from public/favicon.svg.
 *
 * Run with `node scripts/pwa-icons.mjs` after changing the favicon. Playwright
 * is already a dev dependency, so this needs no image tooling. The maskable and
 * Apple icons use a full-bleed background and keep the logo inside the central
 * 62% safe area.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const root = process.cwd();
const outDir = resolve(root, 'public/icons');
mkdirSync(outDir, { recursive: true });

const favicon = readFileSync(resolve(root, 'public/favicon.svg'), 'utf8');
const openTag = favicon.match(/<svg[^>]*>/)?.[0];
if (!openTag) {
  throw new Error('public/favicon.svg is missing an <svg> element.');
}
const inner = favicon.slice(
  favicon.indexOf(openTag) + openTag.length,
  favicon.lastIndexOf('</svg>'),
);
const background = '#13212a';

function documentFor(svg) {
  return `<!doctype html>
<html>
  <head>
    <style>
      html, body { margin: 0; width: 100%; height: 100%; overflow: hidden; background: ${background}; }
      svg { display: block; width: 100vw; height: 100vh; }
    </style>
  </head>
  <body>${svg}</body>
</html>`;
}

function fullBleed(scale) {
  const offset = (32 * (1 - scale)).toFixed(3);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="100%" height="100%">
    <rect width="64" height="64" fill="${background}" />
    <g transform="translate(${offset} ${offset}) scale(${scale})">${inner}</g>
  </svg>`;
}

const icons = [
  {
    file: 'icon-192.png',
    size: 192,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="100%" height="100%">${inner}</svg>`,
  },
  {
    file: 'icon-512.png',
    size: 512,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="100%" height="100%">${inner}</svg>`,
  },
  { file: 'icon-maskable-512.png', size: 512, svg: fullBleed(0.62) },
  { file: 'apple-touch-icon-180.png', size: 180, svg: fullBleed(0.66) },
];

const browser = await chromium.launch({ args: ['--no-sandbox'] });
try {
  const page = await browser.newPage();
  for (const icon of icons) {
    await page.setViewportSize({ width: icon.size, height: icon.size });
    await page.setContent(documentFor(icon.svg));
    await page.screenshot({ path: resolve(outDir, icon.file) });
    console.log(`wrote public/icons/${icon.file} (${icon.size}x${icon.size})`);
  }
} finally {
  await browser.close();
}
