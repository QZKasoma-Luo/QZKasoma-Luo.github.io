// The sea floor and what stands on it.
import type { Sheet } from '../../scene/draft';
import { TAU, fbm, mix, random, ridge, smooth } from '../../scene/math';
import type { Vec3 } from '../../scene/math';
import { boat, buoy, fish, sensor, vehicle } from '../../scene/parts/sea';
import { INK, M, Pen } from '../kit/pen';
import { BUOY, PLACES } from './sim';

/** The middle of the network. */
export const MID: [number, number] = [2, -0.3];
/** The surface of the water, drawn far too close to the floor. */
export const TOP = 3.45;

/** Height of the floor. */
export function bed(x: number, z: number) {
  const back = smooth(-5.6, -12, z);
  return (fbm(x * 0.14 + 4.2, z * 0.14 + 1.7, 4) - 0.5) * 2.5 + (fbm(x * 0.6 + 9, z * 0.6 + 3, 3) - 0.5) * 0.3 + back * (0.3 + 3.4 * ridge(x * 0.13 + 7.4, z * 0.11 + 2, 3)) - smooth(3.6, 10, z) * 1.3;
}
export const SEATS = PLACES.slice(0, BUOY).map(([x, z]): Vec3 => [x, bed(x, z) - 0.04, z]);
/** Where the sound comes from: the top of a sensor, and what hangs under the buoy. */
/** Sensors are drawn a little larger than the buoy, or they would drown among the rings. */
export const SIZE = 1.22;
export const HEADS: Vec3[] = [...SEATS.map(([x, y, z]): Vec3 => [x, y + 0.88 * SIZE, z]), [PLACES[BUOY][0], TOP - 1.2, PLACES[BUOY][1]]];

/** Tufts of something soft: foot, lean, height. Drawn as strokes, because they sway. */
export const TUFTS: { at: Vec3; lean: [number, number]; tall: number; phase: number }[] = [];
{
  const r = random(40);
  for (let i = 0; i < 58; i += 1) {
    const x = mix(-8, 13, r()), z = mix(-8, 7.5, r()), tall = 0.3 + r() * 0.45;
    if (PLACES.some(([a, b]) => Math.hypot(x - a, z - b) < 0.8)) continue;
    for (let k = 0; k < 5; k += 1) {
      const a = r() * TAU, q = r() * 0.14, l = 0.12 + 0.2 * r(), bx = x + Math.cos(a) * q, bz = z + Math.sin(a) * q;
      TUFTS.push({ at: [bx, bed(bx, bz), bz], lean: [Math.cos(a) * l, Math.sin(a) * l], tall: tall * (0.6 + 0.5 * r()), phase: x + z * 0.7 });
    }
  }
}

const clear = (x: number, z: number, r: number) => PLACES.every(([a, b]) => Math.hypot(x - a, z - b) > r);

function floor(d: Pen) {
  const rows: Vec3[][] = [];
  for (let z = -14; z <= 13.51; z += 0.25) {
    const row: Vec3[] = [];
    for (let x = -14; x <= 18.01; x += 0.25) row.push([x, bed(x, z), z]);
    rows.push(row);
  }
  d.net(rows, 0xa9b6bd, { mat: M.ground });
  const r = random(21);
  for (let i = 0; i < 120; i += 1) {
    const x = mix(-12, 16, r()), z = mix(-12, 9, r()), s = 0.1 + 0.5 * r() ** 2.4 + (z < -6 ? 0.25 : 0);
    if (!clear(x, z, 0.75 + s)) continue;
    // A lump: a ball pushed in here and out there
    const n = 7, lump: Vec3[][] = [], a = r() * 9, flat = 0.5 + 0.35 * r();
    for (let k = 0; k <= 5; k += 1) {
      const t = (k / 5) * Math.PI;
      lump.push(Array.from({ length: n }, (_, j): Vec3 => {
        const g = (j / n) * TAU, q = s * (0.72 + 0.5 * fbm(a + Math.cos(g) * 1.3 + k * 0.5, a + Math.sin(g) * 1.3, 2));
        return [x + Math.sin(t) * Math.cos(g) * q, bed(x, z) + s * 0.12 - Math.cos(t) * q * flat, z + Math.sin(t) * Math.sin(g) * q];
      }));
    }
    for (let k = 0; k < 5; k += 1) for (let j = 0; j < n; j += 1) {
      const q = (j + 1) % n, [p0, p1, p2, p3] = [lump[k][j], lump[k][q], lump[k + 1][q], lump[k + 1][j]];
      d.tri(p0, p2, p1, 0x8b979e).tri(p0, p3, p2, 0x8b979e);
    }
  }
}

/** Put round a sensor its neighbour has stopped listening to. */
function fence(d: Pen) {
  const n = 12, r = 0.92, post = (i: number, y: number): Vec3 => [Math.cos((TAU * i) / n) * r, y, Math.sin((TAU * i) / n) * r];
  for (let i = 0; i < n; i += 1) d.rod(post(i, -0.15), post(i, 0.5), 0.02, INK.yellow, { n: 5, mat: M.signal });
  for (const y of [0.22, 0.44]) d.torus(0, y, 0, r, 0.017, INK.yellow, { n: 40, k: 5, mat: M.signal });
}

function mooring(d: Pen) {
  const [x, z] = PLACES[BUOY], foot = [x + 0.7, z - 0.5], y = bed(foot[0], foot[1]), pts: Vec3[] = [];
  for (let i = 0; i <= 18; i += 1) {
    const t = i / 18;
    pts.push([mix(x, foot[0], t ** 1.6), mix(TOP - 1.1, y + 0.2, t), mix(z, foot[1], t ** 1.6)]);
  }
  d.pipe(pts, 0.013, INK.graphite, { n: 5, mat: M.metal });
  for (const i of [7, 8]) d.at(...pts[i], null, () => d.turn([[0, -0.085], [0.06, -0.06], [0.085, 0], [0.06, 0.06], [0, 0.085]], INK.yellow, { n: 14, mat: M.signal }));
  d.block(foot[0], y + 0.08, foot[1], 0.46, 0.26, 0.4, 0.03, INK.silver);
}

const draft = (fn: (d: Pen) => void): Sheet => {
  const d = new Pen();
  fn(d);
  return d.finish();
};
export const build = () => ({
  floor: draft(floor), mooring: draft(mooring), fence: draft(fence),
  sensor: draft((d) => sensor(d, [0, 0, 0], 1, 0)),
  buoy: draft(buoy), boat: draft(boat), vehicle: draft(vehicle), fish: draft(fish),
  plate: draft((d) => d.block(0, 0, 0, 0.34, 0.07, 0.34, 0.02, INK.white)),
});
export type Model = ReturnType<typeof build>;
