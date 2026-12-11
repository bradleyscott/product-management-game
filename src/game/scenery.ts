import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { box, canvasTexture, mat } from './primitives';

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
export function makeTaskChair(color: string) {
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
export function makeSky() {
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

export function makeFacadeTexture(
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

export const ROOF_TONES = ['#8e9ba0', '#b7ac9c', '#9aa4a5', '#a88f7c'];

export function makePlant(x: number, z: number) {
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
