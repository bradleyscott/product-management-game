import { describe, expect, it } from 'vitest';
import {
  actionResetsUserZoom,
  anchoredFocusAtNdc,
  clampUserZoom,
  groundPointAtNdc,
  isPlainWheelZoom,
  nextUserZoom,
  projectToNdc,
  resetUserZoomState,
  stageCameraBasis,
  USER_ZOOM_MAX,
  USER_ZOOM_MIN,
} from '../src/game/zoom';

const focus = { x: 0, y: 1.1, z: 0 };

describe('user scene zoom', () => {
  it('clamps the zoom to the full-office framing and the chosen maximum', () => {
    expect(clampUserZoom(0.4)).toBe(USER_ZOOM_MIN);
    expect(clampUserZoom(9)).toBe(USER_ZOOM_MAX);
    expect(clampUserZoom(Number.NaN)).toBe(USER_ZOOM_MIN);
    expect(USER_ZOOM_MAX).toBeGreaterThanOrEqual(2.2);
    expect(USER_ZOOM_MAX).toBeLessThanOrEqual(2.5);
  });

  it('zooms in on wheel up and out on wheel down within the clamp', () => {
    expect(nextUserZoom(1, -100)).toBeGreaterThan(1);
    expect(nextUserZoom(2, 100)).toBeLessThan(2);
    expect(nextUserZoom(1, 10_000)).toBe(USER_ZOOM_MIN);
    expect(nextUserZoom(1, -10_000)).toBe(USER_ZOOM_MAX);
    expect(nextUserZoom(1, 0)).toBe(1);
  });

  it('handles line and page wheel deltas as well as pixels', () => {
    expect(nextUserZoom(1, -3, 1)).toBeGreaterThan(nextUserZoom(1, -3, 0));
    expect(nextUserZoom(1, -1, 2)).toBeGreaterThan(nextUserZoom(1, -1, 1));
  });

  it('ignores every modifier wheel gesture, including Ctrl+wheel', () => {
    const plain = {
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      shiftKey: false,
    };
    expect(isPlainWheelZoom(plain)).toBe(true);
    expect(isPlainWheelZoom({ ...plain, ctrlKey: true })).toBe(false);
    expect(isPlainWheelZoom({ ...plain, metaKey: true })).toBe(false);
    expect(isPlainWheelZoom({ ...plain, altKey: true })).toBe(false);
    expect(isPlainWheelZoom({ ...plain, shiftKey: true })).toBe(false);
  });

  it('keeps the floor point under the cursor fixed while zooming', () => {
    const basis = stageCameraBasis();
    const aspect = 1.4;
    const viewBefore = 22;
    const viewAfter = 22 / 1.6;
    const cursor = { x: 0.42, y: -0.27 };
    const before = groundPointAtNdc(cursor, viewBefore, aspect, focus, basis);
    expect(before).not.toBeNull();

    const anchored = anchoredFocusAtNdc(
      focus,
      cursor,
      viewBefore,
      viewAfter,
      aspect,
      basis,
    );
    const after = groundPointAtNdc(cursor, viewAfter, aspect, anchored, basis);
    expect(after).not.toBeNull();
    if (!before || !after) return;

    expect(after.x).toBeCloseTo(before.x, 8);
    expect(after.z).toBeCloseTo(before.z, 8);
    const projected = projectToNdc(before, anchored, viewAfter, aspect, basis);
    expect(projected.x).toBeCloseTo(cursor.x, 8);
    expect(projected.y).toBeCloseTo(cursor.y, 8);
  });

  it('does not pan when the cursor is at the centre', () => {
    const basis = stageCameraBasis();
    const anchored = anchoredFocusAtNdc(
      focus,
      { x: 0, y: 0 },
      22,
      14,
      1.4,
      basis,
    );
    expect(anchored.x).toBeCloseTo(focus.x, 8);
    expect(anchored.z).toBeCloseTo(focus.z, 8);
  });

  it('resets to the starting framing with no pan', () => {
    expect(resetUserZoomState()).toEqual({
      zoom: USER_ZOOM_MIN,
      focus: null,
    });
  });

  it('resets on movement and turn-advancing actions only', () => {
    expect(actionResetsUserZoom({ type: 'talk' })).toBe(true);
    expect(actionResetsUserZoom({ type: 'goToWork' })).toBe(true);
    expect(actionResetsUserZoom({ type: 'chooseFocus' })).toBe(true);
    expect(actionResetsUserZoom({ type: 'nextDay' })).toBe(true);
    expect(actionResetsUserZoom({ type: 'scheduleConversations' })).toBe(false);
    expect(actionResetsUserZoom({ type: 'chooseCharacter' })).toBe(false);
  });
});
