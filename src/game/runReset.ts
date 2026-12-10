import { ACTORS, type HairStyle, type Outfit } from '../engine/content';
import type { ActorId, GameState } from '../engine/types';

export interface DemoGuestLook {
  bodyColor: string;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  build?: number;
  glasses?: boolean;
  skirt?: boolean;
  outfit?: Outfit;
}

export interface DemoGuestDefinition {
  id: string;
  name: string;
  role: string;
  look: DemoGuestLook;
  from: readonly [number, number];
  seat: readonly [number, number];
  speed: number;
}

/**
 * The Cedar & Salt visitors named on the arrival card. This is the single
 * source of truth for both the fresh-run scene and the "Play again" reset, so
 * the visitor order cannot drift between runs.
 */
export const DEMO_GUESTS: readonly DemoGuestDefinition[] = [
  {
    id: 'ops-director',
    look: {
      bodyColor: '#718a94',
      skin: '#c08a66',
      hair: '#3a2a22',
      hairStyle: 'short',
      build: 1.02,
      glasses: true,
      outfit: 'blazer',
    },
    name: 'OPS DIRECTOR',
    role: 'CEDAR & SALT',
    from: [2.2, 1.1],
    seat: [2.92, 4.1],
    speed: 4.2,
  },
  {
    id: 'flagship-gm',
    look: {
      bodyColor: '#b9744f',
      skin: '#d2a17c',
      hair: '#2b1d18',
      hairStyle: 'bob',
      build: 0.96,
      skirt: true,
      outfit: 'blazer',
    },
    name: 'FLAGSHIP GM',
    role: 'THE WHARF',
    from: [7.9, 2.8],
    seat: [5.2, 2.72],
    speed: 4.2,
  },
];

export interface StaffSpawn {
  actor: ActorId;
  x: number;
  z: number;
}

/** Northlight staff positions at the start of a fresh run. */
export function staffSpawnPlacements(): StaffSpawn[] {
  return (Object.keys(ACTORS) as ActorId[]).map((actor) => ({
    actor,
    x: ACTORS[actor].spawn[0],
    z: ACTORS[actor].spawn[1],
  }));
}

export interface DemoGuestReset {
  id: string;
  visible: boolean;
  labelVisible: boolean;
  walking: boolean;
  x: number;
  z: number;
}

/**
 * The visitors' state after a reset: hidden at their entry points, with no
 * walk in progress. The order matches a fresh run because both read
 * DEMO_GUESTS.
 */
export function resetDemoGuestPlacements(): DemoGuestReset[] {
  return DEMO_GUESTS.map((guest) => ({
    id: guest.id,
    visible: false,
    labelVisible: false,
    walking: false,
    x: guest.from[0],
    z: guest.from[1],
  }));
}

/** The demo visitor arrival order for a fresh run. */
export function freshRunGuestOrder(): string[] {
  return DEMO_GUESTS.map((guest) => guest.id);
}

/** Visitors belong in the room only for the arrival card and the demo itself. */
export function demoGuestsVisibleInPhase(phase: GameState['phase']): boolean {
  return phase === 'arrival' || phase === 'demo';
}
