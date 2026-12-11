import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  SHARE_FACT_KEYS,
  SHARE_FLAG_KEYS,
  SHARE_FRAMINGS,
  outcomeFromSharePayload,
  previewSlug,
  shareTitle,
  type SharePayload,
} from '../src/engine/share';
import type { Outcome } from '../src/engine/types';

const shareCss = readFileSync(
  join(process.cwd(), 'src/share-page.css'),
  'utf8',
);

export interface ShareEntry {
  slug: string;
  outcome: Outcome;
}

interface RenderOptions {
  scriptSrc?: string;
}

let shareEntries: ShareEntry[] | null = null;
let shareEntriesBySlug: Map<string, ShareEntry> | null = null;

function payloadFor(
  flagMask: number,
  factMask: number,
  framing: string,
): SharePayload {
  const flags: Record<string, boolean> = {};
  SHARE_FLAG_KEYS.forEach((key, index) => {
    flags[key] = Boolean(flagMask & (1 << index));
  });

  const facts: Record<string, boolean> = {};
  SHARE_FACT_KEYS.forEach((key, index) => {
    facts[key] = Boolean(factMask & (1 << index));
  });

  return { flags, facts, framing };
}

/**
 * One static shell per grade + archetype. The full result is loaded from the
 * `r` token on the share page, so the unfurl only needs the headline-level
 * preview.
 */
export function getShareEntries(): ShareEntry[] {
  if (shareEntries) return shareEntries;

  const bySlug = new Map<string, ShareEntry>();
  for (
    let flagMask = 0;
    flagMask < 1 << SHARE_FLAG_KEYS.length;
    flagMask += 1
  ) {
    for (
      let factMask = 0;
      factMask < 1 << SHARE_FACT_KEYS.length;
      factMask += 1
    ) {
      for (const framing of SHARE_FRAMINGS) {
        const outcome = outcomeFromSharePayload(
          payloadFor(flagMask, factMask, framing),
        );
        const slug = previewSlug(outcome);
        if (!bySlug.has(slug)) bySlug.set(slug, { slug, outcome });
      }
    }
  }

  shareEntriesBySlug = bySlug;
  shareEntries = [...bySlug.values()].sort((a, b) =>
    a.slug.localeCompare(b.slug),
  );
  return shareEntries;
}

export function findShareEntry(slug: string): ShareEntry | undefined {
  getShareEntries();
  return shareEntriesBySlug?.get(slug);
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character] ?? character,
  );
}

export function renderSharePage(
  entry: ShareEntry,
  options: RenderOptions = {},
): string {
  const { outcome } = entry;
  const title = escapeHtml(shareTitle(outcome));
  const description = escapeHtml(outcome.headline);
  const headline = escapeHtml(outcome.headline);
  const scriptSrc = options.scriptSrc ?? '../share.js';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#101a22" />
    <link rel="icon" type="image/svg+xml" href="../../favicon.svg" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Table Stakes" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <style>
${shareCss}
    </style>
    <script type="module" src="${scriptSrc}"></script>
  </head>
  <body>
    <main class="card grade-${outcome.grade}" id="share-card">
      <div class="eyebrow">
        TABLE STAKES · CEDAR &amp; SALT HOSPITALITY · THE WHARF
      </div>
      <div class="top">
        <div>
          <p class="archetype" id="share-archetype">${escapeHtml(outcome.archetype)}</p>
          <h1 id="share-headline">${headline}</h1>
        </div>
        <div class="badge">
          <span>WEEK</span>
          <strong id="share-grade">${outcome.grade}</strong>
          <span id="share-score">—</span>
        </div>
      </div>

      <p class="loading" id="share-loading" hidden></p>
      <noscript>
        <p class="notice">
          The full result needs JavaScript. You can still play your own week
          below.
        </p>
      </noscript>

      <div id="share-detail" hidden>
        <p class="demo" id="share-demo"></p>
        <div class="columns">
          <section>
            <h2>Recap</h2>
            <ul id="share-recap"></ul>
          </section>
          <section>
            <h2>What you learned</h2>
            <ul id="share-lessons"></ul>
          </section>
        </div>
      </div>

      <footer>
        <a class="play" href="../../">Play your own week</a>
        <span class="footnote">Table Stakes · a week in product</span>
      </footer>
    </main>
  </body>
</html>
`;
}

export function writeSharePages(distDir: string): number {
  const entries = getShareEntries();
  const outDir = join(distDir, 'share');
  mkdirSync(outDir, { recursive: true });

  for (const entry of entries) {
    const dir = join(outDir, entry.slug);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), renderSharePage(entry));
  }

  return entries.length;
}
