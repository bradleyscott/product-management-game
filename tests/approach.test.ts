import { describe, expect, it } from 'vitest';
import { createGame } from '../src/engine/game';
import type { GameState } from '../src/engine/types';
import {
  conversationsDoneMessage,
  resolveApproach,
} from '../src/game/approach';

function hub(overrides: Partial<GameState> = {}): GameState {
  return {
    ...createGame(1),
    phase: 'hub',
    danaBriefed: true,
    slotsLeft: 2,
    booked: ['nadia', 'priya'],
    ...overrides,
  };
}

describe('resolveApproach', () => {
  it('does nothing outside the office hub', () => {
    expect(resolveApproach(hub({ phase: 'work' }), 'nadia')).toBeNull();
  });

  it('sends you to Dana for the opening brief', () => {
    expect(resolveApproach(hub({ danaBriefed: false }), 'dana')).toEqual({
      kind: 'brief',
    });
  });

  it('treats booked people as conversations and everyone else as small talk', () => {
    expect(resolveApproach(hub(), 'nadia')).toEqual({
      kind: 'talk',
      actor: 'nadia',
    });
    expect(resolveApproach(hub(), 'priya')).toEqual({
      kind: 'message',
      text: expect.any(String),
    });
  });

  it('explains that the day is spent instead of starting a conversation', () => {
    expect(resolveApproach(hub({ slotsLeft: 0 }), 'nadia')).toEqual({
      kind: 'message',
      text: 'The conversations are done. The board is next.',
    });
  });

  it('names the demo after the Wednesday conversation', () => {
    expect(
      resolveApproach(hub({ day: 3, slotsTotal: 1, slotsLeft: 0 }), 'nadia'),
    ).toEqual({
      kind: 'message',
      text: 'The conversations are done. Cedar & Salt is next.',
    });
  });

  it('keeps Dana as office chat after the brief', () => {
    expect(resolveApproach(hub(), 'dana')).toEqual({
      kind: 'message',
      text: expect.any(String),
    });
  });
});

describe('conversationsDoneMessage', () => {
  it('names the demo on the last day', () => {
    expect(conversationsDoneMessage(hub({ day: 3 }))).toContain(
      'Cedar & Salt is next',
    );
  });

  it('points at the board on earlier days', () => {
    expect(conversationsDoneMessage(hub({ day: 2 }))).toContain(
      'The board is next',
    );
  });
});
