import * as THREE from 'three';
import type { HairStyle, Outfit } from '../engine/content';
import { box, mat } from './primitives';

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

export function makeCharacter(look: CharacterLook, player = false) {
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

  // Simple arms give the low-poly people a silhouette and let them gesture.
  // They share the outfit and skin materials, so they stay cheap and coherent.
  const sleeveMat = mat(look.bodyColor);
  const handMat = mat(look.skin);
  const makeArm = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.3 * build, 1.02, 0);
    pivot.rotation.z = side * 0.12;
    const sleeve = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.055, 0.23, 4, 8),
      sleeveMat,
    );
    sleeve.position.y = -0.14;
    pivot.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 8), handMat);
    hand.position.y = -0.3;
    pivot.add(hand);
    g.add(pivot);
    return pivot;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);
  g.userData.armL = armL;
  g.userData.armR = armR;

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
