// One wheel, outside towards +z: 215/45R18 on a rim with ten spokes that widen
// and twist a little towards the edge. The brake behind it does not turn with it.
import { TAU, normalize, smooth } from '../../../scene/math';
import type { Vec3 } from '../../../scene/math';
import { M } from '../../kit/pen';
import { TYRE } from './form';
import { CAR } from './matter';
import { Shell } from './skin';

const ALLOY = 0x8b9298, SPOKES = 10;
const polar = (r: number, a: number, z: number): Vec3 => [Math.cos(a) * r, Math.sin(a) * r, z];

/** Round body from a profile of [radius, z]. */
function lathe(s: Shell, profile: [number, number][], color: number, mat: number, n = 72) {
  s.sheet(profile.map(([r, z]) => Array.from({ length: n }, (_, i) => polar(r, (TAU * i) / n, z))), color, mat, true);
}

export function wheel(): Shell {
  const s = new Shell(), R = TYRE;
  // Tyre: tread with four grooves, shoulders, side walls
  const tread: [number, number][] = [[R - 0.0105, 0.094], [R - 0.0035, 0.084]];
  for (const z of [0.057, 0.02, -0.02, -0.057]) tread.push([R - 0.0006, z + 0.0052], [R - 0.0075, z + 0.0045], [R - 0.0075, z - 0.0045], [R - 0.0006, z - 0.0052]);
  tread.push([R - 0.0035, -0.084], [R - 0.0105, -0.094]);
  lathe(s, tread, 0x1a1c1e, CAR.tyre, 64);
  lathe(s, [[0.236, 0.085], [0.241, 0.0945], [0.2465, 0.0995], [0.249, 0.0985], [0.262, 0.1065], [0.281, 0.1085], [0.2975, 0.1045], [0.2985, 0.1058], [0.3005, 0.1055], [0.3015, 0.103], [0.31, 0.0985], [R - 0.0105, 0.094]], 0x1a1c1e, CAR.tyre, 80);
  lathe(s, [[0.236, -0.085], [0.262, -0.106], [0.281, -0.108], [0.31, -0.098], [R - 0.0105, -0.094]], 0x1a1c1e, CAR.tyre, 40);
  // Rim: lip and barrel
  lathe(s, [[0.2385, 0.083], [0.2412, 0.0895], [0.2402, 0.0935], [0.2365, 0.0945], [0.2325, 0.092], [0.229, 0.085], [0.2262, 0.07], [0.2225, 0.045], [0.209, 0.02], [0.2055, -0.03], [0.214, -0.07], [0.234, -0.088]], ALLOY, CAR.alloy, 72);

  // Spokes: a crowned face, a bevel on either side, then down to the back
  for (let k = 0; k < SPOKES; k += 1) {
    const a0 = (TAU * k) / SPOKES, rows: Vec3[][] = [];
    for (let i = 0; i <= 10; i += 1) {
      const t = i / 10, r = 0.05 + 0.181 * t, w = 0.0128 + 0.0195 * t ** 1.2 + 0.006 * smooth(0.86, 1, t), z = 0.0585 + 0.011 * t + 0.008 * Math.sin(Math.PI * t) + 0.006 * smooth(0.82, 1, t), twist = 0.05 * t * t, tilt = 0.17 + 0.1 * t;
      const p = (u: number, h: number) => polar(Math.hypot(r, u), a0 + twist + Math.atan2(u, r), h);
      rows.push([p(-w - 0.0045, z - 0.042), p(-w - 0.003, z - 0.0085 + tilt * w), p(-w, z - 0.001 + tilt * w), p(-w * 0.5, z + 0.0012 + tilt * w * 0.5), p(0, z + 0.0016), p(w * 0.5, z + 0.0012 - tilt * w * 0.5), p(w, z - 0.001 - tilt * w), p(w + 0.003, z - 0.0085 - tilt * w), p(w + 0.0045, z - 0.042)]);
    }
    // The face and the two flanks apart, so the edge between them stays crisp
    for (const [from, to] of [[0, 1], [1, 2], [2, 6], [6, 7], [7, 8]]) s.sheet(rows.map((r) => r.slice(from, to + 1)), ALLOY, CAR.alloy);
  }
  // Hub, five nuts, a plain cap
  lathe(s, [[0.078, 0.012], [0.077, 0.044], [0.0725, 0.0525], [0.064, 0.0565], [0.036, 0.0585], [0.034, 0.061]], ALLOY, CAR.alloy, 60);
  lathe(s, [[0.034, 0.061], [0.0325, 0.066], [0.0285, 0.068], [0.0275, 0.0672]], 0xcfd4d8, M.chrome, 40);
  lathe(s, [[0.0275, 0.0672], [0.014, 0.0684], [0.0002, 0.0688]], 0x121416, CAR.gloss, 40);
  for (let i = 0; i < 5; i += 1) {
    const a = (TAU * (i + 0.25)) / 5, c = polar(0.0572, a, 0);
    const ring = (r: number, z: number, n = 12) => Array.from({ length: n }, (_, j): Vec3 => { const q = (TAU * j) / n; return [c[0] + Math.cos(q) * r, c[1] + Math.sin(q) * r, z]; });
    s.sheet([ring(0.0125, 0.0582), ring(0.0118, 0.0545), ring(0.0112, 0.052)], 0x0c0e10, M.rubber, true);
    s.sheet([ring(0.0092, 0.052), ring(0.0088, 0.0615), ring(0.0066, 0.0635), ring(0.0002, 0.0638)], 0x9aa1a7, M.chrome, true);
  }
  // Valve
  s.sheet([0.0026, 0.0022].map((r, i) => Array.from({ length: 8 }, (_, j): Vec3 => { const q = (TAU * j) / 8, b = polar(0.213 - i * 0.004, 0.31, 0.05 + i * 0.022); return [b[0] + Math.cos(q) * r, b[1] + Math.sin(q) * r, b[2]]; })), 0x0c0e10, M.rubber, true);
  return s;
}

/** Disc and caliper. `front` is larger. */
export function brake(front: boolean): Shell {
  const s = new Shell(), r = front ? 0.1475 : 0.1325, z = 0.012;
  lathe(s, [[0.074, z + 0.02], [0.0745, z + 0.011], [0.08, z + 0.011]], 0x3a3f44, M.metal, 48);
  lathe(s, [[0.08, z + 0.011], [r - 0.0015, z + 0.011], [r, z + 0.0095], [r, z - 0.0095], [r - 0.0015, z - 0.011], [0.08, z - 0.011]], 0xa4abb0, M.brushed, 72);
  // Caliper over the disc
  const a0 = front ? 2.62 : 0.2, n = 10, at = (q: number, i: number, h: number) => polar(q, a0 + (i / n - 0.5) * 0.92, h), lane = (q: number, h: number) => Array.from({ length: n + 1 }, (_, i) => at(q, i, h));
  const ring = [lane(r - 0.052, z + 0.014), lane(r - 0.05, z + 0.038), lane(r - 0.02, z + 0.044), lane(r + 0.018, z + 0.036), lane(r + 0.021, z - 0.03)];
  s.sheet(ring, 0x2b2f33, M.metal);
  for (const i of [0, n]) s.quad([at(r - 0.052, i, z + 0.014), at(r - 0.05, i, z + 0.038), at(r + 0.018, i, z + 0.036), at(r + 0.021, i, z - 0.03)], Array(4).fill(normalize([-Math.sin(a0 + (i / n - 0.5) * 0.92) * (i ? 1 : -1), Math.cos(a0 + (i / n - 0.5) * 0.92) * (i ? 1 : -1), 0])), 0x24282c, M.metal);
  return s;
}
