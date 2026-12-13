import { describe, expect, it } from 'vitest';
import { ambienceFor } from '../src/game/stage';

describe('ambienceFor', () => {
  it('keeps ordinary work in the neutral day grade', () => {
    expect(ambienceFor('hub', null)).toBe('day');
    expect(ambienceFor('work', null)).toBe('day');
  });

  it('warms only when the demo room takes over', () => {
    expect(ambienceFor('arrival', null)).toBe('sunset');
    expect(ambienceFor('demo', null)).toBe('sunset');
  });

  it('keeps the morning, recap and ending grades', () => {
    expect(ambienceFor('brief', null)).toBe('morning');
    expect(ambienceFor('recap', null)).toBe('sunset');
    expect(ambienceFor('ended', null)).toBe('night');
  });

  it('lets an explicit transition win', () => {
    expect(ambienceFor('hub', 'night')).toBe('night');
    expect(ambienceFor('hub', 'sunrise')).toBe('sunrise');
  });
});
