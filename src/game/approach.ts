import { getNextBooked, getSmallTalkLine } from '../engine/game';
import type { ActorId, GameState } from '../engine/types';

export type Approach =
  | { kind: 'brief' }
  | { kind: 'talk'; actor: ActorId }
  | { kind: 'message'; text: string };

/**
 * What approaching a person means right now. The office and the plan strip
 * both go through this so they cannot drift apart.
 */
export function resolveApproach(
  state: GameState,
  actor: ActorId,
): Approach | null {
  if (state.phase !== 'hub') return null;
  if (!state.danaBriefed) {
    return actor === 'dana'
      ? { kind: 'brief' }
      : { kind: 'message', text: getSmallTalkLine(state, actor) };
  }
  if (actor === 'dana') {
    return { kind: 'message', text: getSmallTalkLine(state, actor) };
  }
  if (state.slotsLeft <= 0) {
    return {
      kind: 'message',
      text: 'No conversations left today. The board is next.',
    };
  }
  if (getNextBooked(state) !== actor) {
    return { kind: 'message', text: getSmallTalkLine(state, actor) };
  }
  return { kind: 'talk', actor };
}

export function conversationsDoneMessage(state: GameState): string {
  return state.day === 3
    ? 'The conversations are done. Cedar & Salt is next.'
    : 'The conversations are done. The board is next.';
}
