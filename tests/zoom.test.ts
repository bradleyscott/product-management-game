import { describe, expect, it } from 'vitest';
import {
  actionResetsUserZoom,
  anchoredFocusAtNdc,
  clampUserZoom,
  clientToNdc,
  FOLLOW_CAMERA_OFFSET,
  FOLLOW_VIEW,
  groundPointAtNdc,
  isPlainWheelZoom,
  nextUserZoom,
  pinchUserZoom,
  projectToNdc,
  resetUserZoomState,
  stageCameraBasis,
  TouchPinchTracker,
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

describe('touch pinch zoom', () => {
  it('tracks a single touch without producing a pinch', () => {
    const tracker = new TouchPinchTracker();
    expect(tracker.add(1, { x: 10, y: 10 })).toBeNull();
    expect(tracker.move(1, { x: 30, y: 40 })).toBeNull();
    expect(tracker.active).toBe(false);
    expect(tracker.count).toBe(1);
  });

  it('reports distance and midpoint for two touches', () => {
    const tracker = new TouchPinchTracker();
    tracker.add(1, { x: 100, y: 200 });
    const contact = tracker.add(2, { x: 200, y: 200 });
    expect(contact).toEqual({
      distance: 100,
      midpoint: { x: 150, y: 200 },
    });
    expect(tracker.active).toBe(true);
  });

  it('stops being a pinch when one finger lifts', () => {
    const tracker = new TouchPinchTracker();
    tracker.add(1, { x: 100, y: 200 });
    tracker.add(2, { x: 200, y: 200 });
    tracker.remove(2);
    expect(tracker.active).toBe(false);
    expect(tracker.move(1, { x: 180, y: 200 })).toBeNull();
  });

  it('clears every tracked contact', () => {
    const tracker = new TouchPinchTracker();
    tracker.add(1, { x: 100, y: 200 });
    tracker.add(2, { x: 200, y: 200 });
    expect(tracker.current()).not.toBeNull();
    tracker.clear();
    expect(tracker.active).toBe(false);
    expect(tracker.count).toBe(0);
    expect(tracker.current()).toBeNull();
  });

  it('scales the zoom by the change in finger separation', () => {
    expect(pinchUserZoom(1, 100, 200)).toBe(2);
    expect(pinchUserZoom(2, 200, 100)).toBe(1);
    expect(pinchUserZoom(2, 100, 1000)).toBe(USER_ZOOM_MAX);
    expect(pinchUserZoom(1, 1000, 100)).toBe(USER_ZOOM_MIN);
  });

  it('leaves the zoom alone for invalid or unchanged distances', () => {
    expect(pinchUserZoom(1.6, 100, 100)).toBe(1.6);
    expect(pinchUserZoom(1.6, 0, 100)).toBe(1.6);
    expect(pinchUserZoom(1.6, 100, 0)).toBe(1.6);
    expect(pinchUserZoom(1.6, Number.NaN, 100)).toBe(1.6);
  });

  it('converts the pinch midpoint into canvas coordinates', () => {
    const rect = { left: 10, top: 20, width: 200, height: 100 };
    expect(clientToNdc({ x: 110, y: 70 }, rect)).toEqual({ x: 0, y: 0 });
    expect(clientToNdc({ x: 10, y: 20 }, rect)).toEqual({ x: -1, y: 1 });
    expect(clientToNdc({ x: 210, y: 120 }, rect)).toEqual({ x: 1, y: -1 });
    expect(clientToNdc({ x: 0, y: 0 }, { ...rect, width: 0 })).toBeNull();
  });

  it('keeps the midpoint anchored in the mobile follow camera', () => {
    const basis = stageCameraBasis(FOLLOW_CAMERA_OFFSET);
    const followFocus = { x: 1, y: 1, z: -2 };
    const aspect = 0.5;
    const viewBefore = FOLLOW_VIEW;
    const viewAfter = FOLLOW_VIEW / 1.8;
    const midpoint = { x: 0.3, y: -0.4 };
    const before = groundPointAtNdc(
      midpoint,
      viewBefore,
      aspect,
      followFocus,
      basis,
    );
    const anchored = anchoredFocusAtNdc(
      followFocus,
      midpoint,
      viewBefore,
      viewAfter,
      aspect,
      basis,
    );
    const after = groundPointAtNdc(
      midpoint,
      viewAfter,
      aspect,
      anchored,
      basis,
    );
    expect(before).not.toBeNull();
    expect(after).not.toBeNull();
    if (!before || !after) return;

    expect(after.x).toBeCloseTo(before.x, 8);
    expect(after.z).toBeCloseTo(before.z, 8);
    const projected = projectToNdc(before, anchored, viewAfter, aspect, basis);
    expect(projected.x).toBeCloseTo(midpoint.x, 8);
    expect(projected.y).toBeCloseTo(midpoint.y, 8);
  });
});
