/**
 * Desktop scene zoom maths. The scene is an orthographic, isometric camera, so
 * the zoom and cursor-anchor calculations are pure geometry and can be tested
 * without WebGL or a DOM. OfficeScene applies the results to its three.js
 * camera.
 */

import type { Action } from '../engine/types';

export const USER_ZOOM_MIN = 1;
/** Chosen visually: close enough to the conversation framing without leaving
 * the office framing. */
export const USER_ZOOM_MAX = 2.5;
const WHEEL_ZOOM_SENSITIVITY = 0.0015;
const LINE_DELTA = 16;
const PAGE_DELTA = 400;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface UserZoomState {
  zoom: number;
  focus: { x: number; z: number } | null;
}

export const DEFAULT_USER_ZOOM: UserZoomState = {
  zoom: USER_ZOOM_MIN,
  focus: null,
};

export function clampUserZoom(value: number): number {
  if (!Number.isFinite(value)) return USER_ZOOM_MIN;
  return Math.min(USER_ZOOM_MAX, Math.max(USER_ZOOM_MIN, value));
}

/**
 * Modifier wheel gestures keep their browser meaning. In particular Ctrl+wheel
 * (and trackpad pinch, which arrives as Ctrl+wheel) must stay browser zoom.
 */
export function isPlainWheelZoom(
  event: Pick<WheelEvent, 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>,
): boolean {
  return !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;
}

export function nextUserZoom(
  current: number,
  deltaY: number,
  deltaMode = 0,
): number {
  const scale = deltaMode === 1 ? LINE_DELTA : deltaMode === 2 ? PAGE_DELTA : 1;
  const delta = deltaY * scale;
  if (!Number.isFinite(delta) || delta === 0) return clampUserZoom(current);
  // Wheel up (negative deltaY) zooms in; wheel down zooms out. Exponential
  // steps keep the feel the same at every zoom level.
  return clampUserZoom(current * Math.exp(-delta * WHEEL_ZOOM_SENSITIVITY));
}

export function resetUserZoomState(): UserZoomState {
  return { ...DEFAULT_USER_ZOOM };
}

const RESET_ACTION_TYPES = new Set<Action['type']>([
  'start',
  'talk',
  'option',
  'finishResponse',
  'leave',
  'continueAfterDebrief',
  'goToWork',
  'chooseFocus',
  'nextDay',
  'startDemo',
  'enterDemo',
  'chooseFraming',
  'restart',
]);

/**
 * Selecting an action that moves the player or advances the turn returns the
 * camera to the starting framing. Booking conversations and setup screens do
 * not, so the view stays put while the player reads and plans.
 */
export function actionResetsUserZoom(action: Pick<Action, 'type'>): boolean {
  return RESET_ACTION_TYPES.has(action.type);
}

export interface StageCameraBasis {
  /** Camera-space right in world coordinates. */
  right: Vec3;
  /** Camera-space up in world coordinates. */
  up: Vec3;
  /** Direction the camera looks, in world coordinates. */
  forward: Vec3;
}

export const STAGE_CAMERA_OFFSET: Vec3 = { x: 13.5, y: 10.4, z: 13.5 };

function normalize(v: Vec3): Vec3 {
  const length = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / length, y: v.y / length, z: v.z / length };
}

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

/** The stage camera always sits at this offset from its look-at target. */
export function stageCameraBasis(
  offset: Vec3 = STAGE_CAMERA_OFFSET,
): StageCameraBasis {
  const eyeDirection = normalize(offset);
  const right = normalize(cross({ x: 0, y: 1, z: 0 }, eyeDirection));
  return {
    right,
    up: normalize(cross(eyeDirection, right)),
    forward: { x: -eyeDirection.x, y: -eyeDirection.y, z: -eyeDirection.z },
  };
}

export interface NdcPoint {
  x: number;
  y: number;
}

/**
 * Project a world point into the stage camera's normalised device coordinates.
 * The focus is the camera lookup target and `view` is the orthographic view
 * height.
 */
export function projectToNdc(
  point: Vec3,
  focus: Vec3,
  view: number,
  aspect: number,
  basis: StageCameraBasis,
): NdcPoint {
  const rel = {
    x: point.x - focus.x,
    y: point.y - focus.y,
    z: point.z - focus.z,
  };
  return {
    x: (2 * dot(rel, basis.right)) / (view * aspect),
    y: (2 * dot(rel, basis.up)) / view,
  };
}

/**
 * The point on the office floor (y = 0) under a cursor position. This is the
 * point the wheel zoom anchors on.
 */
export function groundPointAtNdc(
  ndc: NdcPoint,
  view: number,
  aspect: number,
  focus: Vec3,
  basis: StageCameraBasis,
): Vec3 | null {
  if (Math.abs(basis.forward.y) < 1e-6) return null;
  const cx = (ndc.x * view * aspect) / 2;
  const cy = (ndc.y * view) / 2;
  const depth = (-focus.y - cy * basis.up.y) / basis.forward.y;
  return {
    x: focus.x + cx * basis.right.x + cy * basis.up.x + depth * basis.forward.x,
    y: 0,
    z: focus.z + cx * basis.right.z + cy * basis.up.z + depth * basis.forward.z,
  };
}

/**
 * Adjust a look-at focus so the floor point under the cursor stays under the
 * cursor after the orthographic view height changes. Translating the focus
 * horizontally translates the whole orthographic view, so the correction is
 * the difference between the floor point before and after the view change.
 */
export function anchoredFocusAtNdc(
  focus: Vec3,
  ndc: NdcPoint,
  viewBefore: number,
  viewAfter: number,
  aspect: number,
  basis: StageCameraBasis,
): Vec3 {
  const before = groundPointAtNdc(ndc, viewBefore, aspect, focus, basis);
  const after = groundPointAtNdc(ndc, viewAfter, aspect, focus, basis);
  if (!before || !after) return focus;
  return {
    x: focus.x + before.x - after.x,
    y: focus.y,
    z: focus.z + before.z - after.z,
  };
}
