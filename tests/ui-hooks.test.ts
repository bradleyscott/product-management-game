import { describe, expect, it } from 'vitest';
import { hasModifier, isTypingTarget } from '../src/ui/useSurfaceKeys';

function keyEvent(
  init: Omit<Partial<KeyboardEvent>, 'target'> & { target?: unknown } = {},
): KeyboardEvent {
  return {
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    ...init,
  } as KeyboardEvent;
}

describe('surface keyboard helpers', () => {
  it('ignores keys typed into form controls', () => {
    expect(isTypingTarget(keyEvent({ target: { tagName: 'INPUT' } }))).toBe(
      true,
    );
    expect(isTypingTarget(keyEvent({ target: { tagName: 'TEXTAREA' } }))).toBe(
      true,
    );
    expect(
      isTypingTarget(keyEvent({ target: { isContentEditable: true } })),
    ).toBe(true);
  });

  it('allows keys from the page and from buttons', () => {
    expect(isTypingTarget(keyEvent({ target: { tagName: 'BUTTON' } }))).toBe(
      false,
    );
    expect(isTypingTarget(keyEvent({ target: null }))).toBe(false);
  });

  it('detects browser modifier combinations', () => {
    expect(hasModifier(keyEvent({ ctrlKey: true }))).toBe(true);
    expect(hasModifier(keyEvent({ metaKey: true }))).toBe(true);
    expect(hasModifier(keyEvent({ altKey: true }))).toBe(true);
    expect(hasModifier(keyEvent())).toBe(false);
  });
});
