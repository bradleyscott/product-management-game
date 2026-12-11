import { computeOutcome } from './score';
import type { GameState, Outcome } from './types';

/**
 * Bump this when the encoded share inputs or the result copy changes shape.
 * Old links stop resolving instead of pointing at a page whose summary no
 * longer matches the result the player saw.
 */
const SHARE_VERSION = 'v1';

/** Every input `computeOutcome` reads. Keep this in sync with score.ts. */
export const SHARE_FLAG_KEYS = [
  'waitlist_fixed',
  'predictor_built',
  'predictor_spiked',
  'demo_data_safe',
  'legal_review',
  'legal_ignored',
  'portfolio_case',
] as const;

export const SHARE_FACT_KEYS = [
  'buyer_real_need',
  'host_story',
  'eng_estimates',
] as const;

export const SHARE_FRAMINGS = [
  'problem-first',
  'vision-first',
  'host-first',
] as const;

const ALPHABET =
  '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';

export interface SharePayload {
  flags: Record<string, boolean>;
  facts: Record<string, boolean>;
  framing: string;
}

function inputBits(
  flags: Record<string, boolean | number | string>,
  facts: Record<string, boolean>,
): number {
  let value = 0;
  SHARE_FLAG_KEYS.forEach((key, index) => {
    if (flags[key]) value |= 1 << index;
  });
  SHARE_FACT_KEYS.forEach((key, index) => {
    if (facts[key]) value |= 1 << (SHARE_FLAG_KEYS.length + index);
  });
  return value;
}

export function encodeShareToken(state: GameState): string | null {
  const framingIndex = SHARE_FRAMINGS.indexOf(
    state.framing as (typeof SHARE_FRAMINGS)[number],
  );
  if (framingIndex < 0) return null;

  const value =
    inputBits(state.flags, state.facts) |
    (framingIndex << (SHARE_FLAG_KEYS.length + SHARE_FACT_KEYS.length));
  return `${SHARE_VERSION}.${ALPHABET[value >> 6]}${ALPHABET[value & 63]}`;
}

export function decodeShareToken(token: string): SharePayload | null {
  const prefix = `${SHARE_VERSION}.`;
  if (!token.startsWith(prefix)) return null;

  const encoded = token.slice(prefix.length);
  if (encoded.length !== 2) return null;

  const high = ALPHABET.indexOf(encoded[0]);
  const low = ALPHABET.indexOf(encoded[1]);
  if (high < 0 || low < 0) return null;

  const value = (high << 6) | low;
  const framingIndex =
    value >> (SHARE_FLAG_KEYS.length + SHARE_FACT_KEYS.length);
  if (framingIndex >= SHARE_FRAMINGS.length) return null;

  const bits =
    value & ((1 << (SHARE_FLAG_KEYS.length + SHARE_FACT_KEYS.length)) - 1);
  const flags: Record<string, boolean> = {};
  SHARE_FLAG_KEYS.forEach((key, index) => {
    flags[key] = Boolean(bits & (1 << index));
  });

  const facts: Record<string, boolean> = {};
  SHARE_FACT_KEYS.forEach((key, index) => {
    facts[key] = Boolean(bits & (1 << (SHARE_FLAG_KEYS.length + index)));
  });

  return { flags, facts, framing: SHARE_FRAMINGS[framingIndex] };
}

export function shareState(payload: SharePayload): GameState {
  return {
    seed: 0,
    playerName: '',
    playerAvatar: 'alex',
    day: 3,
    phase: 'ended',
    slotsLeft: 0,
    slotsTotal: 0,
    facts: payload.facts,
    factsLearned: Object.keys(payload.facts),
    flags: payload.flags,
    booked: [],
    danaBriefed: true,
    talked: {},
    pending: null,
    response: null,
    debrief: null,
    recap: null,
    workProgress: {},
    workDone: [],
    dayFacts: [],
    briefing: '',
    framing: payload.framing,
    log: [],
    nextLogId: 1,
    ended: true,
  };
}

export function outcomeFromSharePayload(payload: SharePayload): Outcome {
  return computeOutcome(shareState(payload), payload.framing);
}

export function outcomeFromShareToken(token: string): Outcome | null {
  const payload = decodeShareToken(token);
  return payload ? outcomeFromSharePayload(payload) : null;
}

/**
 * The preview only needs grade, archetype and headline. The numeric score and
 * the full recap are loaded from the token when the page is visited.
 */
export function previewSlug(outcome: Outcome): string {
  const archetype = outcome.archetype
    .replace(/^The\s+/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${outcome.grade.toLowerCase()}-${archetype || 'result'}`;
}

export function sharePath(state: GameState): string | null {
  if (!state.outcome) return null;
  const token = encodeShareToken(state);
  if (!token) return null;
  return `share/${previewSlug(state.outcome)}/?r=${token}`;
}

/**
 * Resolve the app directory from the current document URL. This keeps share
 * links on whatever origin and path the game is deployed under, including a
 * custom domain or a GitHub Pages project subpath.
 */
export function appBaseHref(currentHref: string): string {
  const url = new URL(currentHref);
  const lastSegment = url.pathname.split('/').pop() ?? '';
  if (!url.pathname.endsWith('/') && !lastSegment.includes('.')) {
    url.pathname += '/';
  } else if (!url.pathname.endsWith('/')) {
    url.pathname = url.pathname.slice(0, url.pathname.lastIndexOf('/') + 1);
  }
  url.search = '';
  url.hash = '';
  return url.href;
}

export function shareUrl(state: GameState, baseHref: string): string | null {
  const path = sharePath(state);
  if (!path) return null;
  return new URL(path, appBaseHref(baseHref)).href;
}

export function shareTitle(outcome: Outcome): string {
  return `Table Stakes — ${outcome.grade} · ${outcome.archetype}`;
}
