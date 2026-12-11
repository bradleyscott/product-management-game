import { ACTORS } from '../engine/content';
import type { ActorId, GameState } from '../engine/types';
import type { Ambience } from './OfficeScene';

export type StageTransition = 'sunset' | 'sunrise' | 'night';
export type InterludeTarget = ActorId | 'board' | 'meeting' | 'desk';

export interface StageFocus {
  target: { x: number; z: number; y?: number };
  zoom: number;
}

export function getStageFocus(state: GameState): StageFocus | null {
  const actorFocus = (actor: ActorId, zoom: number): StageFocus => {
    const spawn = ACTORS[actor].spawn;
    return { target: { x: spawn[0], y: 1.05, z: spawn[1] }, zoom };
  };

  if (state.phase === 'brief') {
    return { target: { x: 5.2, y: 1.05, z: 3.8 }, zoom: 2.5 };
  }
  if (state.phase === 'dialogue' && state.pending) {
    return actorFocus(state.pending.actor, 2.8);
  }
  if (state.phase === 'response' && state.response) {
    return actorFocus(state.response.actor, 2.8);
  }
  if (state.phase === 'debrief' && state.debrief?.actor) {
    return actorFocus(state.debrief.actor, 2.6);
  }
  if (state.phase === 'work') {
    return { target: { x: -9.4, y: 1.7, z: -1.1 }, zoom: 2.2 };
  }
  return null;
}

export function getStageCaption(state: GameState): string | null {
  switch (state.phase) {
    case 'brief':
      return 'THE MEETING NOOK · DANA';
    case 'hub':
      return 'THE OFFICE · WIDE';
    case 'dialogue':
      return state.pending
        ? `IN CONVERSATION · ${state.pending.speaker.toUpperCase()}`
        : 'IN CONVERSATION';
    case 'response':
      return state.response
        ? `IN CONVERSATION · ${state.response.speaker.toUpperCase()}`
        : 'IN CONVERSATION';
    case 'debrief':
      return 'AFTER THE CONVERSATION';
    case 'work':
      return 'THE BOARD · IN FOCUS';
    default:
      return null;
  }
}

export function isStagePhase(phase: GameState['phase']): boolean {
  return (
    phase === 'brief' ||
    phase === 'hub' ||
    phase === 'dialogue' ||
    phase === 'response' ||
    phase === 'debrief' ||
    phase === 'work'
  );
}

export function ambienceFor(
  phase: GameState['phase'],
  day: number,
  transition: StageTransition | null,
): Ambience {
  if (transition === 'sunset') return 'sunset';
  if (transition === 'night') return 'night';
  if (transition === 'sunrise') return 'sunrise';
  if (phase === 'brief') return 'morning';
  if (
    phase === 'recap' ||
    phase === 'arrival' ||
    phase === 'demo' ||
    day === 3
  ) {
    return 'sunset';
  }
  if (phase === 'ended') return 'night';
  return 'day';
}
