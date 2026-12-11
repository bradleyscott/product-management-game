import { describe, expect, it } from 'vitest';
import { ACTORS } from '../src/engine/content';
import { createGame, performAction } from '../src/engine/game';
import type { GameState } from '../src/engine/types';
import {
  DEMO_GUESTS,
  demoGuestsVisibleInPhase,
  freshRunGuestOrder,
  resetDemoGuestPlacements,
  staffSpawnPlacements,
} from '../src/game/runReset';

const FIXED_SEED = 3016930636;

function endedGame(seed: number): GameState {
  return {
    ...createGame(seed),
    phase: 'ended',
    ended: true,
  };
}

describe('Play again reset', () => {
  it('leaves only Northlight staff visible in the office', () => {
    const occupants = [
      ...staffSpawnPlacements().map((placement) => ({
        id: placement.actor as string,
        kind: 'staff',
        visible: true,
      })),
      ...resetDemoGuestPlacements().map((guest) => ({
        id: guest.id,
        kind: 'guest',
        visible: guest.visible,
      })),
    ];

    expect(
      occupants
        .filter((occupant) => occupant.visible)
        .map((occupant) => occupant.id)
        .sort(),
    ).toEqual(Object.keys(ACTORS).sort());
    expect(
      occupants.filter(
        (occupant) =>
          occupant.visible &&
          (occupant.id === 'ops-director' || occupant.id === 'flagship-gm'),
      ),
    ).toEqual([]);
  });

  it('puts staff back at their fresh-run spawn points', () => {
    for (const placement of staffSpawnPlacements()) {
      const expected = ACTORS[placement.actor].spawn;
      expect({ x: placement.x, z: placement.z }).toEqual({
        x: expected[0],
        z: expected[1],
      });
    }
  });

  it('hides the demo visitors at their entry points after reset', () => {
    const reset = resetDemoGuestPlacements();

    expect(reset.map((guest) => guest.id)).toEqual(freshRunGuestOrder());
    for (const [index, guest] of DEMO_GUESTS.entries()) {
      expect(reset[index]).toEqual({
        id: guest.id,
        visible: false,
        labelVisible: false,
        walking: false,
        x: guest.from[0],
        z: guest.from[1],
      });
    }
  });

  it('shows the visitors only for their scheduled arrival and demo', () => {
    const phases: GameState['phase'][] = [
      'character',
      'company',
      'brief',
      'hub',
      'dialogue',
      'response',
      'debrief',
      'work',
      'recap',
      'arrival',
      'demo',
      'ended',
    ];

    expect(phases.filter(demoGuestsVisibleInPhase)).toEqual([
      'arrival',
      'demo',
    ]);
  });

  it('keeps the chosen character when the player starts again', () => {
    const previous = {
      ...endedGame(FIXED_SEED + 1),
      playerName: 'Tester',
      playerAvatar: 'sam',
    };

    const restarted = performAction(previous, {
      type: 'restart',
      seed: FIXED_SEED,
    });

    expect(restarted).toEqual(
      createGame(FIXED_SEED, { name: 'Tester', avatar: 'sam' }),
    );
    expect(restarted.phase).toBe('company');
    expect(restarted.playerName).toBe('Tester');
    expect(restarted.playerAvatar).toBe('sam');
  });

  it('keeps the post-reset visit order identical to a fresh run for a fixed seed', () => {
    expect(resetDemoGuestPlacements().map((guest) => guest.id)).toEqual(
      freshRunGuestOrder(),
    );
    expect(freshRunGuestOrder()).toEqual(['ops-director', 'flagship-gm']);
  });
});
