import { describe, expect, it } from 'vitest';
import { createGame } from '../src/engine/game';
import { computeOutcome } from '../src/engine/score';
import {
  appBaseHref,
  decodeShareToken,
  encodeShareToken,
  outcomeFromShareToken,
  previewSlug,
  sharePath,
  shareTitle,
  shareUrl,
} from '../src/engine/share';
import type { GameState } from '../src/engine/types';
import {
  findShareEntry,
  getShareEntries,
  renderSharePage,
} from '../scripts/share-pages';

function endedState(): GameState {
  const state = createGame(12345);
  state.flags = {
    ...state.flags,
    waitlist_fixed: true,
    demo_data_safe: true,
    legal_review: true,
    portfolio_case: true,
    host_story_ready: true,
  };
  state.facts = {
    ...state.facts,
    host_story: true,
    buyer_real_need: true,
  };
  state.framing = 'problem-first';
  state.outcome = computeOutcome(state, state.framing);
  return state;
}

describe('share result links', () => {
  it('encodes and decodes the choices behind a result', () => {
    const state = endedState();
    const token = encodeShareToken(state);
    expect(token).toMatch(/^v2\.[0-9a-zA-Z_-]{5}$/);
    if (!token) return;

    const payload = decodeShareToken(token);
    expect(payload).toMatchObject({ framing: 'problem-first' });
    expect(outcomeFromShareToken(token)).toEqual(state.outcome);
  });

  it('resolves an older v1 result link with a legacy note', () => {
    const payload = decodeShareToken('v1.I5');
    expect(payload?.legacy).toBe(true);
    expect(payload?.framing).toBe('host-first');
    const outcome = outcomeFromShareToken('v1.I5');
    expect(outcome).toBeTruthy();
    expect(outcome?.retro[0]).toContain('older build');
  });

  it('rejects malformed, outdated and out-of-range tokens', () => {
    expect(decodeShareToken('')).toBeNull();
    expect(decodeShareToken('v2.AA')).toBeNull();
    expect(decodeShareToken('v1.A')).toBeNull();
    expect(decodeShareToken('v2.AAAAAA')).toBeNull();
    expect(decodeShareToken('v2.!!!!!')).toBeNull();
    expect(decodeShareToken('v2._____')).toBeNull();
    expect(outcomeFromShareToken('nope')).toBeNull();
  });

  it('refuses to build a link without a known framing or outcome', () => {
    const state = endedState();
    expect(encodeShareToken({ ...state, framing: 'unknown' })).toBeNull();
    expect(sharePath({ ...state, framing: 'unknown' })).toBeNull();
    expect(sharePath({ ...state, outcome: undefined })).toBeNull();
    expect(
      shareUrl({ ...state, outcome: undefined }, 'https://example.com/'),
    ).toBeNull();
  });

  it('builds a readable path and a token for the full result', () => {
    const state = endedState();
    const outcome = state.outcome;
    expect(outcome).toBeTruthy();
    if (!outcome) return;

    const token = encodeShareToken(state);
    expect(previewSlug(outcome)).toBe('s-synthesizer');
    expect(sharePath(state)).toBe(`share/s-synthesizer/?r=${token}`);
    expect(shareTitle(outcome)).toBe(
      `Table Stakes — ${outcome.grade} · ${outcome.archetype}`,
    );
    expect(findShareEntry('s-synthesizer')?.outcome.grade).toBe('S');
  });

  it('uses the current deployment origin and path for share urls', () => {
    const state = endedState();
    const path = sharePath(state);
    expect(path).toBeTruthy();
    if (!path) return;

    expect(shareUrl(state, 'https://table-stakes.example/')).toBe(
      `https://table-stakes.example/${path}`,
    );
    expect(
      shareUrl(
        state,
        'https://bradleyscott.github.io/product-management-game/index.html?seed=4',
      ),
    ).toBe(`https://bradleyscott.github.io/product-management-game/${path}`);
    expect(
      shareUrl(state, 'https://example.com/games/table-stakes/?seed=4'),
    ).toBe(`https://example.com/games/table-stakes/${path}`);
    expect(shareUrl(state, 'https://example.com/games/table-stakes')).toBe(
      `https://example.com/games/table-stakes/${path}`,
    );
  });

  it('normalizes document urls to the app directory', () => {
    expect(appBaseHref('https://table-stakes.example/')).toBe(
      'https://table-stakes.example/',
    );
    expect(
      appBaseHref('https://example.com/games/table-stakes/index.html?seed=4'),
    ).toBe('https://example.com/games/table-stakes/');
    expect(appBaseHref('https://example.com/games/table-stakes?seed=4')).toBe(
      'https://example.com/games/table-stakes/',
    );
  });

  it('generates one unique preview page per grade and archetype', () => {
    const entries = getShareEntries();
    expect(entries.length).toBeGreaterThan(0);
    expect(new Set(entries.map((entry) => entry.slug)).size).toBe(
      entries.length,
    );

    for (const entry of entries) {
      expect(previewSlug(entry.outcome)).toBe(entry.slug);
      expect(findShareEntry(entry.slug)).toBe(entry);
    }
  });

  it('puts the preview result in the Open Graph and Twitter tags', () => {
    const entry = findShareEntry('s-synthesizer');
    expect(entry).toBeTruthy();
    if (!entry) return;

    const html = renderSharePage(entry);
    expect(html).toContain('property="og:title"');
    expect(html).toContain('property="og:description"');
    expect(html).toContain('name="twitter:card"');
    expect(html).toContain(shareTitle(entry.outcome));
    expect(html).toContain(entry.outcome.headline);
    expect(html).toContain('id="share-detail"');
    expect(html).toContain('src="../share.js"');
  });

  it('uses the dev entry for the dev preview shell', () => {
    const entry = findShareEntry('s-synthesizer');
    expect(entry).toBeTruthy();
    if (!entry) return;

    expect(
      renderSharePage(entry, { scriptSrc: '/src/share-page.ts' }),
    ).toContain('src="/src/share-page.ts"');
  });

  it('escapes result copy before rendering it', () => {
    const entry = findShareEntry('s-synthesizer');
    expect(entry).toBeTruthy();
    if (!entry) return;

    const html = renderSharePage({
      ...entry,
      outcome: {
        ...entry.outcome,
        headline: '<script>alert("x")</script>',
      },
    });
    expect(html).not.toContain('<script>alert("x")</script>');
    expect(html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
  });
});
