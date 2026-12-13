import { computeOutcome } from './score';
import type { GameState, Outcome } from './types';

/**
 * Bump this when the encoded share inputs or the result copy changes shape.
 * Old links stop resolving instead of pointing at a page whose summary no
 * longer matches the result the player saw.
 */
const SHARE_VERSION = 'v2';
const LEGACY_SHARE_VERSION = 'v1';

/** Every input `computeOutcome` reads. Keep this in sync with score.ts. */
export const SHARE_FLAG_KEYS = [
  'waitlist_fixed',
  'predictor_built',
  'predictor_spiked',
  'demo_data_safe',
  'legal_review',
  'legal_ignored',
  'no_guest_story',
  'portfolio_case',
  'host_story_ready',
  'fix_recommended',
  'demo_trick',
  'portfolio_suppressed',
  'ask_portfolio',
] as const;

export const SHARE_FACT_KEYS = [
  'buyer_real_need',
  'host_story',
  'eng_estimates',
  'data_dependency',
  'portfolio_insight',
  'portfolio_data',
  'host_scale',
  'roadmap_agreed',
  'buyer_reset',
  'buyer_date_pressure',
  'predictor_effort',
  'scope_limit',
  'demo_proof',
  'adoption_metric',
  'host_blame',
] as const;

export const SHARE_FRAMINGS = [
  'problem-first',
  'vision-first',
  'host-first',
] as const;

/** The v1 format carried fewer inputs. Old links resolve with defaults. */
const LEGACY_FLAG_KEYS = [
  'waitlist_fixed',
  'predictor_built',
  'predictor_spiked',
  'demo_data_safe',
  'legal_review',
  'legal_ignored',
  'portfolio_case',
] as const;

const LEGACY_FACT_KEYS = [
  'buyer_real_need',
  'host_story',
  'eng_estimates',
] as const;

const LEGACY_CHARS = 2;

const FRAMING_BITS = 2;
const SHARE_BITS =
  SHARE_FLAG_KEYS.length + SHARE_FACT_KEYS.length + FRAMING_BITS;
const SHARE_CHARS = Math.ceil(SHARE_BITS / 6);

const ALPHABET =
  '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';

export interface SharePayload {
  flags: Record<string, boolean>;
  facts: Record<string, boolean>;
  framing: string;
  /** True when the token came from the older v1 share format. */
  legacy?: boolean;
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

function encodeValue(value: number, chars: number): string {
  let encoded = '';
  for (let index = 0; index < chars; index += 1) {
    encoded = ALPHABET[value % 64] + encoded;
    value = Math.floor(value / 64);
  }
  return encoded;
}

function decodeValue(encoded: string): number | null {
  let value = 0;
  for (const character of encoded) {
    const digit = ALPHABET.indexOf(character);
    if (digit < 0) return null;
    value = value * 64 + digit;
  }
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
  return `${SHARE_VERSION}.${encodeValue(value, SHARE_CHARS)}`;
}

export function decodeShareToken(token: string): SharePayload | null {
  if (token.startsWith(`${SHARE_VERSION}.`)) {
    return decodeV2Token(token.slice(SHARE_VERSION.length + 1));
  }
  if (token.startsWith(`${LEGACY_SHARE_VERSION}.`)) {
    return decodeLegacyToken(token.slice(LEGACY_SHARE_VERSION.length + 1));
  }
  return null;
}

function decodeV2Token(encoded: string): SharePayload | null {
  if (encoded.length !== SHARE_CHARS) return null;

  const value = decodeValue(encoded);
  if (value === null) return null;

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

function decodeLegacyToken(encoded: string): SharePayload | null {
  if (encoded.length !== LEGACY_CHARS) return null;
  const value = decodeValue(encoded);
  if (value === null) return null;

  const framingIndex =
    value >> (LEGACY_FLAG_KEYS.length + LEGACY_FACT_KEYS.length);
  if (framingIndex >= SHARE_FRAMINGS.length) return null;

  const bits =
    value & ((1 << (LEGACY_FLAG_KEYS.length + LEGACY_FACT_KEYS.length)) - 1);
  const flags = Object.fromEntries(SHARE_FLAG_KEYS.map((key) => [key, false]));
  LEGACY_FLAG_KEYS.forEach((key, index) => {
    flags[key] = Boolean(bits & (1 << index));
  });

  const facts = Object.fromEntries(SHARE_FACT_KEYS.map((key) => [key, false]));
  LEGACY_FACT_KEYS.forEach((key, index) => {
    facts[key] = Boolean(bits & (1 << (LEGACY_FLAG_KEYS.length + index)));
  });

  return {
    flags,
    facts,
    framing: SHARE_FRAMINGS[framingIndex],
    legacy: true,
  };
}

function shareState(payload: SharePayload): GameState {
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
  const outcome = computeOutcome(shareState(payload), payload.framing);
  if (!payload.legacy) return outcome;
  return {
    ...outcome,
    retro: [
      'This result was made by an older build; the score and recap may differ from what you saw.',
      ...outcome.retro,
    ],
  };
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
