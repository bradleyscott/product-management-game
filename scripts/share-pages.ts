import { mkdirSync, writeFileSync } from 'node:fs';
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
      :root {
        color-scheme: dark;
        --ink: #edf5f0;
        --muted: #a9beb8;
        --muted-2: #7f948f;
        --teal: #8fe0d0;
        --amber: #ffd36e;
        --coral: #ff92a3;
        --line: rgba(173, 204, 197, 0.18);
        --panel: rgba(20, 34, 43, 0.98);
      }

      * { box-sizing: border-box; }
      [hidden] { display: none !important; }

      body {
        margin: 0;
        min-height: 100vh;
        padding: 40px 20px 60px;
        display: flex;
        justify-content: center;
        align-items: flex-start;
        background:
          radial-gradient(circle at 18% 12%, rgba(127, 208, 194, 0.16), transparent 42%),
          radial-gradient(circle at 82% 8%, rgba(242, 193, 92, 0.1), transparent 38%),
          #060d11;
        color: var(--ink);
        font-family: 'Nunito', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif;
        font-size: 16px;
        line-height: 1.5;
      }

      .card {
        width: min(880px, 100%);
        padding: 32px;
        border: 1px solid rgba(127, 208, 194, 0.28);
        border-radius: 24px;
        background: var(--panel);
        box-shadow: 0 40px 120px rgba(0, 0, 0, 0.6);
      }

      .eyebrow {
        color: var(--muted-2);
        font-size: 9px;
        font-weight: 700;
        letter-spacing: 0.14em;
        text-transform: uppercase;
      }

      .top {
        display: flex;
        justify-content: space-between;
        gap: 24px;
        align-items: flex-start;
        margin-top: 8px;
      }

      .archetype {
        margin: 0;
        color: var(--amber);
        font-size: clamp(26px, 5vw, 32px);
        font-weight: 900;
        letter-spacing: -0.03em;
        line-height: 1.1;
      }

      h1 {
        max-width: 560px;
        margin: 7px 0 0;
        font-size: clamp(18px, 3vw, 21px);
        font-weight: 600;
        letter-spacing: -0.01em;
        line-height: 1.3;
      }

      .badge {
        flex: 0 0 108px;
        width: 108px;
        height: 108px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 1px;
        border: 1px solid rgba(127, 208, 194, 0.3);
        border-radius: 22px;
        background: rgba(127, 208, 194, 0.08);
      }

      .badge span {
        color: var(--muted);
        font-size: 8px;
        letter-spacing: 0.18em;
      }

      .badge strong {
        color: var(--teal);
        font-size: 44px;
        letter-spacing: -0.04em;
        line-height: 1;
      }

      .badge span:last-child {
        color: var(--ink);
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.06em;
      }

      .grade-S .badge strong { color: var(--amber); }
      .grade-B .badge strong { color: #9fc0d8; }
      .grade-C .badge strong { color: var(--coral); }
      .grade-D .badge strong { color: var(--muted); }

      .demo {
        margin: 22px 0;
        padding: 14px 16px;
        border-left: 3px solid var(--amber);
        border-radius: 0 10px 10px 0;
        background: rgba(255, 211, 110, 0.08);
        color: #fff6e0;
        font-size: 15px;
        line-height: 1.55;
      }

      .columns {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 24px;
        margin-top: 24px;
      }

      .columns h2 {
        margin: 0 0 7px;
        color: var(--muted-2);
        font-size: 9px;
        letter-spacing: 0.14em;
        text-transform: uppercase;
      }

      .columns ul {
        margin: 0;
        padding-left: 18px;
        color: var(--muted);
      }

      .columns li {
        margin: 0 0 6px;
        line-height: 1.45;
      }

      .loading,
      .notice {
        margin: 24px 0 0;
        color: var(--muted-2);
        font-size: 13px;
      }

      footer {
        display: flex;
        flex-wrap: wrap;
        gap: 14px;
        align-items: center;
        justify-content: space-between;
        margin-top: 30px;
        padding-top: 18px;
        border-top: 1px solid var(--line);
      }

      .play {
        display: inline-block;
        padding: 11px 18px;
        border: 1px solid var(--teal);
        border-radius: 10px;
        background: var(--teal);
        color: #10201f;
        font-size: 12px;
        font-weight: 800;
        text-decoration: none;
      }

      .play:hover { background: #93e0d2; }

      .footnote {
        color: var(--muted-2);
        font-size: 11px;
      }

      @media (max-width: 640px) {
        body { padding: 20px 14px 40px; }
        .card { padding: 22px; border-radius: 18px; }
        .top { gap: 14px; }
        .badge { flex-basis: 82px; width: 82px; height: 82px; border-radius: 18px; }
        .badge strong { font-size: 34px; }
        .columns { grid-template-columns: 1fr; gap: 20px; }
      }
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
