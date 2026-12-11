import {
  getCompletedBooked,
  getNextBooked,
  getPendingBooked,
  isDanaIntro,
} from '../engine/game';
import type { ActorId, GameState } from '../engine/types';

export type NpcTone = 'lead' | 'later' | 'done' | 'none';

export interface NpcHighlight {
  tone: NpcTone;
  marker: string;
}

/** Who the camera and the office should treat as the current speaker. */
export function speakerForState(state: GameState): ActorId | null {
  if (state.phase === 'brief') return 'dana';
  if (state.phase === 'dialogue') return state.pending?.actor ?? null;
  if (state.phase === 'response') return state.response?.actor ?? null;
  if (state.phase === 'debrief') return state.debrief?.actor ?? null;
  return null;
}

/**
 * The gold, teal and done markers on the office floor. Computed once per
 * state update so the scene loop does not re-derive the booking slices for
 * every person.
 */
export function npcHighlights(state: GameState): Map<ActorId, NpcHighlight> {
  const highlights = new Map<ActorId, NpcHighlight>();
  if (state.phase !== 'hub') return highlights;

  if (isDanaIntro(state)) {
    highlights.set('dana', { tone: 'lead', marker: '!' });
  }
  if (!state.danaBriefed) return highlights;

  const next = getNextBooked(state);
  if (next) {
    highlights.set(next, {
      tone: 'lead',
      marker: String(state.booked.indexOf(next) + 1),
    });
  }
  for (const actor of getPendingBooked(state)) {
    if (actor === next) continue;
    highlights.set(actor, {
      tone: 'later',
      marker: String(state.booked.indexOf(actor) + 1),
    });
  }
  for (const actor of getCompletedBooked(state)) {
    highlights.set(actor, { tone: 'done', marker: '' });
  }
  return highlights;
}
