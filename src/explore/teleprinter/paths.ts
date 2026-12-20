// The way the sheet takes round the roller, and the way the tape takes from its roll
// through the punch, over the edge, and along the desk into a coil.
import { TAU, add, clamp, cross, dot, length, mix, normalize, scale, smooth, sub } from '../../scene/math';
import type { Vec3 } from '../../scene/math';
import { PUNCH, REEL, ROLL, TAPE } from './model';

/** Points at even steps: the middle of the paper and its place along it, the way to its upper (right) edge, the way its face looks. */
export interface Band {
  n: number;
  /** x y z and the length from the line or the punch, then the two directions: three rows of n. */
  data: Float32Array;
  from: number;
  to: number;
}
function band(points: Vec3[], zero: number, n: number, frame: (t: Vec3, s: number) => [Vec3, Vec3]): Band {
  const at = [0];
  for (let i = 1; i < points.length; i += 1) at.push(at[i - 1] + length(sub(points[i], points[i - 1])));
  const all = at[at.length - 1], data = new Float32Array(n * 12), off = zero < 0 ? 0 : at[zero];
  const find = (s: number): Vec3 => {
    let i = 1;
    while (i < at.length - 1 && at[i] < s) i += 1;
    const t = clamp((s - at[i - 1]) / (at[i] - at[i - 1] || 1));
    return [0, 1, 2].map((k) => mix(points[i - 1][k], points[i][k], t)) as Vec3;
  };
  const p = Array.from({ length: n }, (_, i) => find((all * i) / (n - 1)));
  p.forEach((c, i) => {
    const s = (all * i) / (n - 1) - off, [side, face] = frame(normalize(sub(p[Math.min(n - 1, i + 1)], p[Math.max(0, i - 1)])), s);
    data.set([...c, s], i * 4);
    data.set([...side, 0], (n + i) * 4);
    data.set([...face, 0], (2 * n + i) * 4);
  });
  return { n, data, from: -off, to: all - off };
}

/** Round the roller, up and slightly back, and over. */
export function sheet(): Band {
  const points: Vec3[] = [], r = ROLL.r + 0.012, step = 0.04;
  let a = -2.4, y = ROLL.y + r * Math.sin(a), z = ROLL.z + r * Math.cos(a), s = r * a;
  const zero = Math.round(-s / step);
  for (; a < 3.5 && s < 11.4; s += step) {
    points.push([0, y, z]);
    // How fast it bends: round the roller, nearly straight, then over the top
    const bend = a < 0.2 ? 1 / r : mix(0.012, 0.92, smooth(5.4, 7.2, s));
    a += bend * step;
    y += Math.cos(a) * step;
    z -= Math.sin(a) * step;
  }
  return band(points, zero, 150, (t) => [[1, 0, 0], cross([1, 0, 0], t)]);
}

/** Where the coil stands, and its outermost turn. */
export const COIL = { x: -6.6, z: 6.7, r: 1.52, turns: 5, gap: 0.2 };
export function tape(): Band {
  const { x, y, z } = PUNCH, low = TAPE.wide / 2 + 0.012, { r, turns, gap } = COIL;
  // Corners of the way; a smooth curve goes through all of them.
  const way: Vec3[] = [[x, REEL.y - REEL.r, REEL.z], [x, y - 0.01, 0], [x, y, z], [x, y - 0.02, z + 1.1], [x + 0.06, y - 0.5, z + 2.5], [x + 0.02, mix(y, low, 0.7), z + 3.8], [x - 0.5, low + 0.04, z + 5.2], [x - 1.9, low, z + 6.3], [3.1, low, 7.9], [1.1, low, 8.3], [-0.9, low, 7.95], [-2.9, low, 7.8], [-4.9, low, 8.08]];
  const spiral = (i: number): Vec3 => { const a = (i / 40) * TAU, q = r - (gap * i) / 40; return [COIL.x - Math.sin(a) * q, low, COIL.z + Math.cos(a) * q]; };
  const points: Vec3[] = [], K = 14;
  way.push(spiral(0), spiral(6));
  let zero = 0;
  for (let i = 0; i < way.length - 2; i += 1) for (let k = 0; k < K; k += 1) {
    if (i === 2 && k === 0) zero = points.length;
    const p = [way[Math.max(0, i - 1)], way[i], way[i + 1], way[i + 2]], t = k / K;
    points.push([0, 1, 2].map((c) => 0.5 * (2 * p[1][c] + (p[2][c] - p[0][c]) * t + (2 * p[0][c] - 5 * p[1][c] + 4 * p[2][c] - p[3][c]) * t * t + (3 * p[1][c] - p[0][c] - 3 * p[2][c] + p[3][c]) * t * t * t)) as Vec3);
  }
  for (let i = 0; i <= turns * 40; i += 1) points.push(spiral(i));
  return band(points, zero, 1000, (t, s) => {
    // In the punch the tape lies flat. On its way down it gives a quarter turn and then stands on its edge.
    const flat = normalize(cross(t, [0, 1, 0])), up = normalize(sub([0, 1, 0], scale(t, dot(t, [0, 1, 0])))), q = smooth(0.7, 5.6, s) * (Math.PI / 2);
    const side = add(scale(flat, Math.cos(q)), scale(up, Math.sin(q)));
    return [side, cross(scale(t, -1), side)];
  });
}
