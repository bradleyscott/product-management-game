import * as THREE from 'three';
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
import { getWip, hasNewBeat } from '../engine/game';
import type { ActorId, GameState } from '../engine/types';

export interface SceneCallbacks {
  onTalk: (actor: ActorId) => void;
  onBoard: () => void;
  onNotebook: () => void;
  onCoffee: () => void;
  onPrompt: (text: string | null) => void;
}

interface NpcView {
  actor: ActorId;
  group: THREE.Group;
  baseY: number;
  phase: number;
  label: HTMLDivElement;
  mood: HTMLDivElement;
  ring: THREE.Mesh;
  hit: THREE.Mesh;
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
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

interface CharacterLook {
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
    const jacket = box(
      0.46 * build,
      0.34,
      0.1,
      '#2b3440',
      0,
      0.94,
      0.18,
    );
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

  // Base hair cap. Undercuts keep the sides deliberately short.
  const capTheta =
    look.hairStyle === 'undercut' ? Math.PI * 0.4 : Math.PI * 0.53;
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(
      0.25,
      18,
      10,
      0,
      Math.PI * 2,
      0,
      capTheta,
    ),
    hairMat,
  );
  cap.position.y = 1.41;
  headSpace.add(cap);

  // A readable hairline at the front. The camera is isometric and the heads
  // are small, so a fringe does a lot of work for hair readability.
  const fringe = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.06, 0.06),
    hairMat,
  );
  fringe.position.set(0, 1.55, 0.16);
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
    const bun = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 12, 10),
      hairMat,
    );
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
  const eyeL = new THREE.Mesh(
    new THREE.SphereGeometry(0.032, 10, 10),
    eyeMat,
  );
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
    const leg = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.26, 0.18),
      legMat,
    );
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

  return g;
}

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
  private floor!: THREE.Mesh;
  private npcs = new Map<ActorId, NpcView>();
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
  private keys = new Set<string>();
  private target: THREE.Vector3 | null = null;
  private pendingAction: PendingAction | null = null;
  private paused = true;
  private nearby: Nearby | null = null;
  private lastPrompt: string | null = null;
  private moving = false;
  private disposed = false;
  private frame = 0;
  private playerVel = new THREE.Vector3();
  private stuckTime = 0;
  private lastPos = new THREE.Vector3();
  private walkPhase = 0;
  private follow = false;
  private touch = false;
  private focusActor: ActorId | null = null;

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.scene.background = new THREE.Color('#13212a');
    this.scene.fog = new THREE.Fog('#13212a', 28, 46);

    const aspect = container.clientWidth / Math.max(container.clientHeight, 1);
    this.touch = window.matchMedia('(pointer: coarse)').matches;
    this.follow = this.touch || aspect < 1.05;
    const view = this.follow ? 18 : 21.5;
    this.camera = new THREE.OrthographicCamera(
      (-view * aspect) / 2,
      +view * aspect / 2,
      view / 2,
      -view / 2,
      0.1,
      120,
    );
    this.camera.position.set(12, 16, 12);
    this.camera.lookAt(0, 0.4, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.className = 'office-canvas';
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
    this.animate();
  }

  private buildLights() {
    const hemi = new THREE.HemisphereLight('#fff2d8', '#4b3e35', 2.1);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight('#ffe9c7', 2.3);
    key.position.set(7, 13, 9);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight('#b9d8e6', 0.9);
    fill.position.set(-9, 7, 4);
    this.scene.add(fill);

    const warm = new THREE.PointLight('#ffcf8a', 18, 12, 2);
    warm.position.set(2, 3.2, 1);
    this.scene.add(warm);
  }

  private buildRoom() {
    // Floor with a subtle carpet grid.
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#d6c8b2';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#c7b89f';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 128, 128);
    ctx.strokeStyle = '#deceb7';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(64, 0);
    ctx.lineTo(64, 128);
    ctx.moveTo(0, 64);
    ctx.lineTo(128, 64);
    ctx.stroke();
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(9, 6);
    tex.colorSpace = THREE.SRGBColorSpace;

    this.floor = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 14),
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 1,
        metalness: 0,
      }),
    );
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.y = 0;
    this.scene.add(this.floor);

    // Walls.
    const wallMat = '#efe5d6';
    const back = box(20, 3.8, 0.28, wallMat, 0, 1.9, -7);
    this.scene.add(back);
    const left = box(0.28, 3.8, 14, wallMat, -10, 1.9, 0);
    this.scene.add(left);
    const backBase = box(20, 0.16, 0.36, '#d3c5b2', 0, 0.08, -6.9);
    this.scene.add(backBase);
    const leftBase = box(0.36, 0.16, 14, '#d3c5b2', -9.9, 0.08, 0);
    this.scene.add(leftBase);

    // Windows on the back wall.
    for (const x of [-6.4, -2.2, 2.2, 6.4]) {
      const pane = new THREE.Mesh(
        new THREE.PlaneGeometry(2.8, 1.7),
        new THREE.MeshStandardMaterial({
          color: '#9fd4e4',
          emissive: '#9fd4e4',
          emissiveIntensity: 0.45,
          roughness: 0.25,
        }),
      );
      pane.position.set(x, 2.25, -6.84);
      this.scene.add(pane);
      const frame = box(3.0, 1.9, 0.06, '#e3d8c7', x, 2.25, -6.88);
      this.scene.add(frame);
      const mull = box(0.05, 1.7, 0.04, '#d8ccba', x, 2.25, -6.8);
      this.scene.add(mull);
    }

    // Dana's corner office door.
    const door = box(1.7, 2.6, 0.12, '#a7755c', 8.4, 1.3, -6.82);
    this.scene.add(door);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 8, 8),
      mat('#e3c27d', { metalness: 0.6, roughness: 0.3 }),
    );
    knob.position.set(7.75, 1.25, -6.72);
    this.scene.add(knob);
    const doorLabel = document.createElement('div');
    doorLabel.className = 'wall-label';
    doorLabel.textContent = 'DANA · VP PRODUCT';
    const dl = new CSS2DObject(doorLabel);
    dl.position.set(8.4, 2.85, -6.7);
    this.scene.add(dl);

    // Desks along the back wall.
    const deskXs = [-6, -2, 2, 6];
    for (const x of deskXs) {
      this.addDesk(x);
    }

    // Whiteboard on the left wall.
    this.addBoard();

    // Kitchen on the right.
    this.addKitchen();

    // Meeting nook.
    this.addMeetingNook();

    // Sofa / reading corner.
    const rug = box(5.2, 0.04, 3.2, '#8d6b59', -5.1, 0.02, 4.1);
    this.scene.add(rug);
    const sofaSeat = box(3.4, 0.45, 1.0, '#5d7b73', -5.1, 0.42, 4.3);
    this.scene.add(sofaSeat);
    const sofaBack = box(3.4, 0.55, 0.3, '#4f6d66', -5.1, 0.72, 4.85);
    this.scene.add(sofaBack);
    const armL = box(0.3, 0.6, 1.0, '#4f6d66', -6.75, 0.5, 4.3);
    this.scene.add(armL);
    const armR = armL.clone();
    armR.position.x = -3.45;
    this.scene.add(armR);
    const sideTable = box(0.7, 0.5, 0.7, '#a77d5f', -3.0, 0.25, 4.4);
    this.scene.add(sideTable);

    // A company poster, because every office has one.
    const posterCanvas = document.createElement('canvas');
    posterCanvas.width = 512;
    posterCanvas.height = 340;
    const pctx = posterCanvas.getContext('2d')!;
    pctx.fillStyle = '#1d3438';
    pctx.fillRect(0, 0, 512, 340);
    pctx.fillStyle = '#7fd0c2';
    pctx.beginPath();
    pctx.arc(72, 92, 34, 0, Math.PI * 2);
    pctx.fill();
    pctx.fillStyle = '#13212a';
    pctx.beginPath();
    pctx.arc(72, 92, 17, 0, Math.PI * 2);
    pctx.fill();
    pctx.fillStyle = '#f2ede2';
    pctx.font = '800 44px ui-sans-serif, system-ui, sans-serif';
    pctx.letterSpacing = '2px';
    pctx.fillText('NORTHLIGHT', 124, 104);
    pctx.fillStyle = '#9fb8b2';
    pctx.font = '600 17px ui-sans-serif, system-ui, sans-serif';
    pctx.fillText('RETAIL INTELLIGENCE', 126, 134);
    pctx.strokeStyle = 'rgba(127,208,194,0.35)';
    pctx.lineWidth = 2;
    pctx.beginPath();
    pctx.moveTo(40, 180);
    pctx.lineTo(472, 180);
    pctx.stroke();
    pctx.fillStyle = '#d8e5df';
    pctx.font = '500 21px ui-sans-serif, system-ui, sans-serif';
    pctx.fillText('See something. Say something.', 40, 225);
    pctx.fillStyle = '#708a84';
    pctx.font = '500 15px ui-sans-serif, system-ui, sans-serif';
    pctx.fillText('A safer retail world, one signal at a time.', 40, 258);
    const posterTex = new THREE.CanvasTexture(posterCanvas);
    posterTex.colorSpace = THREE.SRGBColorSpace;
    const poster = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 1.52),
      new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.9 }),
    );
    poster.rotation.y = Math.PI / 2;
    poster.position.set(-9.84, 2.25, 2.6);
    this.scene.add(poster);

    // A wall clock, so the day has a shape.
    const clockFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.28, 32),
      new THREE.MeshStandardMaterial({ color: '#f6f0e2', roughness: 0.8 }),
    );
    clockFace.position.set(-4.3, 2.95, -6.82);
    this.scene.add(clockFace);
    const handA = box(0.025, 0.18, 0.01, '#30343b', -4.3, 3.03, -6.8);
    handA.rotation.z = 0.4;
    this.scene.add(handA);
    const handB = box(0.025, 0.12, 0.01, '#30343b', -4.3, 2.9, -6.8);
    handB.rotation.z = -1.1;
    this.scene.add(handB);

    // Plants.
    this.scene.add(makePlant(-8.9, 5.9));
    this.scene.add(makePlant(8.9, 5.7));
    this.scene.add(makePlant(-8.9, -6.1));
    this.scene.add(makePlant(8.9, -5.8));

    // The room is lit by the hemisphere/key/fill lights above. We deliberately
    // do not put light-bar meshes on the ceiling: in the isometric view they
    // sit between the camera and the floor and visually cut across characters.

    // Obstacles.
    for (const x of deskXs) {
      this.obstacles.push({
        minX: x - 1.25,
        maxX: x + 1.25,
        minZ: -4.95,
        maxZ: -3.9,
      });
    }
    this.obstacles.push({ minX: 3.5, maxX: 6.9, minZ: 3.3, maxZ: 4.95 });
    this.obstacles.push({ minX: 8.15, maxX: 9.6, minZ: -1.5, maxZ: 2.7 });
    this.obstacles.push({ minX: -6.95, maxX: -3.25, minZ: 3.75, maxZ: 5.0 });
    this.obstacles.push({ minX: -3.4, maxX: -2.6, minZ: 4.0, maxZ: 4.8 });
    this.obstacles.push({ minX: -9.2, maxX: -8.6, minZ: 5.6, maxZ: 6.2 });
    this.obstacles.push({ minX: 8.6, maxX: 9.2, minZ: 5.4, maxZ: 6.0 });
  }

  private addDesk(x: number) {
    const top = box(2.3, 0.09, 0.95, '#b58a63', x, 0.78, -4.45);
    this.scene.add(top);
    for (const [lx, lz] of [
      [-1.02, -0.36],
      [1.02, -0.36],
      [-1.02, 0.36],
      [1.02, 0.36],
    ]) {
      this.scene.add(box(0.08, 0.78, 0.08, '#7d5c43', x + lx, 0.39, -4.45 + lz));
    }
    // Monitor.
    const stand = box(0.05, 0.32, 0.05, '#30343b', x, 0.98, -4.6);
    this.scene.add(stand);
    const screen = box(0.95, 0.55, 0.05, '#232830', x, 1.28, -4.62);
    this.scene.add(screen);
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.82, 0.44),
      new THREE.MeshStandardMaterial({
        color: x === -6 ? '#89cbb5' : '#6f8fb8',
        emissive: x === -6 ? '#89cbb5' : '#6f8fb8',
        emissiveIntensity: 0.55,
      }),
    );
    glow.position.set(x, 1.28, -4.585);
    this.scene.add(glow);

    // Chair.
    const seat = box(0.62, 0.12, 0.62, '#3a4650', x, 0.48, -3.25);
    this.scene.add(seat);
    const chairBack = box(0.62, 0.55, 0.12, '#3a4650', x, 0.72, -2.98);
    this.scene.add(chairBack);
    for (const [lx, lz] of [
      [-0.22, -0.22],
      [0.22, -0.22],
      [-0.22, 0.22],
      [0.22, 0.22],
    ]) {
      this.scene.add(box(0.05, 0.42, 0.05, '#2b333b', x + lx, 0.23, -3.25 + lz));
    }

    // Desk clutter.
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.06, 0.12, 10),
      mat('#e7e0d2'),
    );
    mug.position.set(x + 0.75, 0.85, -4.25);
    this.scene.add(mug);
    const papers = box(0.42, 0.015, 0.3, '#f2eadb', x - 0.75, 0.835, -4.3);
    papers.rotation.y = 0.2;
    this.scene.add(papers);
  }

  private addBoard() {
    const frame = box(0.1, 2.05, 3.6, '#d8cbb8', -9.82, 1.85, -1.1);
    this.scene.add(frame);
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(3.3, 1.8),
      new THREE.MeshStandardMaterial({ color: '#f7f4ec', roughness: 0.9 }),
    );
    board.rotation.y = Math.PI / 2;
    board.position.set(-9.75, 1.85, -1.1);
    this.scene.add(board);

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
    halo.position.set(-9.66, 1.85, -1.1);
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
      note.position.set(
        -9.74,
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
    hit.position.set(-9.65, 1.85, -1.1);
    hit.userData = { kind: 'board' };
    this.scene.add(hit);
    this.interactive.push(hit);
  }

  private addKitchen() {
    const counter = box(1.4, 0.94, 4.2, '#c7a17c', 8.9, 0.47, 0.6);
    this.scene.add(counter);
    const counterTop = box(1.5, 0.08, 4.3, '#e8ddcd', 8.9, 0.98, 0.6);
    this.scene.add(counterTop);
    const fridge = box(1.05, 1.9, 0.95, '#dce2e3', 8.95, 0.95, 3.0);
    this.scene.add(fridge);
    const fridgeHandle = box(0.04, 0.55, 0.05, '#aab5b7', 8.4, 1.15, 3.0);
    this.scene.add(fridgeHandle);

    // Coffee machine.
    const machine = box(0.55, 0.75, 0.5, '#3a4046', 8.55, 1.38, -1.0);
    this.scene.add(machine);
    const machineFace = box(0.42, 0.22, 0.02, '#7fd0c2', 8.55, 1.55, -0.74);
    this.scene.add(machineFace);
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.06, 0.15, 12),
      mat('#f0e8da'),
    );
    cup.position.set(8.55, 1.05, -0.68);
    this.scene.add(cup);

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

    // Laptop at the player's desk.
    const base = box(0.6, 0.03, 0.42, '#3a4046', -6, 0.84, -4.25);
    this.scene.add(base);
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
    this.deskLabel.textContent = 'YOUR DESK · N';
    const dl = new CSS2DObject(this.deskLabel);
    dl.position.set(-6, 1.8, -4.25);
    this.scene.add(dl);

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
    const rug = box(6.4, 0.04, 3.8, '#6f8a86', 5.0, 0.02, 4.1);
    this.scene.add(rug);
    const table = box(3.4, 0.1, 1.55, '#a97c5a', 5.2, 0.76, 4.1);
    this.scene.add(table);
    for (const [lx, lz] of [
      [-1.45, -0.55],
      [1.45, -0.55],
      [-1.45, 0.55],
      [1.45, 0.55],
    ]) {
      this.scene.add(box(0.1, 0.76, 0.1, '#7e5c43', 5.2 + lx, 0.38, 4.1 + lz));
    }
    for (const [x, z, rot] of [
      [3.3, 3.4, 0.2],
      [7.1, 3.4, -0.2],
      [3.3, 4.8, 0.1],
      [7.1, 4.8, -0.1],
    ]) {
      const chair = box(0.55, 0.1, 0.55, '#3b4a52', x, 0.48, z);
      chair.rotation.y = rot;
      this.scene.add(chair);
      const back = box(0.55, 0.5, 0.1, '#3b4a52', x, 0.72, z + 0.25);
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

  private buildPlayer() {
    this.player = makeCharacter(
      {
        bodyColor: PLAYER_COLOR,
        skin: PLAYER_SKIN,
        hair: PLAYER_HAIR,
        hairStyle: 'short',
        build: 1,
      },
      true,
    );

    this.player.position.set(2.8, 0, 1.0);
    this.player.rotation.y = Math.PI * 0.8;
    this.scene.add(this.player);

    this.playerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.38, 0.46, 32),
      new THREE.MeshBasicMaterial({
        color: '#8fe0cb',
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      }),
    );
    this.playerRing.rotation.x = -Math.PI / 2;
    this.playerRing.position.y = 0.015;
    this.player.add(this.playerRing);

    if (this.follow) {
      this.camera.position.set(
        this.player.position.x + 8,
        14,
        this.player.position.z + 8,
      );
      this.camera.lookAt(
        this.player.position.x,
        0.6,
        this.player.position.z,
      );
    }

    const label = document.createElement('div');
    label.className = 'player-label';
    label.textContent = 'YOU';
    const obj = new CSS2DObject(label);
    obj.position.set(0, 2.2, 0);
    this.player.add(obj);
  }

  private buildNpcs() {
    for (const actor of Object.keys(ACTORS) as ActorId[]) {
      if (actor === 'dana') continue;
      const info = ACTORS[actor];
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
      mood.textContent = '…';
      const moodObj = new CSS2DObject(mood);
      moodObj.position.set(0, 2.9, 0);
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

      this.npcs.set(actor, {
        actor,
        group,
        baseY: 0,
        phase: Math.random() * Math.PI * 2,
        label: name,
        mood,
        ring,
        hit,
      });
    }
  }

  private bindEvents() {
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
  }

  private onPointerDown = (ev: PointerEvent) => {
    if (this.paused || ev.button !== 0) return;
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
        this.walkTo(-6, -3.3, { kind: 'desk' });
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
    if (this.paused) {
      this.renderer.domElement.style.cursor = 'default';
      return;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactive, false);
    this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'default';
  };

  private onKeyDown = (ev: KeyboardEvent) => {
    const key = ev.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright'].includes(key)) {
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

  private onResize = () => {
    const w = this.container.clientWidth;
    const h = Math.max(this.container.clientHeight, 1);
    const aspect = w / h;
    this.follow = this.touch || aspect < 1.05;
    const view = this.follow ? 18 : 21.5;
    this.camera.left = (-view * aspect) / 2;
    this.camera.right = (view * aspect) / 2;
    this.camera.top = view / 2;
    this.camera.bottom = -view / 2;
    this.camera.updateProjectionMatrix();
    if (this.player) {
      if (this.follow) {
        this.camera.position.set(
          this.player.position.x + 8,
          14,
          this.player.position.z + 8,
        );
        this.camera.lookAt(
          this.player.position.x,
          0.6,
          this.player.position.z,
        );
      } else {
        this.camera.position.set(12, 16, 12);
        this.camera.lookAt(0, 0.4, 0);
      }
    }
    this.renderer.setSize(w, h);
    this.labelRenderer.setSize(w, h);
  };

  private walkTo(x: number, z: number, action: PendingAction | null = null) {
    this.target = new THREE.Vector3(x, 0, z);
    this.pendingAction = action;
    this.stuckTime = 0;
    this.lastPos.copy(this.player.position);
  }

  private walkToNpc(actor: ActorId) {
    const npc = this.npcs.get(actor);
    if (!npc) return;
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
      this.callbacks.onNotebook();
    }
  }

  private promptFor(n: Nearby): string {
    if (this.touch) {
      if (n.kind === 'talk') return `Tap ${ACTORS[n.actor].name} to talk`;
      if (n.kind === 'board') return 'Tap the board to open it';
      if (n.kind === 'coffee') return 'Tap the coffee machine';
      return 'Tap your desk to open your notebook';
    }
    if (n.kind === 'talk') return `E · Talk to ${ACTORS[n.actor].name}`;
    if (n.kind === 'board') return 'E · Open the board';
    if (n.kind === 'coffee') return 'E · Make a coffee';
    return 'E · Open your notebook';
  }

  private updateNearby() {
    const p = this.player.position;
    let best: Nearby | null = null;
    let bestD = Infinity;

    for (const [actor, npc] of this.npcs) {
      const d = Math.hypot(p.x - npc.group.position.x, p.z - npc.group.position.z);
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
      bestD = deskD;
    }

    this.nearby = best;
    for (const [, npc] of this.npcs) {
      const isNear =
        best?.kind === 'talk' && best.actor === npc.actor;
      (npc.ring.material as THREE.MeshBasicMaterial).opacity = isNear
        ? 0.65
        : 0;
    }

    const prompt = best ? this.promptFor(best) : null;
    if (prompt !== this.lastPrompt) {
      this.lastPrompt = prompt;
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
        this.player.rotation.y = this.lerpAngle(this.player.rotation.y, angle, 0.2);
      } else if (this.target) {
        const dxT = this.target.x - p.x;
        const dzT = this.target.z - p.z;
        const dist = Math.hypot(dxT, dzT);
        if (dist < 0.1) {
          this.target = null;
          if (this.pendingAction) {
            const action = this.pendingAction;
            this.pendingAction = null;
            if (action.kind === 'talk') this.callbacks.onTalk(action.actor);
            else if (action.kind === 'board') this.callbacks.onBoard();
            else if (action.kind === 'coffee') this.callbacks.onCoffee();
            else this.callbacks.onNotebook();
          }
        } else {
          const speed = 3.9;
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
      this.player.position.y =
        Math.abs(Math.sin(this.walkPhase)) * 0.045;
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

    // NPC idle motion + facing.
    for (const [, npc] of this.npcs) {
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

    if (this.follow) {
      const desiredX = p.x + 8;
      const desiredZ = p.z + 8;
      const k = 1 - Math.pow(0.0001, dt);
      this.camera.position.x +=
        (desiredX - this.camera.position.x) * k;
      this.camera.position.z +=
        (desiredZ - this.camera.position.z) * k;
      this.camera.lookAt(p.x, 0.6, p.z);
    }

    if (!this.paused) this.updateNearby();
  }

  private lerpAngle(a: number, b: number, t: number) {
    let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  }

  private animate = () => {
    if (this.disposed) return;
    this.frame = requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.15);
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
    this.labelRenderer.render(this.scene, this.camera);
  };

  setState(state: GameState) {
    const wip = getWip(state);
    if (this.boardLabel) {
      this.boardLabel.textContent = `${this.boardFocus ? 'WORK HERE' : 'THE BOARD'} · NOW ${wip}/3`;
      this.boardLabel.dataset.warn = wip > 3 ? 'true' : 'false';
      this.boardLabel.dataset.focus = this.boardFocus ? 'true' : 'false';
    }
    if (this.coffeeLabel) {
      this.coffeeLabel.textContent =
        state.coffeeUsedDay === state.day ? 'COFFEE · USED' : 'COFFEE';
      this.coffeeLabel.dataset.used =
        state.coffeeUsedDay === state.day ? 'true' : 'false';
    }
    for (const [actor, npc] of this.npcs) {
      const fresh = hasNewBeat(state, actor);
      const focus = actor === this.focusActor;
      npc.mood.textContent = state.ended
        ? ''
        : focus
          ? '!'
          : fresh
            ? '•'
            : '…';
      npc.mood.dataset.fresh = focus ? 'true' : 'false';
      npc.mood.dataset.available = fresh ? 'true' : 'false';
      npc.mood.dataset.actor = actor;
      npc.label.dataset.focus = focus ? 'true' : 'false';
      // A small amount of body language: worried people lean a little.
      let lean = 0;
      if (actor === 'priya' && state.meters.team < 45) lean = -0.05;
      if (actor === 'nadia' && state.meters.customer < 45) lean = 0.05;
      npc.group.rotation.z = lean;
    }
  }

  setFocusActor(actor: ActorId | null) {
    if (this.focusActor === actor) return;
    this.focusActor = actor;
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
      player: { x: this.player.position.x, z: this.player.position.z },
      target: this.target
        ? { x: this.target.x, z: this.target.z }
        : null,
      nearby: this.nearby,
      npcs: [...this.npcs.entries()].map(([actor, npc]) => ({
        actor,
        pos: { x: npc.group.position.x, z: npc.group.position.z },
        screen: project(
          npc.group.position.x,
          0.9,
          npc.group.position.z,
        ),
        labelScreen: project(
          npc.group.position.x,
          2.0,
          npc.group.position.z,
        ),
      })),
    };
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    if (paused) {
      this.keys.clear();
      this.target = null;
      this.pendingAction = null;
      if (this.lastPrompt !== null) {
        this.lastPrompt = null;
        this.callbacks.onPrompt(null);
      }
      this.renderer.domElement.style.cursor = 'default';
    }
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    this.renderer.dispose();
    canvas.remove();
    this.labelRenderer.domElement.remove();
  }
}
