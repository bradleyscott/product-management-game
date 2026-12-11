import { describe, expect, it } from 'vitest';
import { createGame } from '../src/engine/game';
import type { GameState, Pending } from '../src/engine/types';
import { npcHighlights, speakerForState } from '../src/game/highlight';

function hub(overrides: Partial<GameState> = {}): GameState {
  return {
    ...createGame(1),
    phase: 'hub',
    danaBriefed: true,
    slotsLeft: 2,
    slotsTotal: 2,
    booked: [],
    ...overrides,
  };
}

const pending: Pending = {
  id: 'test',
  actor: 'nadia',
  speaker: 'Nadia',
  role: 'Customer Success',
  text: '',
  options: [],
};

describe('speakerForState', () => {
  it('selects Dana during the opening brief', () => {
    expect(speakerForState(hub({ phase: 'brief' }))).toBe('dana');
  });

  it('selects the actor in a conversation or response', () => {
    expect(speakerForState(hub({ phase: 'dialogue', pending }))).toBe('nadia');
    expect(
      speakerForState(
        hub({
          phase: 'response',
          response: {
            actor: 'priya',
            speaker: 'Priya',
            role: 'Engineering',
            text: '',
            debrief: buildDebrief(),
          },
        }),
      ),
    ).toBe('priya');
  });

  it('has no speaker in the office hub', () => {
    expect(speakerForState(hub())).toBeNull();
  });
});

describe('npcHighlights', () => {
  it('marks only Dana before the brief', () => {
    const highlights = npcHighlights(
      hub({ day: 1, danaBriefed: false, booked: [] }),
    );
    expect(highlights.get('dana')).toEqual({ tone: 'lead', marker: '!' });
    expect(highlights.get('nadia')).toBeUndefined();
  });

  it('marks the next booked person gold and the rest teal', () => {
    const highlights = npcHighlights(
      hub({ booked: ['nadia', 'priya'], slotsLeft: 2 }),
    );
    expect(highlights.get('nadia')).toEqual({ tone: 'lead', marker: '1' });
    expect(highlights.get('priya')).toEqual({ tone: 'later', marker: '2' });
  });

  it('marks completed conversations as done', () => {
    const highlights = npcHighlights(
      hub({ booked: ['nadia', 'priya'], slotsLeft: 1 }),
    );
    expect(highlights.get('nadia')).toEqual({ tone: 'done', marker: '' });
    expect(highlights.get('priya')).toEqual({ tone: 'lead', marker: '2' });
  });

  it('has no office markers outside the hub', () => {
    expect(npcHighlights(hub({ phase: 'work' })).size).toBe(0);
  });
});

function buildDebrief() {
  return { speaker: 'Priya', title: '', text: '', next: '' };
}
