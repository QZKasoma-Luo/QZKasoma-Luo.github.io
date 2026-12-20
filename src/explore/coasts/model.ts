// What stands on and round the table: its bed with the rails, the gantry that
// runs on them, pins, ships, and the bridge at its real place and length.
import type { Sheet } from '../../scene/draft';
import { mix } from '../../scene/math';
import type { Vec3 } from '../../scene/math';
import { INK, M, Pen } from '../kit/pen';
import { BASE, DEEP, KM, ROUTE, TUNNEL, WIDE } from './places';

const X = WIDE / 2, Z = DEEP / 2;
/** Centre line of the rails, and the height of the beam. */
export const RAIL = Z + 0.62;
export const BEAM = 2.5;
/** How far the gantry runs: off the slab at either end. */
export const ENDS = X + 0.75;

function bed(d: Pen) {
  const w = WIDE + 2.6, e = DEEP + 2.5, top = BASE + 0.02;
  d.block(0, BASE - 0.2, 0, w, 0.4, e, 0.1, INK.graphite, { mat: M.paint, edge: true });
  d.block(0, BASE - 0.02, 0, WIDE + 0.3, 0.1, DEEP + 0.3, 0.04, INK.steel, { mat: M.paint, edge: true });
  for (const k of [1, -1]) {
    // Rail, its clamps, and a toothed rack beside it
    d.box(0, top + 0.1, k * RAIL, w - 0.3, 0.14, 0.12, INK.silver, { mat: M.metal });
    d.box(0, top + 0.19, k * RAIL, w - 0.3, 0.05, 0.2, INK.silver, { mat: M.metal });
    for (let i = 0; i <= 20; i += 1) d.box(mix(-w / 2 + 0.35, w / 2 - 0.35, i / 20), top + 0.05, k * RAIL, 0.12, 0.08, 0.34, INK.steel, { edge: false });
  }
  // Scale along the front: a stroke for every kilometre, a block for every ten
  for (let km = 0; km <= 64; km += 1) {
    const ten = km % 10 === 0, five = km % 5 === 0;
    d.box(-X + km / KM, BASE + 0.008, Z + 1.02, ten ? 0.06 : 0.018, 0.012, ten ? 0.22 : five ? 0.16 : 0.09, ten ? INK.yellow : INK.snow, { mat: ten ? M.signal : M.clay, edge: false });
  }
  for (const sx of [1, -1]) for (const sz of [1, -1]) d.at(sx * (w / 2 - 0.5), BASE - 0.4, sz * (e / 2 - 0.5), null, () => d.turn([[0, -0.34], [0.3, -0.34], [0.34, -0.28], [0.3, -0.2], [0.16, -0.16], [0.16, 0]], INK.ink, { n: 24, mat: M.rubber }));
}

/** Drawn at x = 0. The sheet of light below the beam belongs to the scene. */
function gantry(d: Pen) {
  for (const k of [1, -1]) {
    const z = k * RAIL;
    d.block(0, BASE + 0.34, z, 1.15, 0.2, 0.42, 0.05, INK.graphite, { mat: M.paint, edge: true });
    for (const x of [-0.4, 0.4]) d.at(x, BASE + 0.2, z, { rx: Math.PI / 2 }, () => d.turn([[0, -0.14], [0.11, -0.14], [0.11, 0.14], [0, 0.14]], INK.steel, { n: 16, mat: M.metal }));
    // Leg: two posts that lean together, with a brace
    for (const s of [1, -1]) {
      const a: Vec3 = [s * 0.42, BASE + 0.44, z], b: Vec3 = [s * 0.17, BEAM - 0.16, z], o = 0.085;
      const ring = (p: Vec3): Vec3[] => [[p[0] - o, p[1], p[2] - o], [p[0] + o, p[1], p[2] - o], [p[0] + o, p[1], p[2] + o], [p[0] - o, p[1], p[2] + o]], u = ring(a), v = ring(b);
      for (let i = 0; i < 4; i += 1) { const j = (i + 1) % 4; d.quad(u[j], u[i], v[i], v[j], INK.yellow, M.signal).line(u[i], v[i], INK.ink, 0.7); }
    }
    for (const t of [0.26, 0.56, 0.82]) { const y = mix(BASE + 0.44, BEAM - 0.16, t), x = mix(0.42, 0.17, t); d.box(0, y, z, x * 2, 0.07, 0.1, INK.yellow, { mat: M.signal }); }
    d.block(0, BEAM, z, 0.62, 0.42, 0.36, 0.05, INK.graphite, { mat: M.paint, edge: true });
  }
  // Beam: a lattice of four chords
  const h = 0.15, long = RAIL - 0.16, n = 22;
  for (const x of [-h, h]) for (const y of [BEAM - h, BEAM + h]) d.box(x, y, 0, 0.055, 0.055, long * 2, INK.yellow, { mat: M.signal });
  for (let i = 0; i < n; i += 1) {
    const a = mix(-long, long, i / n), b = mix(-long, long, (i + 1) / n), s = i % 2 ? 1 : -1;
    for (const x of [-h, h]) d.rod([x, BEAM - s * h, a], [x, BEAM + s * h, b], 0.02, INK.yellow, { n: 4, mat: M.signal });
    for (const y of [-h, h]) d.rod([-s * h, BEAM + y, a], [s * h, BEAM + y, b], 0.016, INK.yellow, { n: 4, mat: M.signal });
  }
  d.box(0, BEAM - 0.24, 0, 0.05, 0.05, long * 2, INK.ink, { mat: M.paint });
}

/** The carriage on the beam, and the pen that hangs from it. */
function carriage(d: Pen) {
  d.block(0, BEAM, 0, 0.52, 0.46, 0.44, 0.06, INK.graphite, { mat: M.paint, edge: true });
  d.box(0, BEAM + 0.27, 0, 0.3, 0.08, 0.26, INK.yellow, { mat: M.signal });
  d.box(0.265, BEAM + 0.02, 0, 0.012, 0.16, 0.22, 0x9fd8e8, { mat: M.lamp, edge: false });
  d.box(0, BEAM - 0.3, 0, 0.18, 0.18, 0.18, INK.silver, { mat: M.metal });
}
/** Pen with its tip at the origin. The scene stretches nothing: the rod slides up through the carriage. */
function pen(d: Pen) {
  d.turn([[0, 0], [0.012, 0.02], [0.05, 0.17], [0.05, 0.42], [0.022, 0.44], [0.022, 3.2], [0, 3.2]], INK.steel, { n: 12, mat: M.metal });
  d.turn([[0.052, 0.2], [0.066, 0.22], [0.066, 0.36], [0.052, 0.38]], INK.yellow, { n: 12, mat: M.signal });
}

function pin(d: Pen) {
  d.rod([0, 0, 0], [0, 0.62, 0], 0.016, INK.ink, { n: 6, mat: M.metal });
  d.at(0, 0.72, 0, { ry: Math.PI / 4 }, () => {
    const r = 0.13, t: Vec3 = [0, r * 1.15, 0], b: Vec3 = [0, -r * 1.15, 0], q: Vec3[] = [[r, 0, r], [-r, 0, r], [-r, 0, -r], [r, 0, -r]];
    for (let i = 0; i < 4; i += 1) { const u = q[i], v = q[(i + 1) % 4]; d.tri(t, v, u, INK.yellow, M.signal).tri(b, u, v, INK.yellow, M.signal).line(u, v, INK.ink, 0.8).line(t, u, INK.ink, 0.7).line(b, u, INK.ink, 0.6); }
  });
}

function ship(d: Pen) {
  d.raise([[-0.24, -0.045], [0.16, -0.05], [0.27, 0], [0.16, 0.05], [-0.24, 0.045]], [], -0.02, 0.05, INK.graphite, { ink: 0.8 });
  for (let i = 0; i < 5; i += 1) d.box(-0.06 + i * 0.056, 0.075, 0, 0.05, 0.05, 0.085, [INK.yellow, INK.white, INK.coral, INK.silver, INK.white][i], { edge: true });
  d.box(-0.17, 0.1, 0, 0.07, 0.1, 0.08, INK.snow);
}
function ferry(d: Pen) {
  d.raise([[-0.17, -0.04], [0.1, -0.042], [0.2, 0], [0.1, 0.042], [-0.17, 0.04]], [], -0.02, 0.035, INK.white, { ink: 0.8 });
  d.box(-0.02, 0.06, 0, 0.24, 0.05, 0.066, INK.snow).box(0.02, 0.1, 0, 0.12, 0.03, 0.05, INK.yellow, { mat: M.signal });
}

/** Deck of the bridge on short piers. The tunnel is left open. */
function bridge(d: Pen) {
  let km = 0;
  const along = ROUTE.map((p, i) => (km += i ? Math.hypot(p[0] - ROUTE[i - 1][0], p[1] - ROUTE[i - 1][1]) * KM : 0));
  const fine: [number, number, number][] = [];
  for (let i = 1; i < ROUTE.length; i += 1) {
    const a = ROUTE[i - 1], b = ROUTE[i], n = Math.max(1, Math.ceil((along[i] - along[i - 1]) / 0.25));
    for (let k = i === 1 ? 0 : 1; k <= n; k += 1) fine.push([mix(a[0], b[0], k / n), mix(a[1], b[1], k / n), mix(along[i - 1], along[i], k / n)]);
  }
  const high = (q: number) => (q > TUNNEL[0] - 0.4 && q < TUNNEL[1] + 0.4 ? 0.02 : 0.1);
  for (let i = 1; i < fine.length; i += 1) {
    const a = fine[i - 1], b = fine[i], mid = (a[2] + b[2]) / 2;
    if (mid > TUNNEL[0] && mid < TUNNEL[1]) continue;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (-(b[1] - a[1]) / l) * 0.034, nz = ((b[0] - a[0]) / l) * 0.034, y = high(a[2]), v = high(b[2]);
    d.quad([a[0] + nx, y, a[1] + nz], [b[0] + nx, v, b[1] + nz], [b[0] - nx, v, b[1] - nz], [a[0] - nx, y, a[1] - nz], INK.yellow, 23);
    for (const s of [1, -1]) d.quad([a[0] + nx * s, y - 0.035, a[1] + nz * s], [b[0] + nx * s, v - 0.035, b[1] + nz * s], [b[0] + nx * s, v, b[1] + nz * s], [a[0] + nx * s, y, a[1] + nz * s], INK.yellow, 23);
    if (i % 5 === 0) d.box(a[0], y / 2 - 0.03, a[1], 0.018, y, 0.05, INK.white, { mat: 23, edge: false });
  }
  // The two islands at the ends of the tunnel
  for (const at of TUNNEL) {
    const k = fine.findIndex((p) => p[2] >= at), p = fine[k], q = fine[k + 1] ?? p, way = Math.atan2(-(q[1] - p[1]), q[0] - p[0]);
    d.at(p[0], 0, p[1], { ry: way }, () => d.raise(Array.from({ length: 20 }, (_, i): [number, number] => { const a = (i / 20) * Math.PI * 2; return [Math.cos(a) * 0.13, Math.sin(a) * 0.055]; }), [], -0.02, 0.05, INK.snow, { mat: 23, roofMat: 23, edge: false }));
  }
}

export interface Model { bed: Sheet; gantry: Sheet; carriage: Sheet; pen: Sheet; pin: Sheet; ship: Sheet; ferry: Sheet; bridge: Sheet }
const draw = (fn: (d: Pen) => void) => { const d = new Pen(); fn(d); return d.finish(); };
/** Small enough to build here and now. */
export const build = (): Model => ({ bed: draw(bed), gantry: draw(gantry), carriage: draw(carriage), pen: draw(pen), pin: draw(pin), ship: draw(ship), ferry: draw(ferry), bridge: draw(bridge) });
