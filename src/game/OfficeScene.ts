import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  CSS2DObject,
  CSS2DRenderer,
} from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import {
  ACTORS,
  PLAYER_PORTRAIT,
  type HairStyle,
  type Outfit,
} from '../engine/content';
import {
  getCompletedBooked,
  getNextBooked,
  getPendingBooked,
  isDanaIntro,
} from '../engine/game';
import type { ActorId, GameState } from '../engine/types';
import {
  DEMO_GUESTS,
  demoGuestsVisibleInPhase,
  resetDemoGuestPlacements,
  staffSpawnPlacements,
} from './runReset';
import {
  anchoredFocusAtNdc,
  clientToNdc,
  FOLLOW_CAMERA_OFFSET,
  FOLLOW_VIEW,
  isPlainWheelZoom,
  nextUserZoom,
  pinchUserZoom,
  resetUserZoomState,
  stageCameraBasis,
  TouchPinchTracker,
  USER_ZOOM_MIN,
  type PinchContact,
} from './zoom';

export type Ambience = 'morning' | 'day' | 'sunset' | 'night' | 'sunrise';

/** A nearby interaction hint. `key` is the keyboard shortcut, or null on touch. */
export interface InteractPrompt {
  key: string | null;
  label: string;
}

export interface SceneCallbacks {
  onTalk: (actor: ActorId) => void;
  onBoard: () => void;
  onDesk: () => void;
  onCoffee: () => void;
  onPrompt: (prompt: InteractPrompt | null) => void;
}

interface WalkMotion {
  target: THREE.Vector3;
  speed: number;
  walkPhase: number;
}

interface NpcView {
  actor: ActorId;
  group: THREE.Group;
  baseY: number;
  phase: number;
  label: HTMLDivElement;
  mood: HTMLDivElement;
  moodObj: CSS2DObject;
  ring: THREE.Mesh;
  talkable: boolean;
  tone: 'lead' | 'later' | 'done' | 'none';
  walk: WalkMotion | null;
}

/**
 * The Cedar & Salt visitors on the arrival card have no office desks and no
 * conversations. They exist only so the demo room looks like the room the
 * card describes: they walk in, take a place at the table, and stay there.
 */
interface DemoGuest {
  id: string;
  group: THREE.Group;
  label: HTMLDivElement;
  seat: THREE.Vector3;
  speed: number;
  phase: number;
  walk: WalkMotion | null;
}

interface Obstacle {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

type Nearby =
  | { kind: 'talk'; actor: ActorId }
  | { kind: 'board' }
  | { kind: 'coffee' }
  | { kind: 'desk' };

type PendingAction =
  | { kind: 'talk'; actor: ActorId }
  | { kind: 'board' }
  | { kind: 'coffee' }
  | { kind: 'desk' };

const PLAYER_COLOR = PLAYER_PORTRAIT.color;
const PLAYER_SKIN = PLAYER_PORTRAIT.skin;
const PLAYER_HAIR = PLAYER_PORTRAIT.hair;
const BOUNDS = { minX: -8.6, maxX: 8.6, minZ: -5.6, maxZ: 5.6 };

function mat(color: string, opts: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.85,
    metalness: 0.02,
    ...opts,
  });
}

function box(
  w: number,
  h: number,
  d: number,
  color: string,
  x = 0,
  y = 0,
  z = 0,
) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function tint(color: string, lightness: number) {
  const c = new THREE.Color(color);
  c.offsetHSL(0, 0, lightness);
  return `#${c.getHexString()}`;
}

/** A soft-edged block. Upholstery should not look like the office's boxes. */
function upholstery(
  w: number,
  h: number,
  d: number,
  radius: number,
  color: string,
) {
  const mesh = new THREE.Mesh(
    new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 2, h / 2, d / 2)),
    mat(color),
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * A classic task chair: five-star base, gas lift, cushioned seat, padded back
 * on a spine and loop arms. The chair faces the desk (-z), so the isometric
 * camera sees the back and one arm.
 */
function makeTaskChair(color: string) {
  const chair = new THREE.Group();
  const dark = '#2b333b';
  const steel = '#8f979c';

  // Five-star base with casters. Spokes radiate just past the seat.
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2 + Math.PI / 10;
    const dx = Math.cos(angle);
    const dz = -Math.sin(angle);
    const spoke = upholstery(0.36, 0.04, 0.075, 0.018, dark);
    spoke.position.set(dx * 0.18, 0.08, dz * 0.18);
    spoke.rotation.y = angle;
    chair.add(spoke);

    const caster = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 8, 6),
      mat('#1f262b'),
    );
    caster.position.set(dx * 0.325, 0.04, dz * 0.325);
    caster.castShadow = true;
    chair.add(caster);
    chair.add(box(0.045, 0.055, 0.03, dark, dx * 0.3, 0.07, dz * 0.3));
  }
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.085, 0.09, 10),
    mat(dark),
  );
  hub.position.y = 0.1;
  chair.add(hub);
  const lift = new THREE.Mesh(
    new THREE.CylinderGeometry(0.034, 0.034, 0.3, 8),
    mat(dark),
  );
  lift.position.y = 0.26;
  chair.add(lift);
  const piston = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, 0.12, 8),
    mat(steel, { metalness: 0.5, roughness: 0.4 }),
  );
  piston.position.y = 0.4;
  chair.add(piston);

  // Seat pan and cushion, with a lighter top pad so the silhouette reads.
  const subframe = upholstery(0.44, 0.06, 0.42, 0.02, dark);
  subframe.position.y = 0.45;
  chair.add(subframe);
  const seat = upholstery(0.62, 0.09, 0.56, 0.045, color);
  seat.position.y = 0.51;
  chair.add(seat);
  const pad = upholstery(0.56, 0.04, 0.5, 0.03, tint(color, 0.05));
  pad.position.y = 0.565;
  chair.add(pad);

  // Padded back, attached to the seat by a dark spine.
  const back = new THREE.Group();
  back.position.set(0, 0.86, 0.25);
  back.rotation.x = 0.07;
  chair.add(back);
  back.add(upholstery(0.58, 0.56, 0.11, 0.05, color));
  const inset = upholstery(0.45, 0.41, 0.02, 0.03, tint(color, -0.035));
  inset.position.z = 0.062;
  back.add(inset);
  const spine = upholstery(0.09, 0.36, 0.05, 0.02, dark);
  spine.position.set(0, -0.2, 0.02);
  back.add(spine);

  // Loop arms: a post from the seat pan and a small pad.
  for (const side of [-1, 1]) {
    const post = upholstery(0.05, 0.17, 0.06, 0.02, dark);
    post.position.set(side * 0.3, 0.58, 0.01);
    chair.add(post);
    const armPad = upholstery(0.075, 0.04, 0.32, 0.02, dark);
    armPad.position.set(side * 0.3, 0.675, -0.03);
    chair.add(armPad);
  }

  return chair;
}

/**
 * A sphere cap whose lower edge can vary around the head. A plain cap of
 * constant depth hides the eyes, so the front edge is cut higher to leave a
 * forehead and a readable hairline while the sides and back keep their length.
 */
function hairCapGeometry(
  radius: number,
  radialSegments: number,
  verticalSegments: number,
  edgeTheta: (phi: number) => number,
) {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= verticalSegments; iy += 1) {
    const v = iy / verticalSegments;
    for (let ix = 0; ix <= radialSegments; ix += 1) {
      const u = ix / radialSegments;
      const phi = u * Math.PI * 2;
      const theta = v * edgeTheta(phi);
      const ring = Math.sin(theta);
      const x = -radius * Math.cos(phi) * ring;
      const y = radius * Math.cos(theta);
      const z = radius * Math.sin(phi) * ring;
      positions.push(x, y, z);
      normals.push(x / radius, y / radius, z / radius);
      uvs.push(u, 1 - v);
    }
  }

  for (let iy = 0; iy < verticalSegments; iy += 1) {
    for (let ix = 0; ix < radialSegments; ix += 1) {
      const a = iy * (radialSegments + 1) + ix;
      const b = a + 1;
      const c = a + radialSegments + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

export interface CharacterLook {
  bodyColor: string;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  build?: number;
  glasses?: boolean;
  beard?: boolean;
  skirt?: boolean;
  outfit?: Outfit;
}

function makeCharacter(look: CharacterLook, player = false) {
  const g = new THREE.Group();
  const build = look.build ?? 1;
  const hairMat = mat(look.hair);

  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.26, 0.55, 6, 12),
    mat(look.bodyColor),
  );
  body.position.y = 0.78;
  body.scale.x = build;
  body.scale.z = build;
  g.add(body);

  if (look.outfit === 'blazer') {
    const jacket = box(0.46 * build, 0.34, 0.1, '#2b3440', 0, 0.94, 0.18);
    g.add(jacket);
    g.add(box(0.05, 0.24, 0.03, '#3a4a58', -0.1, 0.94, 0.235));
    g.add(box(0.05, 0.24, 0.03, '#3a4a58', 0.1, 0.94, 0.235));
  }

  if (look.outfit === 'hoodie') {
    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      mat(look.bodyColor),
    );
    hood.position.set(0, 1.25, -0.17);
    hood.rotation.x = -0.35;
    g.add(hood);
    g.add(box(0.3, 0.13, 0.02, '#2b3440', 0, 0.73, 0.235));
    g.add(box(0.015, 0.16, 0.015, '#f2ede2', -0.05, 0.94, 0.235));
    g.add(box(0.015, 0.16, 0.015, '#f2ede2', 0.05, 0.94, 0.235));
  }

  if (look.skirt) {
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.38, 0.34, 10),
      mat('#39424c'),
    );
    skirt.position.y = 0.56;
    g.add(skirt);
  }

  // Keep the head on a neck pivot and tilt it back slightly. The camera
  // looks down at the office; a small upward head tilt presents the face
  // without making the character look like they are staring at the ceiling.
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.22, 0);
  headPivot.rotation.x = -0.24;
  const headSpace = new THREE.Group();
  headSpace.position.set(0, -1.22, 0);
  headPivot.add(headSpace);
  g.add(headPivot);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.235, 18, 14),
    mat(look.skin),
  );
  head.position.y = 1.38;
  headSpace.add(head);

  // Base hair cap. Undercuts keep the sides deliberately short. The front of
  // every cap stops above the brows so the eyes stay readable; the hairline
  // dips down towards the temples instead of cutting straight across.
  const capTheta =
    look.hairStyle === 'undercut' ? Math.PI * 0.4 : Math.PI * 0.53;
  const frontTheta = Math.PI / 3;
  const cap = new THREE.Mesh(
    hairCapGeometry(0.25, 24, 10, (phi) => {
      const front = Math.max(0, Math.cos(phi - Math.PI / 2));
      return capTheta - (capTheta - frontTheta) * Math.pow(front, 0.55);
    }),
    hairMat,
  );
  cap.position.y = 1.41;
  headSpace.add(cap);

  // A readable hairline at the front. The camera is isometric and the heads
  // are small, so a fringe does a lot of work for hair readability. It sits
  // proud of the forehead and above the brows, never over the eyes.
  const fringe = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.05, 0.06),
    hairMat,
  );
  fringe.position.set(0, 1.53, 0.213);
  fringe.rotation.x = -0.15;
  headSpace.add(fringe);

  if (look.hairStyle === 'short' || look.hairStyle === 'undercut') {
    const quiff = box(0.3, 0.08, 0.17, look.hair, 0, 1.56, 0.03);
    quiff.rotation.x = -0.14;
    headSpace.add(quiff);
  }

  if (look.hairStyle === 'curly') {
    const curls: [number, number, number][] = [
      [0, 1.6, 0],
      [-0.16, 1.56, 0.05],
      [0.16, 1.56, 0.05],
      [-0.2, 1.47, -0.02],
      [0.2, 1.47, -0.02],
      [0, 1.52, -0.16],
      [-0.13, 1.5, -0.14],
      [0.13, 1.5, -0.14],
    ];
    for (const [x, y, z] of curls) {
      const curl = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 10, 8),
        hairMat,
      );
      curl.position.set(x, y, z);
      headSpace.add(curl);
    }
  }

  if (look.hairStyle === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), hairMat);
    bun.position.set(0, 1.61, -0.13);
    headSpace.add(bun);
    headSpace.add(box(0.1, 0.04, 0.04, '#1d2026', 0, 1.51, -0.11));
  }

  if (look.hairStyle === 'ponytail') {
    const tail = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.075, 0.34, 4, 8),
      hairMat,
    );
    tail.position.set(0, 1.2, -0.28);
    tail.rotation.x = 0.35;
    headSpace.add(tail);
    headSpace.add(box(0.1, 0.05, 0.05, '#1d2026', 0, 1.4, -0.23));
  }

  if (look.hairStyle === 'long') {
    for (const x of [-0.24, 0.24]) {
      const side = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.06, 0.36, 4, 8),
        hairMat,
      );
      side.position.set(x, 1.18, -0.02);
      headSpace.add(side);
    }
    const back = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.1, 0.34, 4, 8),
      hairMat,
    );
    back.position.set(0, 1.16, -0.22);
    headSpace.add(back);
  }

  if (look.hairStyle === 'locs') {
    const locs: [number, number, number, number][] = [
      [-0.26, 1.26, 0.06, -0.25],
      [0.26, 1.26, 0.06, 0.25],
      [-0.28, 1.18, -0.06, -0.35],
      [0.28, 1.18, -0.06, 0.35],
      [-0.14, 1.16, -0.26, -0.12],
      [0.14, 1.16, -0.26, 0.12],
    ];
    for (const [x, y, z, rz] of locs) {
      const loc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.038, 0.48, 6),
        hairMat,
      );
      loc.position.set(x, y, z);
      loc.rotation.z = rz;
      loc.rotation.x = -0.1;
      headSpace.add(loc);
    }
  }

  if (look.hairStyle === 'bob') {
    headSpace.add(box(0.4, 0.3, 0.1, look.hair, 0, 1.22, -0.2));
    for (const x of [-0.23, 0.23]) {
      headSpace.add(box(0.08, 0.3, 0.2, look.hair, x, 1.22, -0.02));
    }
  }

  const eyeMat = mat('#1d2026');
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), eyeMat);
  eyeL.position.set(-0.078, 1.41, 0.212);
  headSpace.add(eyeL);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.078;
  headSpace.add(eyeR);

  for (const x of [-0.078, 0.078]) {
    const brow = box(0.09, 0.018, 0.018, look.hair, x, 1.47, 0.215);
    brow.rotation.z = x < 0 ? 0.08 : -0.08;
    headSpace.add(brow);
  }

  headSpace.add(box(0.045, 0.045, 0.035, look.skin, 0, 1.35, 0.235));
  const noseShadow = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.012, 0.012),
    new THREE.MeshBasicMaterial({
      color: '#1d2026',
      transparent: true,
      opacity: 0.2,
    }),
  );
  noseShadow.position.set(0, 1.325, 0.245);
  headSpace.add(noseShadow);

  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.015, 0.012),
    new THREE.MeshBasicMaterial({
      color: '#5b2f2b',
      transparent: true,
      opacity: 0.85,
    }),
  );
  mouth.position.set(0, 1.29, 0.235);
  headSpace.add(mouth);

  if (look.glasses) {
    const glassMat = mat('#c8a35e', { metalness: 0.45, roughness: 0.35 });
    for (const x of [-0.082, 0.082]) {
      const lens = new THREE.Mesh(
        new THREE.TorusGeometry(0.062, 0.008, 6, 12),
        glassMat,
      );
      lens.position.set(x, 1.41, 0.235);
      headSpace.add(lens);
    }
    headSpace.add(box(0.045, 0.008, 0.008, '#c8a35e', 0, 1.41, 0.235));
    headSpace.add(box(0.09, 0.008, 0.008, '#c8a35e', -0.16, 1.41, 0.16));
    headSpace.add(box(0.09, 0.008, 0.008, '#c8a35e', 0.16, 1.41, 0.16));
  }

  if (look.beard) {
    const beard = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 8),
      hairMat,
    );
    beard.scale.set(1, 0.55, 0.45);
    beard.position.set(0, 1.23, 0.16);
    headSpace.add(beard);
  }

  const legMat = mat('#2f3540');
  const shoeMat = mat('#1b1e24');
  const makeLeg = (x: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.42, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.18), legMat);
    leg.position.y = -0.16;
    pivot.add(leg);
    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.09, 0.28),
      shoeMat,
    );
    shoe.position.set(0, -0.37, 0.04);
    pivot.add(shoe);
    g.add(pivot);
    return pivot;
  };
  const legL = makeLeg(-0.12);
  const legR = makeLeg(0.12);
  g.userData.legL = legL;
  g.userData.legR = legR;

  // Lanyard + badge: every good office worker has one.
  const lanyard = new THREE.Mesh(
    new THREE.BoxGeometry(0.035, 0.3, 0.02),
    mat('#f2ede2'),
  );
  lanyard.position.set(0, 1.02, 0.245);
  g.add(lanyard);
  const badge = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 0.17, 0.02),
    mat(player ? '#f2c15c' : '#e9e4d8'),
  );
  badge.position.set(0, 0.87, 0.26);
  g.add(badge);

  if (player) {
    const backpack = box(0.34, 0.42, 0.18, '#254e46', 0, 0.82, -0.24);
    g.add(backpack);
  }

  g.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  return g;
}

function canvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  draw(ctx);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeSky() {
  return canvasTexture(96, 512, (ctx) => {
    const sky = ctx.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, '#2e6ea9');
    sky.addColorStop(0.32, '#5e9bc6');
    sky.addColorStop(0.58, '#a9cbd9');
    sky.addColorStop(0.76, '#e3e7da');
    sky.addColorStop(0.9, '#f5e3c0');
    sky.addColorStop(1, '#ebd4b0');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 96, 512);

    // A soft low sun, high over the city.
    const glow = ctx.createRadialGradient(70, 96, 0, 70, 96, 190);
    glow.addColorStop(0, 'rgba(255, 249, 224, 0.95)');
    glow.addColorStop(0.18, 'rgba(255, 239, 190, 0.5)');
    glow.addColorStop(0.55, 'rgba(255, 232, 180, 0.14)');
    glow.addColorStop(1, 'rgba(255, 232, 180, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 96, 512);

    // Thin, calm clouds near the horizon.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
    ctx.beginPath();
    ctx.ellipse(26, 300, 34, 5, -0.05, 0, Math.PI * 2);
    ctx.ellipse(70, 344, 42, 4, 0.03, 0, Math.PI * 2);
    ctx.ellipse(44, 386, 30, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}

function makeFacadeTexture(
  style: number,
  cols: number,
  rows: number,
  seed: number,
) {
  const rand = (() => {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  })();

  const walls = ['#93aebc', '#d3c6b0', '#a9b3b4', '#c4a68f'];
  const wall = walls[style % walls.length];
  const glass = ['#5d8195', '#557384', '#688a9a', '#4e6b7d'][style % 4];

  return canvasTexture(160, 320, (ctx) => {
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, 160, 320);

    const gapX = 160 / cols;
    const gapY = 320 / rows;

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = col * gapX;
        const y = row * gapY;
        const lit = rand();
        const tone = lit > 0.72 ? '#bfd7dc' : glass;

        if (style % 4 === 0) {
          // Curtain-wall glass: tall panes with slim mullions.
          ctx.fillStyle = tone;
          ctx.fillRect(x + 2, y + 2, gapX - 3, gapY - 4);
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
          ctx.fillRect(x + 3, y + 2, Math.max(1, gapX * 0.16), gapY - 4);
        } else if (style % 4 === 1) {
          // Punched stone windows with a sill.
          ctx.fillStyle = '#655f57';
          ctx.fillRect(
            x + gapX * 0.2,
            y + gapY * 0.28,
            gapX * 0.58,
            gapY * 0.5,
          );
          ctx.fillStyle = tone;
          ctx.fillRect(
            x + gapX * 0.24,
            y + gapY * 0.3,
            gapX * 0.5,
            gapY * 0.42,
          );
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.fillRect(x + gapX * 0.18, y + gapY * 0.81, gapX * 0.64, 2);
        } else if (style % 4 === 2) {
          // Ribbon windows.
          ctx.fillStyle = '#4c5a60';
          ctx.fillRect(0, y + gapY * 0.16, 160, gapY * 0.5);
          ctx.fillStyle = tone;
          ctx.fillRect(0, y + gapY * 0.2, 160, gapY * 0.4);
          ctx.fillStyle = 'rgba(255,255,255,0.2)';
          ctx.fillRect(0, y + gapY * 0.24, 160, 2);
        } else {
          // Warm brick with deep-set windows.
          ctx.fillStyle = '#4d4640';
          ctx.fillRect(
            x + gapX * 0.18,
            y + gapY * 0.22,
            gapX * 0.64,
            gapY * 0.5,
          );
          ctx.fillStyle = tone;
          ctx.fillRect(
            x + gapX * 0.22,
            y + gapY * 0.25,
            gapX * 0.56,
            gapY * 0.42,
          );
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.fillRect(x + gapX * 0.22, y + gapY * 0.25, gapX * 0.56, 2);
        }
      }
    }

    // A little grime and variation so a wall of windows never looks flat.
    ctx.fillStyle = 'rgba(38, 45, 48, 0.1)';
    ctx.fillRect(0, 318, 160, 2);
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = `rgba(30, 38, 42, ${0.03 + rand() * 0.04})`;
      ctx.fillRect(rand() * 160, 0, 3 + rand() * 9, 320);
    }
  });
}

const ROOF_TONES = ['#8e9ba0', '#b7ac9c', '#9aa4a5', '#a88f7c'];

function makePlant(x: number, z: number) {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.22, 0.42, 10),
    mat('#b46b4f'),
  );
  pot.position.y = 0.21;
  g.add(pot);
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.045, 0.7, 6),
    mat('#43654a'),
  );
  stem.position.y = 0.72;
  g.add(stem);
  const leafMat = mat('#4f7b52');
  const offsets = [
    [0, 1.05, 0],
    [0.28, 0.95, 0.06],
    [-0.24, 0.98, -0.08],
    [0.05, 1.2, -0.18],
    [-0.08, 1.12, 0.2],
  ];
  for (const [lx, ly, lz] of offsets) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), leafMat);
    leaf.scale.set(1, 0.5, 0.75);
    leaf.position.set(lx, ly, lz);
    g.add(leaf);
  }
  g.position.set(x, 0, z);
  return g;
}

export class OfficeScene {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private scene = new THREE.Scene();
  private camera: THREE.OrthographicCamera;
  private renderer: THREE.WebGLRenderer;
  private labelRenderer: CSS2DRenderer;
  private clock = new THREE.Clock();
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private player!: THREE.Group;
  private playerRing!: THREE.Mesh;
  private playerLabel: HTMLDivElement | null = null;
  private playerName = 'YOU';
  private playerLook: CharacterLook = {
    bodyColor: PLAYER_COLOR,
    skin: PLAYER_SKIN,
    hair: PLAYER_HAIR,
    hairStyle: 'short',
    build: 1,
  };
  private floor!: THREE.Mesh;
  private npcs = new Map<ActorId, NpcView>();
  private demoGuests: DemoGuest[] = [];
  private demoGather = false;
  private demoGatherDone = false;
  private readonly prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private obstacles: Obstacle[] = [];
  private interactive: THREE.Mesh[] = [];
  private boardLabel!: HTMLDivElement;
  private boardHalo: THREE.Group | null = null;
  private boardHaloMat: THREE.MeshBasicMaterial | null = null;
  private boardFloorRing: THREE.Mesh | null = null;
  private boardFloorMat: THREE.MeshBasicMaterial | null = null;
  private boardFocus = false;
  private coffeeLabel!: HTMLDivElement;
  private deskLabel!: HTMLDivElement;
  private deskRing: THREE.Mesh | null = null;
  private deskRingMat: THREE.MeshBasicMaterial | null = null;
  private deskFocus: 'off' | 'schedule' | 'edit' | 'desk' = 'off';
  private stateSnapshot: GameState | null = null;
  private keys = new Set<string>();
  private target: THREE.Vector3 | null = null;
  private pendingAction: PendingAction | null = null;
  private paused = true;
  private nearby: Nearby | null = null;
  private lastPrompt: string | null = null;
  private moving = false;
  private disposed = false;
  private frame = 0;
  private running = false;
  private resizeObserver: ResizeObserver | null = null;
  private lastFrame = 0;
  private renderCount = 0;
  private lastShadowCalls = 0;
  private lastShadowTriangles = 0;
  private lastAnimateAt = 0;
  private readonly frameInterval = 1000 / 30;
  private playerVel = new THREE.Vector3();
  private stuckTime = 0;
  private lastPos = new THREE.Vector3();
  private walkPhase = 0;
  private follow = false;
  private safeBottom = 0;
  private touch = false;
  private focusActor: ActorId | null = null;
  private stageMode = false;
  private stageFocus: { x: number; y: number; z: number } | null = null;
  private stageZoom = 1;
  private userZoom = USER_ZOOM_MIN;
  private userFocus: { x: number; z: number } | null = null;
  private readonly cameraBasis = stageCameraBasis();
  private readonly followBasis = stageCameraBasis(FOLLOW_CAMERA_OFFSET);
  private readonly pinch = new TouchPinchTracker();
  private pinching = false;
  private pinchDistance = 0;
  private lastDay = 0;
  private readonly defaultView = 23.5;
  private contactTexture: THREE.CanvasTexture | null = null;
  private hemi!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private fillLight!: THREE.DirectionalLight;
  private warmLight!: THREE.PointLight;
  private loungeLight!: THREE.PointLight;
  private ambience: Ambience = 'day';
  private interlude = false;
  private pendingInterlude: (() => void) | null = null;

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.scene.background = makeSky();
    this.scene.fog = new THREE.Fog('#dbe6e4', 68, 165);

    const aspect = container.clientWidth / Math.max(container.clientHeight, 1);
    this.touch = window.matchMedia('(pointer: coarse)').matches;
    this.follow = this.touch || aspect < 1.05;
    const view = this.follow ? FOLLOW_VIEW : 23.5;
    this.camera = new THREE.OrthographicCamera(
      (-view * aspect) / 2,
      (+view * aspect) / 2,
      view / 2,
      -view / 2,
      0.1,
      120,
    );
    this.camera.position.set(13.5, 11.5, 13.5);
    this.camera.lookAt(0, 1.1, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.touch,
      alpha: false,
      powerPreference: 'low-power',
    });
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, this.touch ? 1.25 : 1.5),
    );
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.9;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // The room is static most of the time. Only refresh shadows when the
    // player actually moves or the scene state changes.
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    if (import.meta.env.DEV) {
      // three r187 counts the shadow pass in renderer.info. The smoke test's
      // scene budget is about the main pass, so remember the shadow share and
      // subtract it in debug().
      const shadowRender = this.renderer.shadowMap.render.bind(
        this.renderer.shadowMap,
      );
      this.renderer.shadowMap.render = (lights, scene, camera) => {
        const info = this.renderer.info.render;
        const calls = info.calls;
        const triangles = info.triangles;
        shadowRender(lights, scene, camera);
        this.lastShadowCalls = info.calls - calls;
        this.lastShadowTriangles = info.triangles - triangles;
      };
    }
    this.renderer.domElement.className = 'office-canvas';
    this.renderer.domElement.addEventListener(
      'webglcontextlost',
      this.onContextLost,
      false,
    );
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.onContextRestored,
      false,
    );
    container.appendChild(this.renderer.domElement);

    this.labelRenderer = new CSS2DRenderer();
    this.labelRenderer.setSize(container.clientWidth, container.clientHeight);
    this.labelRenderer.domElement.className = 'office-labels';
    container.appendChild(this.labelRenderer.domElement);

    this.buildLights();
    this.buildRoom();
    this.buildPlayer();
    this.buildNpcs();
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.onResize());
    this.resizeObserver.observe(container);
    this.renderOnce();
  }

  private buildLights() {
    // Bright, high-floor daylight. The sky does most of the fill work; the
    // interior gets a warm key so oak, brass and skin tones stay inviting
    // against all that blue.
    const hemi = new THREE.HemisphereLight('#e7f4ff', '#8a6a4c', 1.05);
    this.hemi = hemi;
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight('#fff1d2', 2.9);
    key.position.set(10, 18, 9);
    key.castShadow = true;
    key.shadow.mapSize.set(this.touch ? 1024 : 2048, this.touch ? 1024 : 2048);
    key.shadow.camera.left = -14;
    key.shadow.camera.right = 14;
    key.shadow.camera.top = 14;
    key.shadow.camera.bottom = -14;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 60;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.02;
    this.keyLight = key;
    this.scene.add(key);

    const fill = new THREE.DirectionalLight('#bfe0f1', 0.55);
    fill.position.set(-10, 9, -6);
    this.fillLight = fill;
    this.scene.add(fill);

    const warm = new THREE.PointLight('#ffd39a', 8, 16, 2);
    warm.position.set(2, 3.1, 2.5);
    this.warmLight = warm;
    this.scene.add(warm);

    const lounge = new THREE.PointLight('#ffc884', 8, 9, 2);
    lounge.position.set(-6.5, 2.2, 4.2);
    this.loungeLight = lounge;
    this.scene.add(lounge);
  }

  /**
   * The day is the clock. The 3D room leans into the phase: cool morning,
   * warm afternoon, amber sunset, dark night, rose sunrise. The DOM overlay
   * does the sky; these values make the office agree with it.
   */
  setAmbience(mode: Ambience) {
    if (this.ambience === mode) return;
    this.ambience = mode;
    const presets: Record<
      Ambience,
      {
        hemi: number;
        hemiSky: string;
        hemiGround: string;
        key: number;
        keyColor: string;
        fill: number;
        fillColor: string;
        warm: number;
        lounge: number;
        exposure: number;
        fog: string;
      }
    > = {
      morning: {
        hemi: 1.15,
        hemiSky: '#eaf6ff',
        hemiGround: '#9b7a58',
        key: 2.7,
        keyColor: '#fff0d0',
        fill: 0.55,
        fillColor: '#cfe6f2',
        warm: 7,
        lounge: 7,
        exposure: 0.93,
        fog: '#dbe6e4',
      },
      day: {
        hemi: 1.05,
        hemiSky: '#e7f4ff',
        hemiGround: '#8a6a4c',
        key: 2.9,
        keyColor: '#fff1d2',
        fill: 0.55,
        fillColor: '#bfe0f1',
        warm: 8,
        lounge: 8,
        exposure: 0.9,
        fog: '#dbe6e4',
      },
      sunset: {
        hemi: 0.62,
        hemiSky: '#ffd6a6',
        hemiGround: '#7a4e38',
        key: 1.55,
        keyColor: '#ffb26b',
        fill: 0.32,
        fillColor: '#c58c78',
        warm: 13,
        lounge: 12,
        exposure: 0.84,
        fog: '#d8a07c',
      },
      night: {
        hemi: 0.24,
        hemiSky: '#243a52',
        hemiGround: '#1a1612',
        key: 0.18,
        keyColor: '#7f9cc0',
        fill: 0.16,
        fillColor: '#4b6685',
        warm: 10,
        lounge: 9,
        exposure: 0.68,
        fog: '#1b2833',
      },
      sunrise: {
        hemi: 0.78,
        hemiSky: '#ffe0c4',
        hemiGround: '#8a654c',
        key: 1.9,
        keyColor: '#ffd0a0',
        fill: 0.42,
        fillColor: '#c7d9e6',
        warm: 9,
        lounge: 9,
        exposure: 0.84,
        fog: '#d7cfc2',
      },
    };
    const p = presets[mode];
    this.hemi.intensity = p.hemi;
    this.hemi.color.set(p.hemiSky);
    this.hemi.groundColor.set(p.hemiGround);
    this.keyLight.intensity = p.key;
    this.keyLight.color.set(p.keyColor);
    this.fillLight.intensity = p.fill;
    this.fillLight.color.set(p.fillColor);
    this.warmLight.intensity = p.warm;
    this.loungeLight.intensity = p.lounge;
    this.renderer.toneMappingExposure = p.exposure;
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.set(p.fog);
    }
    this.renderer.shadowMap.needsUpdate = true;
    if (this.paused) this.renderOnce();
  }

  private buildRoom() {
    // Pale oak planks, laid in long boards. The floor is the warm anchor of the
    // room; everything above it is glass, city and daylight.
    const floorTex = canvasTexture(256, 256, (ctx) => {
      const tones = ['#d2ae80', '#c9a272', '#c39a6b', '#d8b78a', '#cba577'];
      ctx.fillStyle = '#cfaa7b';
      ctx.fillRect(0, 0, 256, 256);
      const plank = 26;
      for (let col = 0; col * plank < 256; col++) {
        const x = col * plank;
        ctx.fillStyle = tones[col % tones.length];
        ctx.fillRect(x, 0, plank - 1, 256);
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = `rgba(122, 88, 54, ${0.05 + (col % 3) * 0.02})`;
          ctx.fillRect(x + 3 + ((col * 7 + i * 17) % (plank - 8)), 0, 1, 256);
        }
        // Staggered end joints.
        const joint = (col % 2) * 64 + 32;
        ctx.fillStyle = 'rgba(105, 76, 46, 0.28)';
        ctx.fillRect(x, joint, plank - 1, 2);
        ctx.fillRect(x, (joint + 128) % 256, plank - 1, 2);
      }
      ctx.strokeStyle = 'rgba(101, 72, 43, 0.2)';
      ctx.lineWidth = 1;
      for (let col = 0; col * plank < 256; col++) {
        ctx.beginPath();
        ctx.moveTo(col * plank - 0.5, 0);
        ctx.lineTo(col * plank - 0.5, 256);
        ctx.stroke();
      }
    });
    floorTex.wrapS = THREE.RepeatWrapping;
    floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(7, 5);

    this.floor = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 14),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.72,
        metalness: 0.02,
      }),
    );
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.y = 0;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);

    // The roof slab and the tower continuing below the cutaway edge. This is
    // what turns a nice room into a room at the top of a building.
    this.scene.add(box(20.8, 0.5, 14.8, '#d9d2c3', 0, -0.32, 0));
    this.addTowerBase();

    // Two floor-to-ceiling curtain walls and the solid service core.
    this.addWindowWalls();
    this.addCore();

    // Desks along the view.
    const deskXs = [-6, -2, 2, 6];
    for (const x of deskXs) {
      this.addDesk(x);
    }

    // Whiteboard on a walnut panel between panes of glass.
    this.addBoard();

    // Kitchen along the right-hand cutaway.
    this.addKitchen();

    // Meeting nook, lounge and a long runner through the middle of the floor.
    this.addMeetingNook();
    this.addLounge();
    this.addRunner();

    // Plants in the corners, plus one by the lounge.
    const corners: [number, number, number][] = [
      [-8.9, 5.9, 1.3],
      [8.9, 5.7, 1.2],
      [-8.8, -6.1, 1.1],
      [7.3, -5.9, 1.0],
    ];
    for (const [x, z, scale] of corners) {
      const plant = makePlant(x, z);
      plant.scale.setScalar(scale);
      this.scene.add(plant);
      this.shadowUnder(x, z, 0.9 * scale, 0.9 * scale, 0.4);
    }
    const loungePlant = makePlant(-7.8, 1.9);
    loungePlant.scale.setScalar(0.9);
    this.scene.add(loungePlant);
    this.shadowUnder(-7.8, 1.9, 0.8, 0.8, 0.36);

    // The city beyond the glass.
    this.addCity();

    // Obstacles. Kept aligned with the furniture above so walking still feels
    // the same as it did before the redesign.
    for (const x of deskXs) {
      this.obstacles.push({
        minX: x - 1.25,
        maxX: x + 1.25,
        minZ: -4.95,
        maxZ: -3.9,
      });
    }
    this.obstacles.push({ minX: 3.5, maxX: 7.25, minZ: 3.3, maxZ: 4.95 });
    this.obstacles.push({ minX: 8.15, maxX: 9.6, minZ: -1.5, maxZ: 2.7 });
    this.obstacles.push({ minX: -6.95, maxX: -3.25, minZ: 3.75, maxZ: 5.0 });
    this.obstacles.push({ minX: -3.4, maxX: -2.6, minZ: 4.0, maxZ: 4.8 });
    this.obstacles.push({ minX: -9.2, maxX: -8.6, minZ: 5.6, maxZ: 6.2 });
    this.obstacles.push({ minX: 8.6, maxX: 9.2, minZ: 5.4, maxZ: 6.0 });
  }

  private shadowUnder(
    x: number,
    z: number,
    w: number,
    d: number,
    opacity = 0.5,
  ) {
    if (!this.contactTexture) {
      this.contactTexture = canvasTexture(128, 128, (ctx) => {
        const shade = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
        shade.addColorStop(0, 'rgba(28, 24, 19, 0.55)');
        shade.addColorStop(0.5, 'rgba(28, 24, 19, 0.22)');
        shade.addColorStop(1, 'rgba(28, 24, 19, 0)');
        ctx.fillStyle = shade;
        ctx.fillRect(0, 0, 128, 128);
      });
    }
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({
        map: this.contactTexture,
        transparent: true,
        opacity,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.04, z);
    this.scene.add(mesh);
  }

  private addTowerBase() {
    // A few storeys of the host tower, seen edge-on under the cutaway. The
    // facade is deliberately quiet: it should explain the height, not compete
    // with the office.
    const tex = makeFacadeTexture(0, 34, 9, 99);
    const side = new THREE.MeshStandardMaterial({
      map: tex,
      color: '#c3c9c3',
      roughness: 0.78,
      metalness: 0.08,
    });
    const roof = new THREE.MeshStandardMaterial({
      color: '#b8b1a2',
      roughness: 0.95,
    });
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(20.8, 7.4, 14.8), [
      side,
      side,
      roof,
      roof,
      side,
      side,
    ]);
    shaft.position.set(0, -4.2, 0);
    this.scene.add(shaft);
    this.scene.add(box(20.95, 0.16, 14.95, '#6d7471', 0, -0.62, 0));

    const bandMat = '#d0c9bb';
    this.scene.add(box(21.0, 0.22, 15.0, bandMat, 0, -1.45, 0));
    this.scene.add(box(21.0, 0.22, 15.0, bandMat, 0, -4.55, 0));
    for (const x of [-10.35, 10.35]) {
      for (const z of [-7.35, 7.35]) {
        this.scene.add(box(0.34, 7.2, 0.34, '#8b9294', x, -4.2, z));
      }
    }
  }

  private addWindowWalls() {
    const glass = new THREE.MeshStandardMaterial({
      color: '#7db8c8',
      emissive: '#a9cfdb',
      emissiveIntensity: 0.06,
      transparent: true,
      opacity: 0.5,
      roughness: 0.06,
      metalness: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const frame = '#454a4d';

    // Back wall: glass from the left corner to the service core, with slim
    // bronze mullions and one horizontal transom.
    const backLeft = -10;
    const backRight = 5.1;
    const backWidth = backRight - backLeft;
    const backCenter = (backLeft + backRight) / 2;
    const backGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(backWidth, 3.66),
      glass,
    );
    backGlass.position.set(backCenter, 1.86, -6.97);
    this.scene.add(backGlass);
    const backBays = 6;
    for (let i = 0; i <= backBays; i++) {
      const x = backLeft + (backWidth / backBays) * i;
      this.scene.add(box(0.09, 3.8, 0.18, frame, x, 1.9, -6.9));
    }
    this.scene.add(box(backWidth, 0.24, 0.34, frame, backCenter, 3.79, -6.9));
    this.scene.add(box(backWidth, 0.18, 0.34, frame, backCenter, 0.09, -6.9));
    this.scene.add(box(backWidth, 0.055, 0.12, frame, backCenter, 2.5, -6.88));

    // Left wall: glass either side of the walnut media panel.
    const leftSegments: [number, number][] = [
      [-7, -3.0],
      [0.9, 5.6],
    ];
    for (const [z0, z1] of leftSegments) {
      const width = z1 - z0;
      const center = (z0 + z1) / 2;
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(width, 3.66), glass);
      pane.rotation.y = Math.PI / 2;
      pane.position.set(-9.97, 1.86, center);
      this.scene.add(pane);
      const bays = Math.max(2, Math.round(width / 1.6));
      for (let i = 0; i <= bays; i++) {
        const z = z0 + (width / bays) * i;
        this.scene.add(box(0.18, 3.8, 0.09, frame, -9.9, 1.9, z));
      }
      this.scene.add(box(0.34, 0.24, width, frame, -9.9, 3.79, center));
      this.scene.add(box(0.34, 0.18, width, frame, -9.9, 0.09, center));
      this.scene.add(box(0.12, 0.055, width, frame, -9.88, 2.5, center));
    }

    // A corner column, so the two walls meet convincingly.
    this.scene.add(box(0.24, 3.8, 0.24, frame, -9.92, 1.9, -6.92));

    // A shallow ceiling soffit along the two glass walls. Without it, a
    // floor-to-ceiling frame in an isometric cutaway can read as a balcony
    // railing; the band gives the room a roof and a sense of enclosure.
    this.scene.add(
      box(backWidth + 0.3, 0.26, 1.15, '#e9dfcf', backCenter, 3.93, -6.42),
    );
    this.scene.add(box(1.15, 0.26, 12.7, '#e9dfcf', -9.42, 3.93, 0.05));
    this.scene.add(
      box(backWidth + 0.3, 0.06, 0.12, '#c4b8a4', backCenter, 3.77, -5.9),
    );
    this.scene.add(box(0.12, 0.06, 12.7, '#c4b8a4', -9.0, 3.77, 0.05));

    // The walnut media panel that carries the board.
    const panel = box(0.34, 3.8, 4.0, '#a47c58', -9.84, 1.9, -1.05);
    this.scene.add(panel);
    for (let z = -2.95; z <= 0.9; z += 0.26) {
      this.scene.add(box(0.08, 3.62, 0.055, '#8f6949', -9.65, 1.9, z));
    }
  }

  private addCore() {
    // Warm walnut service core: the only solid wall left in the room. It holds
    // Dana's door and the Northlight poster, and gives the glass corner a
    // necessary visual weight.
    this.scene.add(box(4.9, 3.8, 0.34, '#ad855f', 7.55, 1.9, -6.84));
    this.scene.add(box(0.09, 3.5, 0.1, '#c8a266', 7.65, 1.79, -6.64));
    this.scene.add(box(0.09, 3.5, 0.1, '#c8a266', 9.3, 1.79, -6.64));

    // Dana's door.
    this.scene.add(box(1.5, 2.56, 0.12, '#674b38', 8.46, 1.28, -6.63));
    const doorGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.72, 1.62),
      new THREE.MeshStandardMaterial({
        color: '#c9d7d6',
        emissive: '#a9c7c6',
        emissiveIntensity: 0.18,
        roughness: 0.25,
      }),
    );
    doorGlass.position.set(8.46, 1.55, -6.565);
    this.scene.add(doorGlass);
    this.scene.add(box(0.04, 0.52, 0.04, '#d8b26e', 7.84, 1.12, -6.54));

    // Northlight poster, on the core rather than floating on glass.
    const posterTex = canvasTexture(512, 340, (ctx) => {
      ctx.fillStyle = '#173236';
      ctx.fillRect(0, 0, 512, 340);
      ctx.fillStyle = '#7fd0c2';
      ctx.beginPath();
      ctx.arc(72, 92, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#13212a';
      ctx.beginPath();
      ctx.arc(72, 92, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2ede2';
      ctx.font = '800 44px ui-sans-serif, system-ui, sans-serif';
      ctx.letterSpacing = '2px';
      ctx.fillText('NORTHLIGHT', 124, 104);
      ctx.fillStyle = '#9fb8b2';
      ctx.font = '600 17px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText('HOSPITALITY SOFTWARE', 126, 134);
      ctx.strokeStyle = 'rgba(127,208,194,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(40, 180);
      ctx.lineTo(472, 180);
      ctx.stroke();
      ctx.fillStyle = '#d8e5df';
      ctx.font = '500 21px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText('A better shift, one table at a time.', 40, 225);
      ctx.fillStyle = '#708a84';
      ctx.font = '500 15px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText('Reservations. Waitlists. Tables.', 40, 258);
    });
    this.scene.add(box(1.62, 1.14, 0.06, '#3a3027', 6.25, 2.2, -6.63));
    const poster = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 1.0),
      new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.9 }),
    );
    poster.position.set(6.25, 2.2, -6.59);
    this.scene.add(poster);

    // A small wall clock, so the day has a shape.
    const clockFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.24, 32),
      new THREE.MeshStandardMaterial({ color: '#f6f0e2', roughness: 0.8 }),
    );
    clockFace.position.set(6.25, 3.23, -6.6);
    this.scene.add(clockFace);
    const clockRim = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.28, 32),
      mat('#5c4a3a'),
    );
    clockRim.position.set(6.25, 3.23, -6.605);
    this.scene.add(clockRim);
    const handA = box(0.022, 0.15, 0.008, '#30343b', 6.25, 3.29, -6.59);
    handA.rotation.z = 0.45;
    this.scene.add(handA);
    const handB = box(0.022, 0.1, 0.008, '#30343b', 6.25, 3.2, -6.59);
    handB.rotation.z = -1.0;
    this.scene.add(handB);

    // Low credenza under the poster, with books and a little greenery.
    this.scene.add(box(2.3, 0.56, 0.42, '#594332', 6.25, 0.3, -6.45));
    this.scene.add(box(2.38, 0.06, 0.46, '#d8cbb8', 6.25, 0.61, -6.45));
    this.scene.add(box(0.06, 0.4, 0.02, '#c6a46b', 6.25, 0.3, -6.23));
    for (const [x, h, color] of [
      [5.55, 0.28, '#9c5c48'],
      [5.78, 0.36, '#58716a'],
      [5.98, 0.24, '#c9b17d'],
    ] as [number, number, string][]) {
      this.scene.add(box(0.09, h, 0.24, color, x, 0.64 + h / 2, -6.42));
    }
    const vase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.13, 0.26, 12),
      mat('#c8bca9'),
    );
    vase.position.set(7.05, 0.76, -6.43);
    this.scene.add(vase);
  }

  private addLounge() {
    // Oatmeal rug with a quiet border.
    const rugTex = canvasTexture(512, 320, (ctx) => {
      ctx.fillStyle = '#d9cfbb';
      ctx.fillRect(0, 0, 512, 320);
      ctx.strokeStyle = '#b9a684';
      ctx.lineWidth = 18;
      ctx.strokeRect(14, 14, 484, 292);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      for (let y = 40; y < 300; y += 18) {
        ctx.beginPath();
        ctx.moveTo(30, y);
        ctx.lineTo(482, y);
        ctx.stroke();
      }
    });
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(6.0, 4.0),
      new THREE.MeshStandardMaterial({ map: rugTex, roughness: 1 }),
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(-5.1, 0.025, 4.15);
    this.scene.add(rug);

    this.shadowUnder(-5.1, 4.45, 4.1, 1.6, 0.5);
    this.shadowUnder(-5.1, 3.35, 2.5, 1.3, 0.42);

    // Low cream sectional with rust and teal cushions.
    this.scene.add(box(3.5, 0.42, 1.14, '#6f857b', -5.1, 0.36, 4.42));
    this.scene.add(box(3.5, 0.6, 0.28, '#63796f', -5.1, 0.78, 4.96));
    this.scene.add(box(0.32, 0.62, 1.2, '#63796f', -6.9, 0.5, 4.42));
    this.scene.add(box(0.32, 0.62, 1.2, '#63796f', -3.3, 0.5, 4.42));
    this.scene.add(box(1.55, 0.15, 0.95, '#dfd6c3', -5.5, 0.65, 4.38));
    this.scene.add(box(1.55, 0.15, 0.95, '#ddd3c1', -4.0, 0.65, 4.38));
    for (const [x, color] of [
      [-5.95, '#c06a4a'],
      [-4.25, '#e2d6bd'],
    ] as [number, string][]) {
      const pillow = box(0.44, 0.42, 0.15, color, x, 0.88, 4.74);
      pillow.rotation.x = -0.2;
      this.scene.add(pillow);
    }

    // Oval walnut coffee table.
    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 0.9, 0.09, 36),
      mat('#8d6748', { roughness: 0.6 }),
    );
    top.scale.set(1.9, 1, 1);
    top.position.set(-5.1, 0.4, 3.35);
    this.scene.add(top);
    const tableBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.32, 0.38, 18),
      mat('#6f5139'),
    );
    tableBase.position.set(-5.1, 0.19, 3.35);
    this.scene.add(tableBase);
    this.scene.add(box(0.52, 0.06, 0.36, '#3a4a52', -5.55, 0.47, 3.3));
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.055, 0.12, 12),
      mat('#ece4d5'),
    );
    cup.position.set(-4.65, 0.51, 3.35);
    this.scene.add(cup);

    this.scene.add(box(0.7, 0.5, 0.7, '#a77d5f', -2.95, 0.25, 4.4));

    // A slim floor lamp in the corner, with a warm shade.
    this.scene.add(box(0.06, 1.95, 0.06, '#393d3f', -7.55, 0.98, 2.7));
    this.scene.add(box(0.42, 0.04, 0.42, '#393d3f', -7.55, 0.02, 2.7));
    const shade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.34, 0.38, 18, 1, true),
      new THREE.MeshStandardMaterial({
        color: '#f1dfb8',
        emissive: '#ffd79a',
        emissiveIntensity: 0.55,
        side: THREE.DoubleSide,
        roughness: 0.9,
      }),
    );
    shade.position.set(-7.55, 1.98, 2.7);
    this.scene.add(shade);
  }

  private addRunner() {
    const runnerTex = canvasTexture(256, 512, (ctx) => {
      ctx.fillStyle = '#c9ad85';
      ctx.fillRect(0, 0, 256, 512);
      ctx.fillStyle = '#a7654c';
      ctx.fillRect(0, 0, 256, 18);
      ctx.fillRect(0, 494, 256, 18);
      ctx.fillStyle = '#617a72';
      ctx.fillRect(0, 24, 256, 6);
      ctx.fillRect(0, 482, 256, 6);
      // Kilim diamonds down the centre.
      for (let y = 46; y < 470; y += 74) {
        ctx.strokeStyle = 'rgba(112, 74, 57, 0.55)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(128, y);
        ctx.lineTo(178, y + 32);
        ctx.lineTo(128, y + 64);
        ctx.lineTo(78, y + 32);
        ctx.closePath();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(83, 110, 101, 0.5)';
        ctx.beginPath();
        ctx.moveTo(128, y + 10);
        ctx.lineTo(162, y + 32);
        ctx.lineTo(128, y + 54);
        ctx.lineTo(94, y + 32);
        ctx.closePath();
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1;
      for (let x = 18; x < 256; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 512);
        ctx.stroke();
      }
    });
    const runner = new THREE.Mesh(
      new THREE.PlaneGeometry(3.0, 6.4),
      new THREE.MeshStandardMaterial({ map: runnerTex, roughness: 1 }),
    );
    runner.rotation.x = -Math.PI / 2;
    runner.position.set(0.15, 0.028, 0.45);
    runner.receiveShadow = true;
    this.scene.add(runner);
  }

  private addCity() {
    const city = new THREE.Group();
    this.scene.add(city);

    let seed = 8171;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const tower = (
      x: number,
      z: number,
      width: number,
      depth: number,
      height: number,
      style: number,
    ) => {
      const cols = Math.max(3, Math.round(width / 1.5));
      const rows = Math.max(5, Math.round(height / 2.1));
      const map = makeFacadeTexture(style, cols, rows, (seed = seed + 1));
      const side = new THREE.MeshStandardMaterial({
        map,
        roughness: style === 0 ? 0.5 : 0.86,
        metalness: style === 0 ? 0.2 : 0.04,
      });
      const roof = new THREE.MeshStandardMaterial({
        color: ROOF_TONES[style % ROOF_TONES.length],
        roughness: 0.94,
      });
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(width * 0.7, height * 0.58, depth * 0.7),
        [side, side, roof, roof, side, side],
      );
      const h = height * 0.58;
      body.position.set(x, -30 + h / 2, z);
      city.add(body);

      const top = -30 + h;
      city.add(
        box(
          width * 0.7 + 0.18,
          0.18,
          depth * 0.7 + 0.18,
          ROOF_TONES[style % ROOF_TONES.length],
          x,
          top + 0.09,
          z,
        ),
      );

      // Rooftop plant: enough silhouette to read as a real city roof.
      if (rand() > 0.4) {
        city.add(
          box(
            width * 0.2,
            0.4,
            depth * 0.2,
            '#8b8d87',
            x + (rand() - 0.5) * width * 0.2,
            top + 0.36,
            z + (rand() - 0.5) * depth * 0.2,
          ),
        );
      }
      if (rand() > 0.62) {
        const tank = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.32, 0.7, 10),
          mat('#9b978c'),
        );
        tank.position.set(
          x + (rand() - 0.5) * width * 0.35,
          top + 0.45,
          z + (rand() - 0.5) * depth * 0.35,
        );
        city.add(tank);
      }
      if (rand() > 0.78) {
        city.add(
          box(0.07, 0.8 + rand() * 1.4, 0.07, '#777b78', x, top + 0.6, z),
        );
      }
    };

    // Back skyline. The centre is left lower so the glass keeps a long view;
    // taller neighbours frame the corners.
    const backRows = [
      { z: -27, xs: [-36, -28, 28, 36], h: [14, 20] },
      {
        z: -41,
        xs: [-47, -38, -29, -20, -10, 11, 21, 31, 42, 52],
        h: [13, 20],
      },
      {
        z: -59,
        xs: [-55, -45, -34, -23, -11, 1, 13, 25, 37, 49, 60],
        h: [12, 19],
      },
      {
        z: -82,
        xs: [-66, -54, -42, -29, -16, -2, 12, 26, 40, 54, 68],
        h: [11, 18],
      },
    ];
    for (const row of backRows) {
      for (const x of row.xs) {
        const width = 4.2 + rand() * 3.8;
        const depth = 4.2 + rand() * 4.0;
        const height = row.h[0] + rand() * (row.h[1] - row.h[0]);
        tower(
          x + (rand() - 0.5) * 2.2,
          row.z + (rand() - 0.5) * 3.0,
          width,
          depth,
          height,
          Math.floor(rand() * 4),
        );
      }
    }

    // Left-hand skyline, seen through the second glass wall.
    const leftRows = [
      { x: -35, zs: [-21, -11, 15, 25], h: [14, 20] },
      { x: -51, zs: [-31, -19, -7, 5, 17, 29, 40], h: [13, 20] },
      { x: -70, zs: [-38, -25, -12, 2, 16, 30, 43], h: [12, 19] },
      { x: -92, zs: [-46, -32, -18, -4, 10, 24, 38, 51], h: [11, 18] },
    ];
    for (const row of leftRows) {
      for (const z of row.zs) {
        const width = 4.2 + rand() * 4.0;
        const depth = 4.2 + rand() * 3.8;
        const height = row.h[0] + rand() * (row.h[1] - row.h[0]);
        tower(
          row.x + (rand() - 0.5) * 3.0,
          z + (rand() - 0.5) * 2.4,
          width,
          depth,
          height,
          Math.floor(rand() * 4),
        );
      }
    }

    // Lower rooftops just beyond the open cutaway edges. These make the drop
    // legible: from this floor you look down onto other people's roofs.
    const nearRows = [
      { z: 22, xs: [-8, 1, 10, 20, 30], h: [11, 16] },
      { z: 33, xs: [-15, -5, 6, 17, 28, 39], h: [9, 15] },
    ];
    for (const row of nearRows) {
      for (const x of row.xs) {
        tower(
          x + (rand() - 0.5) * 2,
          row.z + (rand() - 0.5) * 2.4,
          4.5 + rand() * 3.4,
          4.5 + rand() * 3.4,
          row.h[0] + rand() * (row.h[1] - row.h[0]),
          Math.floor(rand() * 4),
        );
      }
    }
    for (const z of [7, 18, 29]) {
      tower(
        24 + (rand() - 0.5) * 2.4,
        z + (rand() - 0.5) * 2,
        4.5 + rand() * 3.4,
        4.5 + rand() * 3.4,
        11 + rand() * 5,
        Math.floor(rand() * 4),
      );
    }

    // Two landmarks give the skyline a sense of place.
    // A slender spire tower.
    tower(-14, -39, 4.4, 4.4, 48, 0);
    const spireTop = -30 + 48 * 0.58;
    const crown = new THREE.Mesh(
      new THREE.ConeGeometry(1.8, 4.6, 8),
      mat('#7f8f96', { metalness: 0.25, roughness: 0.55 }),
    );
    crown.position.set(-14, spireTop + 2.3, -39);
    city.add(crown);
    city.add(box(0.1, 5.2, 0.1, '#d5cec0', -14, spireTop + 6.4, -39));
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshBasicMaterial({ color: '#e46a55' }),
    );
    beacon.position.set(-14, spireTop + 9.0, -39);
    city.add(beacon);

    // A stepped, warm-stone deco tower.
    const decoX = 25;
    const decoZ = -36;
    tower(decoX, decoZ, 9.2, 8.4, 36, 1);
    const decoTop = -30 + 36 * 0.58;
    city.add(box(7.0, 3.0, 6.8, '#bdae96', decoX, decoTop + 1.5, decoZ));
    city.add(box(5.0, 2.6, 5.2, '#c6b8a1', decoX, decoTop + 4.3, decoZ));
    city.add(box(3.2, 2.2, 3.6, '#cfc2ac', decoX, decoTop + 6.7, decoZ));
    city.add(box(0.16, 3.4, 0.16, '#8e8779', decoX, decoTop + 9.5, decoZ));

    // A hazy far ground, mostly read as atmosphere below the cutaway.
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(220, 220),
      new THREE.MeshStandardMaterial({ color: '#a9b0ac', roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -30.5;
    city.add(ground);
  }

  private addDesk(x: number) {
    this.shadowUnder(x, -4.35, 2.7, 1.6, 0.55);
    this.shadowUnder(x, -3.2, 0.9, 0.9, 0.42);
    // Slim oak desktop on a dark steel frame.
    this.scene.add(box(2.25, 0.08, 0.92, '#c9a271', x, 0.77, -4.45));
    for (const [lx, lz] of [
      [-1.03, -0.38],
      [1.03, -0.38],
      [-1.03, 0.38],
      [1.03, 0.38],
    ]) {
      this.scene.add(
        box(0.055, 0.74, 0.055, '#3c4142', x + lx, 0.37, -4.45 + lz),
      );
    }
    this.scene.add(box(2.12, 0.05, 0.06, '#3c4142', x, 0.5, -4.45));

    // Monitor on a low arm, with the screen facing into the room.
    this.scene.add(box(0.05, 0.3, 0.05, '#2f3437', x, 0.96, -4.6));
    this.scene.add(box(0.34, 0.025, 0.2, '#2f3437', x, 0.8, -4.58));
    this.scene.add(box(0.98, 0.56, 0.045, '#22272b', x, 1.27, -4.62));
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 0.46),
      new THREE.MeshStandardMaterial({
        color: x === -6 ? '#9fd8c4' : x === 2 ? '#a8c8e6' : '#b9d2df',
        emissive: x === -6 ? '#8fd0bb' : '#87aecb',
        emissiveIntensity: 0.5,
        roughness: 0.3,
      }),
    );
    glow.position.set(x, 1.27, -4.595);
    this.scene.add(glow);

    // A rust or teal task chair, so the row of desks has some life.
    const chairColor = x === 2 ? '#3f6f68' : x === 6 ? '#8a5b45' : '#4a5a63';
    const chair = makeTaskChair(chairColor);
    chair.position.set(x, 0, -3.22);
    this.scene.add(chair);

    // Desk clutter.
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.06, 0.12, 10),
      mat(x === 6 ? '#c06a4a' : '#ece4d5'),
    );
    mug.position.set(x + 0.76, 0.85, -4.25);
    this.scene.add(mug);
    const papers = box(0.42, 0.015, 0.3, '#f2eadb', x - 0.76, 0.835, -4.3);
    papers.rotation.y = 0.2;
    this.scene.add(papers);
    if (x === 2) {
      // Iris gets a second screen; this is the data corner.
      this.scene.add(box(0.72, 0.44, 0.04, '#22272b', x + 0.7, 1.18, -4.7));
      const glow2 = new THREE.Mesh(
        new THREE.PlaneGeometry(0.62, 0.35),
        new THREE.MeshStandardMaterial({
          color: '#9fd8c4',
          emissive: '#86cbb8',
          emissiveIntensity: 0.44,
        }),
      );
      glow2.position.set(x + 0.7, 1.18, -4.675);
      this.scene.add(glow2);
    }
  }

  private addBoard() {
    // A whiteboard mounted on the walnut media panel. The interactive coords
    // and the halo anchors are unchanged so board focus and walking still line
    // up with the rest of the game.
    this.scene.add(box(0.09, 2.02, 3.56, '#4b4034', -9.62, 1.85, -1.1));
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(3.3, 1.8),
      new THREE.MeshStandardMaterial({ color: '#f8f5ec', roughness: 0.9 }),
    );
    board.rotation.y = Math.PI / 2;
    board.position.set(-9.55, 1.85, -1.1);
    this.scene.add(board);

    // Marker tray.
    this.scene.add(box(0.12, 0.05, 3.2, '#c9bda9', -9.5, 0.9, -1.1));
    for (const [z, color] of [
      [-1.7, '#d96c8a'],
      [-1.5, '#4f7b52'],
      [-1.3, '#3a5f8a'],
    ] as [number, string][]) {
      const marker = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 0.22, 8),
        mat(color),
      );
      marker.rotation.x = Math.PI / 2;
      marker.position.set(-9.48, 0.94, z);
      this.scene.add(marker);
    }

    // A thin additive frame around the board. It is hidden until the next
    // suggested action is a card, then it pulses so the board is easy to find
    // from across the office.
    this.boardHaloMat = new THREE.MeshBasicMaterial({
      color: '#ffb347',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const halo = new THREE.Group();
    const t = 0.08;
    const hw = 3.95;
    const hh = 2.35;
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(t, t, hw),
      this.boardHaloMat,
    );
    top.position.y = hh / 2;
    const bottom = new THREE.Mesh(
      new THREE.BoxGeometry(t, t, hw),
      this.boardHaloMat,
    );
    bottom.position.y = -hh / 2;
    const left = new THREE.Mesh(
      new THREE.BoxGeometry(t, hh, t),
      this.boardHaloMat,
    );
    left.position.z = -hw / 2;
    const right = new THREE.Mesh(
      new THREE.BoxGeometry(t, hh, t),
      this.boardHaloMat,
    );
    right.position.z = hw / 2;
    halo.add(top, bottom, left, right);
    halo.position.set(-9.44, 1.85, -1.1);
    halo.visible = false;
    this.scene.add(halo);
    this.boardHalo = halo;

    // A matching floor ring at the spot where you stand to open the board.
    this.boardFloorMat = new THREE.MeshBasicMaterial({
      color: '#ffcf6a',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    this.boardFloorRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.7, 32),
      this.boardFloorMat,
    );
    this.boardFloorRing.rotation.x = -Math.PI / 2;
    this.boardFloorRing.position.set(-8.4, 0.03, -1.1);
    this.boardFloorRing.visible = false;
    this.scene.add(this.boardFloorRing);

    const noteColors = ['#f2c15c', '#e8788a', '#6fb7a5', '#8da7e8', '#f2a65a'];
    for (let i = 0; i < 7; i++) {
      const note = new THREE.Mesh(
        new THREE.PlaneGeometry(0.34, 0.34),
        new THREE.MeshStandardMaterial({
          color: noteColors[i % noteColors.length],
          roughness: 0.95,
        }),
      );
      note.rotation.y = Math.PI / 2;
      note.rotation.z = (((i * 7) % 5) - 2) * 0.035;
      note.position.set(
        -9.5,
        1.35 + (i % 3) * 0.48,
        -2.35 + Math.floor(i / 3) * 0.65 + (i % 3) * 0.22,
      );
      this.scene.add(note);
    }

    this.boardLabel = document.createElement('div');
    this.boardLabel.className = 'board-label';
    this.boardLabel.textContent = 'THE BOARD · NOW 1/3';
    const label = new CSS2DObject(this.boardLabel);
    label.position.set(-9.2, 1.85, -1.1);
    this.scene.add(label);

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 2.2, 3.8),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    hit.position.set(-9.55, 1.85, -1.1);
    hit.userData = { kind: 'board' };
    this.scene.add(hit);
    this.interactive.push(hit);
  }

  private addKitchen() {
    this.shadowUnder(8.9, 0.6, 1.9, 4.5, 0.5);
    this.shadowUnder(8.95, 3.05, 1.4, 1.3, 0.44);
    // Dark walnut kitchen against the open edge, with a pale stone top and a
    // tall brushed-steel fridge.
    this.scene.add(box(1.4, 0.9, 4.2, '#4f3e30', 8.9, 0.45, 0.6));
    this.scene.add(box(0.06, 0.78, 4.05, '#453528', 8.17, 0.5, 0.6));
    this.scene.add(box(1.52, 0.08, 4.32, '#e9e3d6', 8.9, 0.94, 0.6));
    this.scene.add(box(1.5, 0.04, 4.3, '#d7d0c2', 8.9, 0.2, 0.6));
    for (let z = -1.2; z < 2.6; z += 0.82) {
      this.scene.add(box(0.03, 0.6, 0.03, '#c8ab74', 8.16, 0.62, z));
    }
    const fridge = box(1.08, 1.92, 0.98, '#cfd5d3', 8.95, 0.96, 3.05);
    this.scene.add(fridge);
    this.scene.add(box(0.05, 0.62, 0.05, '#8c9695', 8.4, 1.2, 2.7));
    this.scene.add(box(0.05, 0.62, 0.05, '#8c9695', 8.4, 1.2, 3.0));

    // Coffee machine.
    this.scene.add(box(0.58, 0.78, 0.52, '#2e3337', 8.52, 1.38, -1.0));
    this.scene.add(box(0.44, 0.1, 0.02, '#d8b26e', 8.52, 1.56, -0.73));
    this.scene.add(box(0.36, 0.18, 0.02, '#7fd0c2', 8.52, 1.38, -0.73));
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.06, 0.15, 12),
      mat('#f0e8da'),
    );
    cup.position.set(8.52, 1.06, -0.68);
    this.scene.add(cup);

    // A bowl of fruit and a kettle give the counter some life.
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.16, 0.12, 18),
      mat('#cfc6b6'),
    );
    bowl.position.set(8.72, 1.03, 1.65);
    this.scene.add(bowl);
    for (const [dz, color] of [
      [-0.08, '#d98a4a'],
      [0.08, '#a8b94f'],
      [0, '#c65a4e'],
    ] as [number, string][]) {
      const fruit = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 10, 8),
        mat(color),
      );
      fruit.position.set(8.72, 1.13, 1.65 + dz);
      this.scene.add(fruit);
    }

    this.coffeeLabel = document.createElement('div');
    this.coffeeLabel.className = 'coffee-label';
    this.coffeeLabel.textContent = 'COFFEE';
    const label = new CSS2DObject(this.coffeeLabel);
    label.position.set(8.3, 2.15, -1.0);
    this.scene.add(label);

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 1.0, 0.8),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    hit.position.set(8.5, 1.35, -1.0);
    hit.userData = { kind: 'coffee' };
    this.scene.add(hit);
    this.interactive.push(hit);

    // The player's laptop, day calendar and notebook.
    const calendarTexture = canvasTexture(320, 230, (ctx) => {
      ctx.fillStyle = '#f8f3e8';
      ctx.fillRect(0, 0, 320, 230);
      ctx.fillStyle = '#2f7d6b';
      ctx.fillRect(0, 0, 320, 48);
      ctx.fillStyle = '#f6f1e6';
      ctx.font = '700 22px Fredoka, Nunito, sans-serif';
      ctx.fillText('MONDAY', 18, 33);
      ctx.textAlign = 'right';
      ctx.font = '700 12px Fredoka, Nunito, sans-serif';
      ctx.fillText('DAY 1', 300, 31);
      ctx.textAlign = 'left';

      ctx.strokeStyle = 'rgba(74, 56, 38, 0.2)';
      ctx.lineWidth = 1;
      for (const x of [80, 160, 240]) {
        ctx.beginPath();
        ctx.moveTo(x, 48);
        ctx.lineTo(x, 230);
        ctx.stroke();
      }
      for (const y of [90, 132, 174, 216]) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(320, y);
        ctx.stroke();
      }

      const blocks: [number, number, number, number, string][] = [
        [10, 58, 58, 26, '#ffcf6a'],
        [82, 58, 58, 26, '#8fe0d0'],
        [10, 100, 58, 26, '#b8a6ff'],
        [82, 100, 58, 26, '#ff92a3'],
        [164, 142, 58, 26, '#a6e38a'],
        [246, 184, 58, 26, '#ffcf6a'],
      ];
      for (const [x, y, w, h, fill] of blocks) {
        ctx.fillStyle = fill;
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = 'rgba(43, 34, 14, 0.24)';
        ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      }
    });
    const calendar = new THREE.Mesh(
      new THREE.PlaneGeometry(0.36, 0.26),
      new THREE.MeshStandardMaterial({ map: calendarTexture, roughness: 0.95 }),
    );
    calendar.rotation.x = -Math.PI / 2;
    calendar.position.set(-6.55, 0.816, -4.18);
    calendar.castShadow = true;
    calendar.receiveShadow = true;
    this.scene.add(calendar);

    const notebook = new THREE.Group();
    notebook.add(box(0.3, 0.035, 0.22, '#efe5d2', 0, 0, 0));
    notebook.add(box(0.31, 0.018, 0.23, '#2f574f', 0, 0.026, 0));
    notebook.add(box(0.12, 0.004, 0.07, '#f6f1e6', -0.04, 0.037, 0));
    notebook.add(box(0.018, 0.004, 0.08, '#ff92a3', 0.13, 0.038, 0));
    notebook.position.set(-5.5, 0.828, -4.18);
    notebook.rotation.y = -0.12;
    this.scene.add(notebook);

    this.scene.add(box(0.6, 0.03, 0.42, '#3a4046', -6, 0.84, -4.25));
    const lid = box(0.6, 0.4, 0.03, '#3a4046', -6, 1.03, -4.46);
    lid.rotation.x = -0.18;
    this.scene.add(lid);
    const lapGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.52, 0.32),
      new THREE.MeshStandardMaterial({
        color: '#9fe0cf',
        emissive: '#9fe0cf',
        emissiveIntensity: 0.6,
      }),
    );
    lapGlow.position.set(-6, 1.04, -4.44);
    lapGlow.rotation.x = -0.18;
    this.scene.add(lapGlow);

    this.deskLabel = document.createElement('div');
    this.deskLabel.className = 'desk-label';
    this.deskLabel.textContent = 'YOUR DESK';
    this.deskLabel.style.display = 'none';
    const dl = new CSS2DObject(this.deskLabel);
    dl.position.set(-6, 1.8, -4.25);
    this.scene.add(dl);

    this.deskRingMat = new THREE.MeshBasicMaterial({
      color: '#ffcf6a',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    this.deskRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.7, 32),
      this.deskRingMat,
    );
    this.deskRing.rotation.x = -Math.PI / 2;
    this.deskRing.position.set(-6, 0.03, -3.3);
    this.deskRing.visible = false;
    this.scene.add(this.deskRing);

    const deskHit = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 0.8, 0.9),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    deskHit.position.set(-6, 1.0, -4.3);
    deskHit.userData = { kind: 'desk' };
    this.scene.add(deskHit);
    this.interactive.push(deskHit);
  }

  private addMeetingNook() {
    // Soft teal rug under an oval oak table.
    const rugTex = canvasTexture(512, 320, (ctx) => {
      ctx.fillStyle = '#587771';
      ctx.fillRect(0, 0, 512, 320);
      ctx.strokeStyle = 'rgba(230, 238, 231, 0.45)';
      ctx.lineWidth = 10;
      ctx.strokeRect(16, 16, 480, 288);
      ctx.strokeStyle = 'rgba(40, 62, 58, 0.25)';
      ctx.lineWidth = 2;
      for (let y = 46; y < 288; y += 20) {
        ctx.beginPath();
        ctx.moveTo(32, y);
        ctx.lineTo(480, y);
        ctx.stroke();
      }
    });
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(6.4, 3.8),
      new THREE.MeshStandardMaterial({ map: rugTex, roughness: 1 }),
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(5.0, 0.02, 4.1);
    this.scene.add(rug);

    this.shadowUnder(5.2, 4.1, 3.4, 1.9, 0.48);
    this.shadowUnder(3.45, 3.5, 0.8, 0.8, 0.34);
    this.shadowUnder(6.95, 3.5, 0.8, 0.8, 0.34);
    this.shadowUnder(3.45, 4.7, 0.8, 0.8, 0.34);
    this.shadowUnder(6.95, 4.7, 0.8, 0.8, 0.34);

    const tableTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.82, 0.82, 0.1, 36),
      mat('#9a7351', { roughness: 0.62 }),
    );
    tableTop.scale.set(2.0, 1, 1);
    tableTop.position.set(5.2, 0.76, 4.1);
    this.scene.add(tableTop);
    const tableBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.44, 0.68, 18),
      mat('#76583f'),
    );
    tableBase.position.set(5.2, 0.36, 4.1);
    this.scene.add(tableBase);

    // Four leather chairs around the table.
    for (const [x, z, rot] of [
      [3.45, 3.5, 0.18],
      [6.95, 3.5, -0.18],
      [3.45, 4.7, 0.12],
      [6.95, 4.7, -0.12],
    ]) {
      const chair = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.28, 0.1, 16),
        mat('#8b5c43'),
      );
      chair.position.set(x, 0.47, z);
      chair.rotation.y = rot;
      this.scene.add(chair);
      const back = box(0.55, 0.5, 0.1, '#7a4f3b', x, 0.72, z + 0.25);
      back.rotation.y = rot;
      this.scene.add(back);
    }

    // Laptop and notebook on the table.
    this.scene.add(box(0.45, 0.03, 0.32, '#3a4046', 4.7, 0.83, 4.05));
    this.scene.add(box(0.35, 0.02, 0.25, '#f1e9dc', 5.9, 0.82, 4.15));
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.05, 0.11, 10),
      mat('#e7e0d2'),
    );
    cup.position.set(5.5, 0.87, 3.85);
    this.scene.add(cup);
  }

  private createPlayerAt(pos: THREE.Vector3, rotationY: number) {
    // CSS2D labels survive a group removal in the renderer cache. Clear any
    // stale player label so a rebuild never leaves two names in the office.
    this.container
      .querySelectorAll('.player-label')
      .forEach((el) => el.remove());
    this.playerLabel = null;
    const group = makeCharacter(this.playerLook, true);
    group.position.copy(pos);
    group.rotation.y = rotationY;
    this.scene.add(group);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.38, 0.46, 32),
      new THREE.MeshBasicMaterial({
        color: '#8fe0cb',
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.015;
    group.add(ring);
    this.playerRing = ring;

    const label = document.createElement('div');
    label.className = 'player-label';
    label.textContent = this.playerName;
    this.playerLabel = label;
    const obj = new CSS2DObject(label);
    obj.position.set(0, 2.2, 0);
    group.add(obj);

    this.player = group;
  }

  private buildPlayer() {
    this.createPlayerAt(new THREE.Vector3(-6, 0, -2.5), Math.PI);
    if (this.follow) {
      this.camera.position.set(
        this.player.position.x + 8,
        10.5,
        this.player.position.z + 8,
      );
      this.camera.lookAt(this.player.position.x, 1.0, this.player.position.z);
    }
  }

  /** Start each new day at the player's desk, beside the calendar. */
  private placePlayerAtDesk() {
    this.player.position.set(-6, 0, -2.5);
    this.player.rotation.y = Math.PI;
    this.target = null;
    this.pendingAction = null;
    this.moving = false;
    this.walkPhase = 0;
    this.renderer.shadowMap.needsUpdate = true;
    if (this.paused) this.renderOnce();
  }

  /** Stand beside Dana at the meeting nook so the brief reads as a chat. */
  private placePlayerForBriefing() {
    const dana = this.npcs.get('dana');
    if (!dana) return;
    const d = dana.group.position;
    // Dana stands in front of the meeting table. Stand just to her right,
    // clear of the table and chairs, and turn to face her.
    const x = d.x + 0.95;
    const z = d.z;
    this.player.position.set(x, 0, z);
    this.target = null;
    this.pendingAction = null;
    this.moving = false;
    this.walkPhase = 0;
    this.renderer.shadowMap.needsUpdate = true;
    if (this.paused) this.renderOnce();
  }

  /** Put the player at the demo table if a saved arrival is restored. */
  private placePlayerForDemo() {
    this.player.position.set(6.3, 0, 5.45);
    this.player.rotation.y = Math.atan2(5.2 - 6.3, 4.1 - 5.45);
    this.target = null;
    this.pendingAction = null;
    this.moving = false;
    this.walkPhase = 0;
    this.renderer.shadowMap.needsUpdate = true;
    if (this.paused) this.renderOnce();
  }

  /** Turn the player and the other person toward each other for a scene. */
  private faceEachOther(actor: ActorId) {
    const npc = this.npcs.get(actor);
    if (!npc) return;
    const n = npc.group.position;
    const p = this.player.position;
    this.player.rotation.y = Math.atan2(n.x - p.x, n.z - p.z);
    npc.group.rotation.y = Math.atan2(p.x - n.x, p.z - n.z);
    this.renderer.shadowMap.needsUpdate = true;
    if (this.paused) this.renderOnce();
  }

  setPlayerLook(look: CharacterLook) {
    this.playerLook = look;
    if (!this.player) return;
    const pos = this.player.position.clone();
    const rotationY = this.player.rotation.y;
    this.scene.remove(this.player);
    this.createPlayerAt(pos, rotationY);
    this.renderer.shadowMap.needsUpdate = true;
    if (this.paused) this.renderOnce();
  }

  private buildNpcs() {
    for (const actor of Object.keys(ACTORS) as ActorId[]) {
      const info = ACTORS[actor];
      // Everyone is approachable. The game state decides whether the
      // interaction is a real conversation, a small-talk line or Dana's brief.
      const talkable = true;
      const group = makeCharacter({
        bodyColor: info.color,
        skin: info.skin,
        hair: info.hair,
        hairStyle: info.hairStyle,
        build: info.build,
        glasses: info.glasses,
        beard: info.beard,
        skirt: info.skirt,
        outfit: info.outfit,
      });
      group.position.set(info.spawn[0], 0, info.spawn[1]);
      const cam = this.camera.position;
      group.rotation.y = Math.atan2(
        cam.x - info.spawn[0],
        cam.z - info.spawn[1],
      );
      this.scene.add(group);

      const name = document.createElement('div');
      name.className = 'npc-label';
      name.innerHTML = `<strong>${info.name}</strong><span>${info.role}</span>`;
      const nameObj = new CSS2DObject(name);
      nameObj.position.set(0, 2.35, 0);
      group.add(nameObj);

      const mood = document.createElement('div');
      mood.className = 'npc-mood';
      mood.textContent = '';
      const moodObj = new CSS2DObject(mood);
      moodObj.position.set(0, 2.9, 0);
      // The CSS2D renderer toggles element display from object visibility, so
      // hide the empty bubble on the object rather than the element.
      moodObj.visible = false;
      group.add(moodObj);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.5, 24),
        new THREE.MeshBasicMaterial({
          color: '#f2c15c',
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.02;
      group.add(ring);

      if (talkable) {
        const hit = new THREE.Mesh(
          new THREE.CylinderGeometry(0.5, 0.5, 1.6, 12),
          new THREE.MeshBasicMaterial({
            transparent: true,
            opacity: 0,
            depthWrite: false,
          }),
        );
        hit.position.set(info.spawn[0], 0.9, info.spawn[1]);
        hit.userData = { kind: 'talk', actor };
        this.scene.add(hit);
        this.interactive.push(hit);
      }

      this.npcs.set(actor, {
        actor,
        group,
        baseY: 0,
        phase: Math.random() * Math.PI * 2,
        label: name,
        mood,
        moodObj,
        ring,
        talkable,
        tone: 'none',
        walk: null,
      });
    }
    this.buildDemoGuests();
  }

  /**
   * The two Cedar & Salt visitors named on the arrival card. They are hidden
   * until the demo begins and then walk in to the boardroom-style table.
   */
  private buildDemoGuests() {
    for (const guest of DEMO_GUESTS) {
      const group = makeCharacter(guest.look);
      group.position.set(guest.from[0], 0, guest.from[1]);
      group.visible = false;

      const label = document.createElement('div');
      label.className = 'npc-label demo-guest';
      label.innerHTML = `<strong>${guest.name}</strong><span>${guest.role}</span>`;
      label.style.display = 'none';
      const labelObj = new CSS2DObject(label);
      labelObj.position.set(0, 2.35, 0);
      group.add(labelObj);

      this.scene.add(group);
      this.demoGuests.push({
        id: guest.id,
        group,
        label,
        seat: new THREE.Vector3(guest.seat[0], 0, guest.seat[1]),
        speed: guest.speed,
        phase: Math.random() * Math.PI * 2,
        walk: null,
      });
    }
  }

  /**
   * Send the demo's people to the meeting table. Called as the player heads
   * into the room, and again harmlessly if a saved arrival is restored.
   */
  gatherForDemo() {
    if (this.demoGather) return;
    this.demoGather = true;
    this.demoGatherDone = false;
    this.keys.clear();
    this.target = null;
    this.pendingAction = null;
    this.moving = false;

    const dana = this.npcs.get('dana');
    const marcus = this.npcs.get('marcus');
    if (dana) this.startNpcWalk(dana, 5.2, 5.5, 3.4);
    if (marcus) this.startNpcWalk(marcus, 7.8, 4.3, 4.6);

    for (const guest of this.demoGuests) {
      guest.group.visible = true;
      guest.label.style.display = '';
      this.startGuestWalk(guest);
    }

    if (this.prefersReducedMotion) {
      this.snapDemoGather();
    } else {
      this.renderer.shadowMap.needsUpdate = true;
      this.startLoop();
    }
  }

  private startNpcWalk(npc: NpcView, x: number, z: number, speed: number) {
    npc.walk = {
      target: new THREE.Vector3(x, 0, z),
      speed,
      walkPhase: 0,
    };
  }

  private startGuestWalk(guest: DemoGuest) {
    guest.walk = {
      target: guest.seat.clone(),
      speed: guest.speed,
      walkPhase: 0,
    };
  }

  /** No animation preference: put everyone in place before the card shows. */
  private snapDemoGather() {
    for (const [, npc] of this.npcs) {
      if (!npc.walk) continue;
      npc.group.position.set(npc.walk.target.x, 0, npc.walk.target.z);
      npc.walk = null;
      this.resetWalkLegs(npc.group);
    }
    for (const guest of this.demoGuests) {
      if (!guest.walk) continue;
      guest.group.position.set(guest.walk.target.x, 0, guest.walk.target.z);
      guest.walk = null;
      this.resetWalkLegs(guest.group);
    }
    this.demoGatherDone = true;
    this.renderer.shadowMap.needsUpdate = true;
  }

  private advanceWalk(
    group: THREE.Group,
    walk: WalkMotion,
    dt: number,
  ): boolean {
    const dx = walk.target.x - group.position.x;
    const dz = walk.target.z - group.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05) {
      group.position.set(walk.target.x, 0, walk.target.z);
      this.resetWalkLegs(group);
      return true;
    }
    const step = Math.min(walk.speed * dt, dist);
    group.position.x += (dx / dist) * step;
    group.position.z += (dz / dist) * step;
    walk.walkPhase += dt * 11;
    group.position.y = Math.abs(Math.sin(walk.walkPhase)) * 0.045;
    group.rotation.y = this.lerpAngle(
      group.rotation.y,
      Math.atan2(dx, dz),
      0.25,
    );
    const swing = Math.sin(walk.walkPhase) * 0.7;
    const legL = group.userData.legL as THREE.Group | undefined;
    const legR = group.userData.legR as THREE.Group | undefined;
    if (legL && legR) {
      const ease = 1 - Math.pow(0.0001, dt);
      legL.rotation.x += (swing - legL.rotation.x) * ease;
      legR.rotation.x += (-swing - legR.rotation.x) * ease;
    }
    return false;
  }

  private resetWalkLegs(group: THREE.Group) {
    const legL = group.userData.legL as THREE.Group | undefined;
    const legR = group.userData.legR as THREE.Group | undefined;
    if (legL) legL.rotation.x = 0;
    if (legR) legR.rotation.x = 0;
  }

  private bindEvents() {
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerEnd);
    canvas.addEventListener('pointercancel', this.onPointerEnd);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    // Safari's own pinch gesture would zoom the page instead of the office.
    canvas.addEventListener('gesturestart', this.onGestureStart, {
      passive: false,
    });
    canvas.addEventListener('gesturechange', this.onGestureStart, {
      passive: false,
    });
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('focus', this.onWindowFocus);
  }

  private onGestureStart = (ev: Event) => {
    ev.preventDefault();
  };

  private onPointerDown = (ev: PointerEvent) => {
    if (ev.pointerType === 'touch') {
      const wasPinching = this.pinch.active;
      const contact = this.pinch.add(ev.pointerId, {
        x: ev.clientX,
        y: ev.clientY,
      });
      this.pinching = this.pinch.active;
      if (this.pinching) {
        // The first finger may already have started a tap-to-walk. A pinch
        // takes over the gesture and must not send the player anywhere.
        if (!wasPinching) {
          this.cancelWalk();
          this.pinchDistance = contact?.distance ?? 0;
        }
        return;
      }
      if (this.paused) return;
    } else if (this.paused || ev.button !== 0) {
      return;
    }

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const hits = this.raycaster.intersectObjects(this.interactive, false);
    if (hits.length > 0) {
      const data = hits[0].object.userData as {
        kind: string;
        actor?: ActorId;
      };
      if (data.kind === 'talk' && data.actor) {
        this.walkToNpc(data.actor);
        return;
      }
      if (data.kind === 'board') {
        this.walkTo(-8.4, -1.1, { kind: 'board' });
        return;
      }
      if (data.kind === 'coffee') {
        this.walkTo(7.4, -1.0, { kind: 'coffee' });
        return;
      }
      if (data.kind === 'desk') {
        this.walkTo(-6, -2.5, { kind: 'desk' });
        return;
      }
    }

    const floorHit = this.raycaster.intersectObject(this.floor, false);
    if (floorHit.length > 0) {
      const p = floorHit[0].point;
      this.walkTo(
        Math.max(BOUNDS.minX, Math.min(BOUNDS.maxX, p.x)),
        Math.max(BOUNDS.minZ, Math.min(BOUNDS.maxZ, p.z)),
      );
    }
  };

  private onPointerMove = (ev: PointerEvent) => {
    if (ev.pointerType === 'touch') {
      const contact = this.pinch.move(ev.pointerId, {
        x: ev.clientX,
        y: ev.clientY,
      });
      this.pinching = this.pinch.active;
      if (this.pinching && contact) this.updatePinch(contact);
      return;
    }
    if (this.paused) {
      this.renderer.domElement.style.cursor = 'default';
      return;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactive, false);
    this.renderer.domElement.style.cursor =
      hits.length > 0 ? 'pointer' : 'default';
  };

  private onPointerEnd = (ev: PointerEvent) => {
    if (ev.pointerType !== 'touch') return;
    this.pinch.remove(ev.pointerId);
    this.pinching = this.pinch.active;
    // A third finger can leave two different contacts behind. Rebase the
    // distance so the next move does not jump.
    this.pinchDistance = this.pinching
      ? (this.pinch.current()?.distance ?? 0)
      : 0;
  };

  private resetPinch() {
    this.pinch.clear();
    this.pinching = false;
    this.pinchDistance = 0;
  }

  private cancelWalk() {
    this.target = null;
    this.pendingAction = null;
    this.moving = false;
    this.stuckTime = 0;
  }

  private updatePinch(contact: PinchContact) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = clientToNdc(contact.midpoint, rect);
    if (!ndc) return;

    const previous = this.pinchDistance;
    this.pinchDistance = contact.distance;
    if (previous <= 0) return;

    // A game-owned focus takes precedence, and touch zoom only exists on the
    // stage or follow camera.
    if (this.stageMode && this.stageFocus) return;
    if (!this.stageMode && !this.follow) return;

    const next = pinchUserZoom(this.userZoom, previous, contact.distance);
    if (next === this.userZoom) return;
    this.applyUserZoom(
      next,
      ndc,
      rect.width / rect.height,
      !this.stageMode && this.follow,
    );
  }

  private applyUserZoom(
    next: number,
    ndc: { x: number; y: number },
    aspect: number,
    follow: boolean,
  ) {
    const baseView = follow ? FOLLOW_VIEW : this.stageBaseView(aspect);
    const focus = follow
      ? {
          x: this.player.position.x + (this.userFocus?.x ?? 0),
          y: 1.0,
          z: this.player.position.z + (this.userFocus?.z ?? 0),
        }
      : { x: this.userFocus?.x ?? 0, y: 1.1, z: this.userFocus?.z ?? 0 };
    const basis = follow ? this.followBasis : this.cameraBasis;
    const anchored = anchoredFocusAtNdc(
      focus,
      ndc,
      baseView / this.userZoom,
      baseView / next,
      aspect,
      basis,
    );
    this.userZoom = next;
    if (next <= USER_ZOOM_MIN) {
      this.userFocus = null;
    } else if (follow) {
      this.userFocus = {
        x: anchored.x - this.player.position.x,
        z: anchored.z - this.player.position.z,
      };
    } else {
      this.userFocus = { x: anchored.x, z: anchored.z };
    }
    this.applyCamera();
    this.renderer.shadowMap.needsUpdate = true;
    if (this.paused || !this.running) this.renderOnce();
  }

  /**
   * Plain wheel over the framed office zooms the wide shot around the cursor.
   * Ctrl+wheel (and trackpad pinch) is left alone so browser zoom still works,
   * and wheel over the rest of the page is not attached here at all.
   */
  private onWheel = (ev: WheelEvent) => {
    if (!this.stageMode || this.stageFocus) return;
    if (!isPlainWheelZoom(ev)) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    ev.preventDefault();
    const next = nextUserZoom(this.userZoom, ev.deltaY, ev.deltaMode);
    if (next === this.userZoom) return;
    const ndc = clientToNdc({ x: ev.clientX, y: ev.clientY }, rect);
    if (!ndc) return;
    this.applyUserZoom(next, ndc, rect.width / rect.height, false);
  };

  private onKeyDown = (ev: KeyboardEvent) => {
    const key = ev.key.toLowerCase();
    if (
      [
        'w',
        'a',
        's',
        'd',
        'arrowup',
        'arrowleft',
        'arrowdown',
        'arrowright',
      ].includes(key)
    ) {
      if (this.paused) return;
      this.keys.add(key);
      this.target = null;
      this.pendingAction = null;
      ev.preventDefault();
      return;
    }
    if (key === 'e' && !this.paused && this.nearby) {
      this.activateNearby();
      ev.preventDefault();
    }
  };

  private onKeyUp = (ev: KeyboardEvent) => {
    this.keys.delete(ev.key.toLowerCase());
  };

  private applyCamera() {
    if (this.disposed) return;
    const w = this.container.clientWidth;
    const h = Math.max(this.container.clientHeight, 1);
    const aspect = w / h;
    this.follow = !this.stageMode && (this.touch || aspect < 1.05);
    // The stage is taller and narrower than the full viewport. Without a
    // focus, widen the ortho view just enough to keep the whole office in
    // frame rather than cropping the edges of the room.
    const stageView = this.stageFocus
      ? this.stageBaseView(aspect)
      : this.stageBaseView(aspect) / this.userZoom;
    const view = this.stageMode
      ? stageView
      : this.follow
        ? FOLLOW_VIEW / this.userZoom
        : this.defaultView;

    this.camera.left = (-view * aspect) / 2;
    this.camera.right = (view * aspect) / 2;
    // Keep the player in the middle of the map band that is actually visible
    // above the mobile plan sheet rather than the middle of the whole canvas.
    const safeShift =
      this.follow && !this.stageMode ? (this.safeBottom / (2 * h)) * view : 0;
    this.camera.top = view / 2 - safeShift;
    this.camera.bottom = -view / 2 - safeShift;
    this.camera.updateProjectionMatrix();

    if (!this.player) return;
    if (this.stageMode) {
      const x = this.stageFocus?.x ?? this.userFocus?.x ?? 0;
      const y = this.stageFocus?.y ?? 1.1;
      const z = this.stageFocus?.z ?? this.userFocus?.z ?? 0;
      this.camera.position.set(x + 13.5, y + 10.4, z + 13.5);
      this.camera.lookAt(x, y, z);
    } else if (this.follow) {
      const focusX = this.player.position.x + (this.userFocus?.x ?? 0);
      const focusZ = this.player.position.z + (this.userFocus?.z ?? 0);
      this.camera.position.set(
        focusX + FOLLOW_CAMERA_OFFSET.x,
        1.0 + FOLLOW_CAMERA_OFFSET.y,
        focusZ + FOLLOW_CAMERA_OFFSET.z,
      );
      this.camera.lookAt(focusX, 1.0, focusZ);
    } else {
      this.camera.position.set(13.5, 11.5, 13.5);
      this.camera.lookAt(0, 1.1, 0);
    }
  }

  private stageBaseView(aspect: number): number {
    return this.stageFocus
      ? this.defaultView / this.stageZoom
      : Math.max(this.defaultView, 22 / Math.max(aspect, 0.1));
  }

  private onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth;
    const h = Math.max(this.container.clientHeight, 1);
    this.applyCamera();
    this.renderer.setSize(w, h);
    this.labelRenderer.setSize(w, h);
    if (this.paused || !this.running) this.renderOnce();
  };

  private onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      this.resetPinch();
      this.stopLoop();
      return;
    }
    this.onWindowFocus();
  };

  private onWindowBlur = () => {
    this.resetPinch();
    this.stopLoop();
  };

  private onWindowFocus = () => {
    if (!this.paused || this.interlude) this.startLoop();
    else this.renderOnce();
  };

  private onContextLost = (event: Event) => {
    event.preventDefault();
    this.stopLoop();
  };

  private onContextRestored = () => {
    this.renderer.shadowMap.needsUpdate = true;
    if (!this.paused || this.interlude) this.startLoop();
    else this.renderOnce();
  };

  private walkTo(x: number, z: number, action: PendingAction | null = null) {
    this.target = new THREE.Vector3(x, 0, z);
    this.pendingAction = action;
    this.stuckTime = 0;
    this.lastPos.copy(this.player.position);
  }

  private walkToNpc(actor: ActorId) {
    const npc = this.npcs.get(actor);
    if (!npc?.talkable) return;
    const p = this.player.position;
    const n = npc.group.position;
    const dx = p.x - n.x;
    const dz = p.z - n.z;
    const len = Math.hypot(dx, dz) || 1;
    this.walkTo(n.x + (dx / len) * 0.85, n.z + (dz / len) * 0.85, {
      kind: 'talk',
      actor,
    });
  }

  private activateNearby() {
    if (!this.nearby) return;
    if (this.nearby.kind === 'talk') {
      this.callbacks.onTalk(this.nearby.actor);
    } else if (this.nearby.kind === 'board') {
      this.callbacks.onBoard();
    } else if (this.nearby.kind === 'coffee') {
      this.callbacks.onCoffee();
    } else if (this.nearby.kind === 'desk') {
      this.callbacks.onDesk();
    }
  }

  private promptFor(n: Nearby): InteractPrompt {
    const state = this.stateSnapshot;
    const prompt = (label: string, tapLabel: string): InteractPrompt =>
      this.touch ? { key: null, label: tapLabel } : { key: 'E', label };
    if (n.kind === 'talk') {
      const name = ACTORS[n.actor].name;
      if (state && !state.danaBriefed && n.actor === 'dana') {
        return prompt('Talk to Dana — the brief', 'Tap Dana for the brief');
      }
      const next = state ? getNextBooked(state) : null;
      if (state && state.danaBriefed && next === n.actor) {
        return prompt(
          `Talk to ${name} — 1 conversation`,
          `Tap ${name} — 1 conversation`,
        );
      }
      if (
        state &&
        state.danaBriefed &&
        state.booked.includes(n.actor) &&
        !getCompletedBooked(state).includes(n.actor)
      ) {
        return {
          key: null,
          label: `${name} is scheduled later — edit at your desk`,
        };
      }
      return prompt(`Say hi to ${name}`, `Tap ${name} to say hi`);
    }
    if (n.kind === 'board') {
      if (state && state.slotsLeft === 0) {
        return state.day === 3
          ? prompt('Go to the demo', 'Tap the board for the demo')
          : prompt('Commit the team focus', 'Tap the board to commit the team');
      }
      return prompt(
        'The board opens after your conversations',
        'The board opens after your conversations',
      );
    }
    if (n.kind === 'coffee') {
      return prompt('Make a coffee', 'Tap the coffee machine');
    }
    if (state && !state.danaBriefed) {
      return prompt(
        'Dana is waiting at the meeting nook',
        'Dana is waiting at the meeting nook',
      );
    }
    return prompt('Open your desk', 'Tap your desk for calendar or notebook');
  }

  private updateNearby() {
    const p = this.player.position;
    let best: Nearby | null = null;
    let bestD = Infinity;

    for (const [actor, npc] of this.npcs) {
      if (!npc.talkable) continue;
      const d = Math.hypot(
        p.x - npc.group.position.x,
        p.z - npc.group.position.z,
      );
      if (d < 1.9 && d < bestD) {
        best = { kind: 'talk', actor };
        bestD = d;
      }
    }
    const boardD = Math.hypot(p.x - -8.4, p.z - -1.1);
    if (boardD < 2.1 && boardD < bestD) {
      best = { kind: 'board' };
      bestD = boardD;
    }
    const coffeeD = Math.hypot(p.x - 7.4, p.z - -1.0);
    if (coffeeD < 2.0 && coffeeD < bestD) {
      best = { kind: 'coffee' };
      bestD = coffeeD;
    }
    const deskD = Math.hypot(p.x - -6, p.z - -3.3);
    if (deskD < 1.9 && deskD < bestD) {
      best = { kind: 'desk' };
    }

    this.nearby = best;
    for (const [, npc] of this.npcs) {
      const isNear = best?.kind === 'talk' && best.actor === npc.actor;
      const base = npc.tone === 'lead' ? 0.55 : npc.tone === 'later' ? 0.3 : 0;
      (npc.ring.material as THREE.MeshBasicMaterial).opacity = isNear
        ? Math.max(0.7, base)
        : base;
    }

    const prompt = best ? this.promptFor(best) : null;
    const promptId = prompt ? `${prompt.key ?? ''}\u0000${prompt.label}` : null;
    if (promptId !== this.lastPrompt) {
      this.lastPrompt = promptId;
      this.callbacks.onPrompt(prompt);
    }
  }

  private collide(pos: THREE.Vector3) {
    const r = 0.34;
    for (const o of this.obstacles) {
      const cx = Math.max(o.minX, Math.min(o.maxX, pos.x));
      const cz = Math.max(o.minZ, Math.min(o.maxZ, pos.z));
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 < 1e-8) {
          const dl = pos.x - o.minX;
          const dr = o.maxX - pos.x;
          const dt = pos.z - o.minZ;
          const db = o.maxZ - pos.z;
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) pos.x = o.minX - r;
          else if (m === dr) pos.x = o.maxX + r;
          else if (m === dt) pos.z = o.minZ - r;
          else pos.z = o.maxZ + r;
        } else {
          const d = Math.sqrt(d2);
          pos.x = cx + (dx / d) * r;
          pos.z = cz + (dz / d) * r;
        }
      }
    }
    pos.x = Math.max(BOUNDS.minX, Math.min(BOUNDS.maxX, pos.x));
    pos.z = Math.max(BOUNDS.minZ, Math.min(BOUNDS.maxZ, pos.z));
  }

  private update(dt: number) {
    const p = this.player.position;
    this.moving = false;

    if (!this.paused) {
      let dx = 0;
      let dz = 0;
      if (this.keys.has('w') || this.keys.has('arrowup')) dz -= 1;
      if (this.keys.has('s') || this.keys.has('arrowdown')) dz += 1;
      if (this.keys.has('a') || this.keys.has('arrowleft')) dx -= 1;
      if (this.keys.has('d') || this.keys.has('arrowright')) dx += 1;

      if (dx !== 0 || dz !== 0) {
        const len = Math.hypot(dx, dz);
        dx /= len;
        dz /= len;
        const speed = 3.9;
        p.x += dx * speed * dt;
        p.z += dz * speed * dt;
        this.moving = true;
        const angle = Math.atan2(dx, dz);
        this.player.rotation.y = this.lerpAngle(
          this.player.rotation.y,
          angle,
          0.2,
        );
      } else if (this.target) {
        const dxT = this.target.x - p.x;
        const dzT = this.target.z - p.z;
        const dist = Math.hypot(dxT, dzT);
        if (dist < 0.1) {
          this.target = null;
          if (this.pendingInterlude) {
            this.interlude = false;
            const callback = this.pendingInterlude;
            this.pendingInterlude = null;
            callback();
            return;
          }
          if (this.pendingAction) {
            const action = this.pendingAction;
            this.pendingAction = null;
            if (action.kind === 'talk') this.callbacks.onTalk(action.actor);
            else if (action.kind === 'board') this.callbacks.onBoard();
            else if (action.kind === 'coffee') this.callbacks.onCoffee();
            else this.callbacks.onDesk();
          }
        } else {
          const speed = this.interlude ? (this.follow ? 4.2 : 6.0) : 3.9;
          const step = Math.min(speed * dt, dist);
          p.x += (dxT / dist) * step;
          p.z += (dzT / dist) * step;
          this.moving = true;
          const angle = Math.atan2(dxT, dzT);
          this.player.rotation.y = this.lerpAngle(
            this.player.rotation.y,
            angle,
            0.2,
          );
        }
      }
    }

    if (this.moving) {
      // Any player movement returns the office to the starting framing.
      this.resetUserZoom();
      this.collide(p);
    }

    // Stuck detection for click-to-move.
    if (this.target && !this.moving) {
      this.stuckTime += dt;
    } else if (this.target) {
      const moved = p.distanceTo(this.lastPos);
      if (moved < 0.001) this.stuckTime += dt;
      else this.stuckTime = 0;
      this.lastPos.copy(p);
    }
    if (this.stuckTime > 0.9) {
      this.target = null;
      this.pendingAction = null;
      this.stuckTime = 0;
    }

    if (this.moving) {
      this.walkPhase += dt * 11;
      this.player.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.045;
    } else {
      this.walkPhase = 0;
      this.player.position.y = 0;
    }

    const legL = this.player.userData.legL as THREE.Group | undefined;
    const legR = this.player.userData.legR as THREE.Group | undefined;
    if (legL && legR) {
      const swing = this.moving ? Math.sin(this.walkPhase) * 0.7 : 0;
      const ease = 1 - Math.pow(0.0001, dt);
      legL.rotation.x += (swing - legL.rotation.x) * ease;
      legR.rotation.x += (-swing - legR.rotation.x) * ease;
    }

    // NPC movement: walk to a demo seat when asked, otherwise idle.
    let demoGathering = false;
    for (const [, npc] of this.npcs) {
      if (npc.walk) {
        demoGathering = true;
        if (this.advanceWalk(npc.group, npc.walk, dt)) npc.walk = null;
      }
      if (npc.walk) continue;
      npc.group.position.y =
        Math.sin(this.clock.elapsedTime * 1.8 + npc.phase) * 0.022;
      // Face the viewer/camera, not the avatar. The camera is the player's
      // viewpoint; if NPCs turn toward the avatar instead, their backs are
      // often toward the camera in this isometric view.
      const cam = this.camera.position;
      const dxC = cam.x - npc.group.position.x;
      const dzC = cam.z - npc.group.position.z;
      const targetAngle = Math.atan2(dxC, dzC);
      npc.group.rotation.y = this.lerpAngle(
        npc.group.rotation.y,
        targetAngle,
        0.06,
      );
    }

    // The Cedar & Salt guests only exist for the demo. Their approach uses the
    // same walk cycle, then they settle into the idle bob with everyone else.
    for (const guest of this.demoGuests) {
      if (!guest.group.visible) continue;
      if (guest.walk) {
        demoGathering = true;
        if (this.advanceWalk(guest.group, guest.walk, dt)) guest.walk = null;
      }
      if (guest.walk) continue;
      guest.group.position.y =
        Math.sin(this.clock.elapsedTime * 1.8 + guest.phase) * 0.022;
      const cam = this.camera.position;
      const dxC = cam.x - guest.group.position.x;
      const dzC = cam.z - guest.group.position.z;
      guest.group.rotation.y = this.lerpAngle(
        guest.group.rotation.y,
        Math.atan2(dxC, dzC),
        0.06,
      );
    }
    if (this.demoGather && !this.demoGatherDone && !demoGathering) {
      this.demoGatherDone = true;
      if (this.paused) this.stopLoop();
    }
    if (demoGathering) this.renderer.shadowMap.needsUpdate = true;

    (this.playerRing.material as THREE.MeshBasicMaterial).opacity =
      0.35 + Math.sin(this.clock.elapsedTime * 2.5) * 0.08;

    if (this.boardFocus && this.boardHaloMat && this.boardHalo) {
      const pulse = 0.5 + Math.sin(this.clock.elapsedTime * 3.2) * 0.24;
      this.boardHaloMat.opacity = pulse;
      const scale = 1 + Math.sin(this.clock.elapsedTime * 3.2) * 0.008;
      this.boardHalo.scale.set(scale, scale, scale);
    }
    if (this.boardFocus && this.boardFloorRing && this.boardFloorMat) {
      const pulse = 0.34 + Math.sin(this.clock.elapsedTime * 3.2) * 0.18;
      this.boardFloorMat.opacity = pulse;
      const scale = 1 + Math.sin(this.clock.elapsedTime * 3.2) * 0.06;
      this.boardFloorRing.scale.set(scale, scale, 1);
    }
    if (
      (this.deskFocus === 'schedule' || this.deskFocus === 'desk') &&
      this.deskRing &&
      this.deskRingMat
    ) {
      const base = this.deskFocus === 'desk' ? 0.32 : 0.42;
      const swing = this.deskFocus === 'desk' ? 0.12 : 0.2;
      const pulse = base + Math.sin(this.clock.elapsedTime * 3.4) * swing;
      this.deskRingMat.opacity = pulse;
      const scale = 1 + Math.sin(this.clock.elapsedTime * 3.4) * 0.06;
      this.deskRing.scale.set(scale, scale, 1);
    }

    if (this.stageMode && this.interlude) {
      // Desktop stage walk-along. Without this the stage stays framed on the
      // previous focus (a person or the board, often zoomed in) while the
      // player crosses the office, and the character leaves the frame.
      const desiredX = p.x + 13.5;
      const desiredZ = p.z + 13.5;
      const k = 1 - Math.pow(0.0001, dt);
      this.camera.position.x += (desiredX - this.camera.position.x) * k;
      this.camera.position.y += (11.4 - this.camera.position.y) * k;
      this.camera.position.z += (desiredZ - this.camera.position.z) * k;
      this.camera.lookAt(p.x, 1.0, p.z);
    } else if (this.follow) {
      const focusX = p.x + (this.userFocus?.x ?? 0);
      const focusZ = p.z + (this.userFocus?.z ?? 0);
      const desiredX = focusX + FOLLOW_CAMERA_OFFSET.x;
      const desiredZ = focusZ + FOLLOW_CAMERA_OFFSET.z;
      const k = 1 - Math.pow(0.0001, dt);
      this.camera.position.x += (desiredX - this.camera.position.x) * k;
      this.camera.position.z += (desiredZ - this.camera.position.z) * k;
      this.camera.lookAt(focusX, 1.0, focusZ);
    }

    if (this.moving || this.interlude) {
      this.renderer.shadowMap.needsUpdate = true;
    }

    if (!this.paused) this.updateNearby();
  }

  private lerpAngle(a: number, b: number, t: number) {
    let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  }

  private animate = (now: number) => {
    if (this.disposed || !this.running) return;
    this.frame = requestAnimationFrame(this.animate);
    this.lastAnimateAt = now;
    if (now - this.lastFrame < this.frameInterval) return;
    this.lastFrame = now;
    const dt = Math.min(this.clock.getDelta(), 0.15);
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
    this.labelRenderer.render(this.scene, this.camera);
  };

  private startLoop() {
    if (
      this.disposed ||
      this.running ||
      document.visibilityState === 'hidden'
    ) {
      return;
    }
    this.running = true;
    this.lastFrame = 0;
    this.frame = requestAnimationFrame(this.animate);
  }

  private stopLoop() {
    this.running = false;
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private renderOnce() {
    if (this.disposed) return;
    this.renderer.render(this.scene, this.camera);
    this.labelRenderer.render(this.scene, this.camera);
    this.renderCount += 1;
  }

  /** Walk to a person, the board, the desk or the meeting nook. */
  playInterlude(
    target: ActorId | 'board' | 'meeting' | 'desk',
    onDone: () => void,
  ) {
    this.pendingInterlude = onDone;
    this.interlude = true;
    this.paused = false;
    this.startLoop();
    if (target === 'board') {
      this.walkTo(-8.4, -1.1, null);
    } else if (target === 'meeting') {
      this.walkTo(6.2, 5.35, null);
    } else if (target === 'desk') {
      this.walkTo(-6, -2.5, null);
    } else {
      this.walkToNpc(target);
    }
  }

  finishInterlude() {
    if (this.target) this.player.position.copy(this.target);
    this.target = null;
    this.interlude = false;
    this.renderer.shadowMap.needsUpdate = true;
    const callback = this.pendingInterlude;
    this.pendingInterlude = null;
    callback?.();
  }

  /**
   * Return the office to its fresh-run state. "Play again" replaces the game
   * state, but the scene keeps its objects, so the demo party and the staff
   * who walked to the meeting table must be cleared explicitly.
   */
  resetRun() {
    this.demoGather = false;
    this.demoGatherDone = false;
    this.focusActor = null;
    this.nearby = null;
    this.lastPrompt = null;
    this.callbacks.onPrompt(null);
    this.target = null;
    this.pendingAction = null;
    this.moving = false;
    this.stuckTime = 0;
    this.walkPhase = 0;
    this.keys.clear();
    this.playerVel.set(0, 0, 0);
    this.lastDay = 0;

    for (const placement of staffSpawnPlacements()) {
      const npc = this.npcs.get(placement.actor);
      if (!npc) continue;
      npc.walk = null;
      npc.group.position.set(placement.x, 0, placement.z);
      npc.group.rotation.z = 0;
      this.resetWalkLegs(npc.group);
    }

    const guestPlacements = resetDemoGuestPlacements();
    for (const guest of this.demoGuests) {
      const placement = guestPlacements.find((entry) => entry.id === guest.id);
      if (!placement) continue;
      guest.walk = null;
      guest.group.visible = placement.visible;
      guest.label.style.display = placement.labelVisible ? '' : 'none';
      guest.group.position.set(placement.x, 0, placement.z);
      guest.group.rotation.z = 0;
      this.resetWalkLegs(guest.group);
    }

    this.resetUserZoom();
    this.placePlayerAtDesk();
    this.applyCamera();
    const cam = this.camera.position;
    for (const [, npc] of this.npcs) {
      const p = npc.group.position;
      npc.group.rotation.y = Math.atan2(cam.x - p.x, cam.z - p.z);
    }
    this.renderer.shadowMap.needsUpdate = true;
    if (this.paused) this.renderOnce();
  }

  setState(state: GameState) {
    this.stateSnapshot = state;
    this.playerName = state.playerName || 'YOU';
    if (this.playerLabel) this.playerLabel.textContent = this.playerName;
    // The Cedar & Salt demo is the one time the office becomes the meeting
    // room. Gather the people the arrival card names around the table.
    if (demoGuestsVisibleInPhase(state.phase)) {
      this.gatherForDemo();
      this.placePlayerForDemo();
    }
    // Each new day starts at the desk. The opening brief is a conversation
    // at the meeting nook, so the brief moves the player beside Dana.
    if (state.phase === 'character') {
      this.placePlayerAtDesk();
    } else if (state.day !== this.lastDay) {
      this.lastDay = state.day;
      if (state.phase === 'hub') this.placePlayerAtDesk();
    }
    if (state.phase === 'brief') this.placePlayerForBriefing();
    const speaker: ActorId | null =
      state.phase === 'brief'
        ? 'dana'
        : state.phase === 'dialogue'
          ? (state.pending?.actor ?? null)
          : state.phase === 'response'
            ? (state.response?.actor ?? null)
            : state.phase === 'debrief'
              ? (state.debrief?.actor ?? null)
              : null;
    if (speaker) this.faceEachOther(speaker);

    const hub = state.phase === 'hub';
    const danaIntro = isDanaIntro(state);
    const next = hub ? getNextBooked(state) : null;
    const pending = hub ? getPendingBooked(state) : [];
    const completed = hub ? getCompletedBooked(state) : [];
    const boardNext =
      hub && state.danaBriefed && state.slotsLeft === 0 && state.day !== 3;
    const canSchedule =
      hub && state.danaBriefed && state.slotsLeft > 0 && !state.booked.length;
    const canEdit =
      hub &&
      state.danaBriefed &&
      state.slotsLeft > 0 &&
      state.booked.length > 0;

    this.setBoardFocus(boardNext);
    this.setDeskFocus(
      state.phase === 'hub' && state.danaBriefed
        ? canSchedule
          ? 'schedule'
          : canEdit
            ? 'edit'
            : 'desk'
        : 'off',
    );

    if (this.boardLabel) {
      this.boardLabel.textContent =
        state.phase === 'work'
          ? 'THE BOARD · CHOOSE'
          : boardNext
            ? 'THE BOARD · TEAM FOCUS'
            : 'THE BOARD';
      this.boardLabel.dataset.warn = 'false';
    }
    if (this.coffeeLabel) this.coffeeLabel.style.display = 'none';

    for (const [actor, npc] of this.npcs) {
      let tone: NpcView['tone'] = 'none';
      let marker = '';
      if (hub) {
        if (danaIntro && actor === 'dana') {
          tone = 'lead';
          marker = '!';
        } else if (state.danaBriefed) {
          if (actor === next) {
            tone = 'lead';
            marker = String(state.booked.indexOf(actor) + 1);
          } else if (pending.includes(actor)) {
            tone = 'later';
            marker = String(state.booked.indexOf(actor) + 1);
          } else if (completed.includes(actor)) {
            tone = 'done';
          }
        }
      }
      npc.tone = tone;
      npc.mood.textContent = marker;
      npc.mood.dataset.fresh = tone === 'lead' ? 'true' : 'false';
      npc.mood.dataset.available = tone !== 'none' ? 'true' : 'false';
      npc.mood.dataset.tone = tone;
      npc.mood.dataset.actor = actor;
      npc.moodObj.visible = marker !== '';
      npc.label.dataset.focus = tone === 'lead' ? 'true' : 'false';
      const ringMat = npc.ring.material as THREE.MeshBasicMaterial;
      ringMat.color.set(tone === 'later' ? '#8fe0cb' : '#f2c15c');
      ringMat.opacity = tone === 'lead' ? 0.55 : tone === 'later' ? 0.3 : 0;
      let lean = 0;
      if (actor === 'priya' && !state.flags.waitlist_fixed) lean = -0.03;
      if (actor === 'nadia' && !state.facts.host_story) lean = 0.03;
      npc.group.rotation.z = lean;
    }
    this.renderer.shadowMap.needsUpdate = true;
    if (this.paused) this.renderOnce();
  }

  setFocusActor(actor: ActorId | null) {
    if (this.focusActor === actor) return;
    this.focusActor = actor;
  }

  /**
   * Desktop-only stage framing. When active, the office is rendered into the
   * left-hand frame while the choices live in the right column.
   */
  setStageMode(active: boolean) {
    if (this.stageMode === active) return;
    this.stageMode = active;
    this.applyCamera();
    this.renderer.shadowMap.needsUpdate = true;
    if (this.paused || !this.running) this.renderOnce();
  }

  /**
   * Reserve space at the bottom of the viewport for the mobile plan sheet.
   * The follow camera centres the player in the uncovered band.
   */
  setSafeBottom(px: number) {
    const next = Math.max(0, Math.round(px));
    if (next === this.safeBottom) return;
    this.safeBottom = next;
    this.applyCamera();
    this.renderer.shadowMap.needsUpdate = true;
    if (this.paused || !this.running) this.renderOnce();
  }

  /** Return the office to the starting full-office framing. */
  resetUserZoom() {
    if (this.userZoom === USER_ZOOM_MIN && !this.userFocus) return;
    const reset = resetUserZoomState();
    this.userZoom = reset.zoom;
    this.userFocus = reset.focus;
    this.applyCamera();
    this.renderer.shadowMap.needsUpdate = true;
    if (this.paused || !this.running) this.renderOnce();
  }

  /**
   * Point the stage camera at a person or the board. `zoom` is a multiplier on
   * the default orthographic view; 1 is the wide shot.
   */
  setStageFocus(target: { x: number; z: number; y?: number } | null, zoom = 1) {
    // A game-owned focus takes the camera back from the temporary user zoom.
    this.resetUserZoom();
    const next = target
      ? { x: target.x, y: target.y ?? 1.05, z: target.z }
      : null;
    if (
      this.stageZoom === zoom &&
      this.stageFocus?.x === next?.x &&
      this.stageFocus?.y === next?.y &&
      this.stageFocus?.z === next?.z
    ) {
      return;
    }
    this.stageFocus = next;
    this.stageZoom = Math.max(1, zoom);
    this.applyCamera();
    this.renderer.shadowMap.needsUpdate = true;
    if (this.paused || !this.running) this.renderOnce();
  }

  setBoardFocus(active: boolean) {
    if (this.boardFocus === active) return;
    this.boardFocus = active;
    if (this.boardHalo) this.boardHalo.visible = active;
    if (this.boardHaloMat) this.boardHaloMat.opacity = active ? 0.65 : 0;
    if (this.boardFloorRing) this.boardFloorRing.visible = active;
    if (this.boardFloorMat) this.boardFloorMat.opacity = active ? 0.5 : 0;
    if (this.boardLabel) {
      this.boardLabel.dataset.focus = active ? 'true' : 'false';
    }
    this.renderer.shadowMap.needsUpdate = true;
    if (this.paused) this.renderOnce();
  }

  setDeskFocus(mode: 'off' | 'schedule' | 'edit' | 'desk') {
    if (this.deskFocus === mode) return;
    this.deskFocus = mode;
    if (this.deskLabel) {
      this.deskLabel.style.display = mode === 'off' ? 'none' : '';
      this.deskLabel.textContent =
        mode === 'schedule'
          ? 'YOUR DESK · SCHEDULE'
          : mode === 'edit'
            ? 'YOUR DESK · EDIT'
            : 'YOUR DESK';
      this.deskLabel.dataset.focus =
        mode === 'schedule' || mode === 'desk' ? 'true' : 'false';
      this.deskLabel.dataset.edit = mode === 'edit' ? 'true' : 'false';
    }
    if (this.deskRing) this.deskRing.visible = mode !== 'off';
    if (this.deskRingMat) {
      this.deskRingMat.color.set(mode === 'edit' ? '#8fe0cb' : '#ffcf6a');
      this.deskRingMat.opacity =
        mode === 'schedule' ? 0.5 : mode === 'desk' ? 0.4 : 0.22;
    }
    this.renderer.shadowMap.needsUpdate = true;
    if (this.paused) this.renderOnce();
  }

  debug() {
    const rect = this.container.getBoundingClientRect();
    const project = (x: number, y: number, z: number) => {
      const v = new THREE.Vector3(x, y, z).project(this.camera);
      return {
        x: rect.left + (v.x * 0.5 + 0.5) * rect.width,
        y: rect.top + (-v.y * 0.5 + 0.5) * rect.height,
      };
    };
    return {
      paused: this.paused,
      running: this.running,
      frame: this.frame,
      lastFrame: this.lastFrame,
      lastAnimateAt: this.lastAnimateAt,
      renderCount: this.renderCount,
      calls: this.renderer.info.render.calls - this.lastShadowCalls,
      triangles: this.renderer.info.render.triangles - this.lastShadowTriangles,
      totalCalls: this.renderer.info.render.calls,
      totalTriangles: this.renderer.info.render.triangles,
      pixelRatio: this.renderer.getPixelRatio(),
      contextLost: this.renderer.getContext().isContextLost(),
      shadowMapSize: this.keyLight.shadow.mapSize.x,
      player: { x: this.player.position.x, z: this.player.position.z },
      playerScreen: project(
        this.player.position.x,
        0.9,
        this.player.position.z,
      ),
      target: this.target ? { x: this.target.x, z: this.target.z } : null,
      nearby: this.nearby,
      stageMode: this.stageMode,
      stageFocus: this.stageFocus,
      stageZoom: this.stageZoom,
      safeBottom: this.safeBottom,
      userZoom: this.userZoom,
      userFocus: this.userFocus,
      pinching: this.pinching,
      follow: this.follow,
      npcs: [...this.npcs.entries()].map(([actor, npc]) => ({
        actor,
        pos: { x: npc.group.position.x, z: npc.group.position.z },
        screen: project(npc.group.position.x, 0.9, npc.group.position.z),
        labelScreen: project(npc.group.position.x, 2.0, npc.group.position.z),
      })),
      guests: this.demoGuests.map((guest) => ({
        id: guest.id,
        visible: guest.group.visible,
        labelVisible: guest.label.style.display !== 'none',
        walking: guest.walk !== null,
        pos: { x: guest.group.position.x, z: guest.group.position.z },
      })),
      demoGather: this.demoGather,
    };
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    if (paused) {
      this.keys.clear();
      this.resetPinch();
      this.target = null;
      this.pendingAction = null;
      if (this.lastPrompt !== null) {
        this.lastPrompt = null;
        this.callbacks.onPrompt(null);
      }
      this.renderer.domElement.style.cursor = 'default';
      if (this.demoGather && !this.demoGatherDone) {
        // The arrival card pauses the player, but the room should still fill
        // behind it: keep the loop alive until the demo party is seated.
        this.startLoop();
      } else {
        this.stopLoop();
        this.renderOnce();
      }
    } else {
      this.startLoop();
    }
  }

  private disposeScene() {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();

    this.scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.geometry) geometries.add(mesh.geometry);
      if (!mesh.material) return;
      const list = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      for (const material of list) {
        materials.add(material);
        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture) textures.add(value);
        }
      }
    });

    if (this.scene.background instanceof THREE.Texture) {
      textures.add(this.scene.background);
    }
    if (this.contactTexture) textures.add(this.contactTexture);

    for (const texture of textures) texture.dispose();
    for (const material of materials) material.dispose();
    for (const geometry of geometries) geometry.dispose();
    this.scene.clear();
  }

  dispose() {
    this.disposed = true;
    this.stopLoop();
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('pointermove', this.onPointerMove);
    canvas.removeEventListener('pointerup', this.onPointerEnd);
    canvas.removeEventListener('pointercancel', this.onPointerEnd);
    canvas.removeEventListener('wheel', this.onWheel);
    canvas.removeEventListener('gesturestart', this.onGestureStart);
    canvas.removeEventListener('gesturechange', this.onGestureStart);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('focus', this.onWindowFocus);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.disposeScene();
    this.renderer.dispose();
    canvas.remove();
    this.labelRenderer.domElement.remove();
  }
}
