// The ground: a headland on the right, falling through the surf to a seabed.
// The block is cut at z = CUT so the water column and the strata are visible,
// the way a survey section would show them.
import { clamp, fbm, mix, noise, ridge, smooth } from './math';
import type { Vec3 } from './math';
import { INK, MAT } from './draft';

export const CUT = 3.2;
export const FLOOR = -7.7;
export const WEST = -19;
export const EAST = 16;
export const NORTH = -11.5;

/** Level ground for the things that get built on it: x range, z range, falloff, height. */
const PADS: [number, number, number, number, number, number][] = [
  [5.25, 8.1, -2.35, -0.42, 0.55, 3.55],
  [3.72, 6.05, 0.16, 3.6, 0.38, 1.32],
];

/** x of the waterline for a given z. */
export const coast = (z: number) =>
  2.82 + 0.42 * Math.sin(z * 0.62 + 0.4) + (noise(z * 0.85 + 3.1, 1.7) - 0.5) * 0.9 + smooth(-2.4, -10, z) * 2.6;

/**
 * Shore to deep water: a terrace for the lab, a bluff for the light, a shallow
 * shelf where the kelp grows, then the drop-off where the network sits.
 */
export function height(x: number, z: number) {
  const d = x - coast(z);
  let y: number;
  if (d > 0) {
    const bluff = mix(2.15, 3.75, smooth(-0.6, 0.5, z));
    const step = smooth(0, 0.95, d) * 1.28 + smooth(bluff - 0.6, bluff + 0.5, d) * 2.2;
    const crag = (ridge(x * 0.62 + 4.2, z * 0.62) - 0.42) * 1.25 * smooth(0.05, 1.3, d);
    const fine = (fbm(x * 2.7, z * 2.7, 3) - 0.5) * 0.3 * smooth(0, 0.8, d);
    y = 0.02 + step + crag + fine - smooth(6.5, 12, d) * 0.8;
  } else {
    const e = -d;
    const drop = smooth(3.0, 6.4, e);
    const shelf = -(0.06 + 1.42 * smooth(0, 1.5, e) + 3.45 * drop + 0.62 * smooth(7, 14, e));
    const rough = 0.34 + 0.85 * smooth(2.4, 4.2, e) * smooth(8.4, 5.4, e);
    const rock = (ridge(x * 0.46 + 9.4, z * 0.46 + 2.6, 3) - 0.46) * rough * smooth(0.2, 2, e);
    const fine = (fbm(x * 1.9 + 7, z * 1.9, 3) - 0.5) * 0.2 * smooth(0, 1, e);
    y = shelf + rock + fine;
  }
  for (const [x0, x1, z0, z1, r, h] of PADS) {
    const gap = Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(z0 - z, z - z1, 0));
    const t = smooth(r, 0, gap);
    if (t > 0) y = mix(y, h, t);
  }
  return y;
}

export interface Surface {
  position: Float32Array;
  normal: Int8Array;
  color: Uint8Array;
  index: Uint32Array;
}

const rgb = (hex: number): Vec3 => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const blend = (a: number, b: number, t: number): Vec3 => {
  const A = rgb(a), B = rgb(b);
  return [mix(A[0], B[0], t), mix(A[1], B[1], t), mix(A[2], B[2], t)];
};

/** Columns are dense around the model and stretch out towards the faded edges. */
function columns() {
  const out: number[] = [];
  for (let x = WEST; x < EAST; ) {
    out.push(x);
    x += x < -11 ? 0.2 : x < -7.5 ? 0.115 : x < 10 ? 0.074 : 0.15;
  }
  out.push(EAST);
  return out;
}

function mesh(xs: number[], zs: number[], h: (x: number, z: number) => number, tint: (y: number, steep: number, x: number, z: number) => Vec3, mat: number, skirt = false): Surface {
  const w = xs.length, n = zs.length;
  const extra = skirt ? w * 2 : 0;
  const position = new Float32Array((w * n + extra) * 3);
  const normal = new Int8Array((w * n + extra) * 4);
  const color = new Uint8Array((w * n + extra) * 4);
  const index = new Uint32Array(((w - 1) * (n - 1) + (skirt ? w - 1 : 0)) * 6);
  let v = 0;
  const e = 0.045;
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < w; i += 1) {
      const x = xs[i], z = zs[j], y = h(x, z);
      const dx = (h(x + e, z) - h(x - e, z)) / (2 * e), dz = (h(x, z + e) - h(x, z - e)) / (2 * e);
      const l = Math.hypot(dx, 1, dz);
      position.set([x, y, z], v * 3);
      normal.set([(-dx / l) * 127, (1 / l) * 127, (-dz / l) * 127, 0], v * 4);
      const c = tint(y, 1 - 1 / l, x, z);
      color.set([c[0], c[1], c[2], mat], v * 4);
      v += 1;
    }
  }
  let k = 0;
  for (let j = 0; j < n - 1; j += 1) {
    for (let i = 0; i < w - 1; i += 1) {
      const a = j * w + i, b = a + 1, c = a + w, d = c + 1;
      index.set([a, c, b, b, c, d], k);
      k += 6;
    }
  }
  if (skirt) {
    const z = zs[n - 1], top = v;
    for (let i = 0; i < w; i += 1) {
      const x = xs[i], y = h(x, z);
      for (const yy of [y, FLOOR]) {
        position.set([x, yy, z], v * 3);
        normal.set([0, 0, 127, 0], v * 4);
        // The wall shader needs the depth below the local surface.
        color.set([clamp((y - yy) / 12) * 255, clamp((y + 8) / 14) * 255, 0, MAT.wall], v * 4);
        v += 1;
      }
    }
    for (let i = 0; i < w - 1; i += 1) {
      const a = top + i * 2;
      index.set([a, a + 1, a + 2, a + 2, a + 1, a + 3], k);
      k += 6;
    }
  }
  return { position, normal, color, index };
}

export function ground() {
  const zs: number[] = [];
  for (let z = NORTH; z < CUT; z += z < -6 ? 0.14 : 0.08) zs.push(z);
  zs.push(CUT);
  return mesh(columns(), zs, height, (y, steep) => {
    if (y > 0.06) return blend(INK.snow, INK.silver, clamp(steep * 1.15 - 0.2));
    return blend(INK.white, INK.silver, clamp(steep * 0.9 + 0.08));
  }, MAT.ground, true);
}

/** The range across the strait, drawn pale and low behind the headland. */
export function mountains() {
  const xs: number[] = [], zs: number[] = [];
  for (let x = -96; x <= 78; x += 0.52) xs.push(x);
  for (let z = -86; z < -52; z += 1.1) zs.push(z);
  const h = (x: number, z: number) => {
    // The foot wanders like a coast, and comes forward to stand right behind the city.
    const foot = -53 - 9 * fbm(x * 0.11 + 3, 7.7, 4) * (1 - smooth(8, 16, x) * smooth(60, 50, x));
    const body = smooth(foot, -68, z) * smooth(-88, -74, z);
    const swell = 0.55 + 0.45 * Math.sin(x * 0.061 + 0.8) * Math.cos(x * 0.023 - 0.4);
    return 0.01 + body * swell * (1.2 + 9.4 * ridge(x * 0.058 + 2.2, z * 0.058, 5));
  };
  return mesh(xs, zs, h, (_y, steep) => blend(INK.snow, INK.silver, clamp(steep * 0.9)), MAT.ground);
}
