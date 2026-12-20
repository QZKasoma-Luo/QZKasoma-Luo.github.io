// The campus as a turntable: the ground inside and around Ring Road, cut out as a
// disc and set in a ring that carries seven years. Outlines come from
// OpenStreetMap (campus.json); heights are rounded. One unit is 40 metres.
import type { Sheet } from '../../scene/draft';
import { TAU, random } from '../../scene/math';
import type { Vec3 } from '../../scene/math';
import { INK, M, Pen } from '../kit/pen';
import type { Point } from '../kit/pen';
import data from './campus.json';
import { LAP } from './years';

export const UNIT = 40;
/** Edge of the ground, centre line and half width of Ring Road. */
export const DISC = 10, ROAD = 308 / UNIT, LANE = 0.17;
export const DEEP = 0.86;
/** Heights are drawn taller than they are, or the disc would read as flat. */
const TALL = 1.55;
export const FLOOR = (3.9 / UNIT) * TALL;

const p2 = (flat: number[]): Point[] => {
  const out: Point[] = [];
  for (let i = 0; i < flat.length; i += 2) out.push([flat[i] / (2 * UNIT), flat[i + 1] / (2 * UNIT)]);
  return out;
};
const middle = (p: Point[]): Point => {
  // Area centroid, so an L-shaped wing is labelled where it stands.
  let a = 0, x = 0, y = 0;
  p.forEach((s, i) => { const t = p[(i + 1) % p.length], c = s[0] * t[1] - t[0] * s[1]; a += c; x += (s[0] + t[0]) * c; y += (s[1] + t[1]) * c; });
  return [x / (3 * a), y / (3 * a)];
};
const within = (q: Point, poly: Point[]) => {
  let odd = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const a = poly[i], b = poly[j];
    if (a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd;
  }
  return odd;
};

interface Building { n: string; h: number; p: number[]; o?: number[][] }
const buildings = (data.buildings as Building[]).map((b) => ({ name: b.n, outline: p2(b.p), holes: (b.o ?? []).map(p2), height: (b.h / 2 / UNIT) * TALL }));
const named = (name: string) => {
  const b = buildings.find((x) => x.name === name);
  if (!b) throw new Error(`No outline for ${name}`);
  const [x, z] = middle(b.outline);
  return { x, z, y: b.height };
};
const water = data.water.map(p2);
/** The pool in front of the library. */
const pool = water.reduce((best, w) => { const l = named('Mearns Centre for Learning'), d = (q: Point[]) => { const c = middle(q); return Math.hypot(c[0] - l.x, c[1] - l.z); }; return d(w) < d(best) ? w : best; });

const spot = (name: string, up = 0.35): Vec3 => { const b = named(name); return [b.x, b.y + up, b.z]; };
const [fx, fz] = middle(pool);
export const FOUNTAIN: Vec3 = [fx, 0.02, fz];
/** Points the page pins its names to. */
export const PLACES: Record<string, Vec3> = {
  library: spot('Mearns Centre for Learning'),
  fountain: [fx, 0.5, fz],
  engineering: spot('Engineering/Computer Science Building'),
  centre: spot('Jamie Cassels Centre'),
  union: spot('Student Union Building'),
  clearihue: spot('Clearihue Building'),
};

/** Which buildings light up for engineering and computer science. */
const OWN = new Set(['Engineering/Computer Science Building', 'Engineering Laboratory Wing', 'Engineering Office Wing']);

export interface Model {
  ground: Sheet;
  own: Sheet;
  bezel: Sheet;
  base: Sheet;
  bus: Sheet;
}

function conifer(d: Pen, x: number, z: number, s: number, r: () => number) {
  const phase = r() * 6, n = 6, tone = [0xaab4b0, 0x9fabaa, 0xb6bfba][Math.floor(r() * 3)];
  d.at(x, 0, z, { ry: phase, s }, () => {
    d.rod([0, 0, 0], [0, 0.3, 0], 0.035, INK.grey, { n: 4, mat: M.leaf });
    for (const [y, q, h] of [[0.16, 0.3, 0.52], [0.46, 0.22, 0.44], [0.74, 0.13, 0.36]]) d.turn([[q, y], [q * 0.46, y + h * 0.48], [0, y + h]], tone, { n, mat: M.leaf, edge: false, crease: 1.2 });
  });
}
function broadleaf(d: Pen, x: number, z: number, s: number, r: () => number) {
  const tone = [0xc3cac4, 0xd0d5cd, 0xb8c1bd][Math.floor(r() * 3)];
  d.at(x, 0, z, { ry: r() * 6, s }, () => {
    d.rod([0, 0, 0], [0, 0.36, 0], 0.03, INK.grey, { n: 4, mat: M.leaf });
    d.turn([[0.06, 0.26], [0.25, 0.38], [0.32, 0.58], [0.25, 0.8], [0.1, 0.93], [0, 0.95]], tone, { n: 7, mat: M.leaf, edge: false, crease: 2 });
  });
}

function ground(d: Pen) {
  const r = random(1963);
  // The block of earth itself
  d.arc(0, DISC, -DEEP, 0, 0, TAU, 0xe4e7e4, { n: 180, mat: M.lawn, side: 0xb1babf, sideMat: M.strata, rim: 0.8 });
  for (const g of data.grass) d.flat(p2(g), [], 0.004, 0xcfd6d0, { mat: M.lawn });
  for (const g of data.wood) d.flat(p2(g), [], 0.005, 0xbcc6c0, { mat: M.lawn });
  for (const g of data.parking) d.flat(p2(g), [], 0.0065, 0xc4cacc, { mat: M.road });
  for (const l of data.lanes) d.ribbon(p2(l), 0.1, 0.009, 0xb9c1c5, { mat: M.road });
  for (const l of data.paths) d.ribbon(p2(l), 0.062, 0.012, 0xf6f6f2, { mat: M.lawn });
  for (const l of data.roads) d.ribbon(p2(l), 0.24, 0.015, 0x87929a, { mat: M.road });
  // Ring Road: kerb, carriageway. The run of years is drawn on it in the shader.
  d.arc(ROAD - LANE - 0.035, ROAD + LANE + 0.035, 0, 0.018, 0, TAU, 0xf6f6f2, { n: 220, sides: false, edge: false, mat: M.lawn });
  d.arc(ROAD - LANE, ROAD + LANE, 0, 0.021, 0, TAU, 0x343c44, { n: 220, sides: false, edge: false, mat: 23 });
  for (const w of water) {
    d.raise(w, [], 0, 0.028, 0xd7dcdc, { mat: M.clay, ink: 0.4 });
    const c = middle(w);
    d.flat(w.map(([x, z]): Point => [c[0] + (x - c[0]) * 0.94, c[1] + (z - c[1]) * 0.94]), [], 0.031, 0x7fb1c4, { mat: M.pool });
  }
  // Street lamps on the outside of the ring
  for (let i = 0; i < 56; i += 1) {
    const a = ((i + 0.5) / 56) * TAU, s = Math.sin(a), c = Math.cos(a), q = ROAD + LANE + 0.09;
    d.rod([s * q, 0, c * q], [s * q, 0.23, c * q], 0.006, INK.steel, { n: 4, mat: M.metal });
    d.rod([s * q, 0.23, c * q], [s * (q - 0.09), 0.235, c * (q - 0.09)], 0.005, INK.steel, { n: 4, mat: M.metal });
  }
  // Trees: the mapped ones, and a wood wherever the map shows one
  const solid = buildings.map((b) => b.outline), taken: Point[] = [];
  const free = (q: Point, gap: number) => Math.abs(Math.hypot(q[0], q[1]) - ROAD) > LANE + 0.1 && Math.hypot(q[0], q[1]) < DISC - 0.14 && !solid.some((s) => within(q, s)) && !taken.some((t) => Math.hypot(t[0] - q[0], t[1] - q[1]) < gap);
  for (const q of p2(data.trees)) if (free(q, 0.1)) {
    taken.push(q);
    broadleaf(d, q[0], q[1], 0.36 + r() * 0.2, r);
  }
  for (const w of data.wood.map(p2)) {
    const xs = w.map((q) => q[0]), zs = w.map((q) => q[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), wide = Math.max(...xs) - x0, deep = Math.max(...zs) - z0;
    for (let k = 0; k < wide * deep * 46; k += 1) {
      const q: Point = [x0 + r() * wide, z0 + r() * deep];
      if (!within(q, w) || !free(q, 0.155)) continue;
      taken.push(q);
      if (r() < 0.78) conifer(d, q[0], q[1], 0.52 + r() * 0.42, r);
      else broadleaf(d, q[0], q[1], 0.46 + r() * 0.24, r);
    }
  }
}

function block(d: Pen, b: (typeof buildings)[number], r: () => number, color: number) {
  d.raise(b.outline, b.holes, 0, b.height, color, { mat: M.facade, roof: 0xf4f4ef, roofMat: M.lawn });
  // A parapet, then the plant rooms every flat roof has
  const n = b.outline.length;
  b.outline.forEach((p, i) => {
    const q = b.outline[(i + 1) % n];
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.12) d.quad([p[0], b.height, p[1]], [q[0], b.height, q[1]], [q[0], b.height + 0.03, q[1]], [p[0], b.height + 0.03, p[1]], color, M.clay);
  });
  const xs = b.outline.map((p) => p[0]), zs = b.outline.map((p) => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), wide = Math.max(...xs) - x0, deep = Math.max(...zs) - z0;
  let placed = 0;
  for (let k = 0; k < 40 && placed < Math.min(6, 1 + wide * deep * 1.4); k += 1) {
    const x = x0 + r() * wide, z = z0 + r() * deep, w = 0.12 + r() * 0.26, h = 0.05 + r() * 0.08, e = 0.1 + r() * 0.2;
    const corners: Point[] = [[x - w / 2, z - e / 2], [x + w / 2, z - e / 2], [x + w / 2, z + e / 2], [x - w / 2, z + e / 2]];
    if (!corners.every((c) => within(c, b.outline) && !b.holes.some((o) => within(c, o)))) continue;
    d.box(x, b.height + h / 2, z, w, h, e, k % 3 ? 0xe6e9e7 : 0xb1babf, { edge: true });
    placed += 1;
  }
}

function bezel(d: Pen) {
  // The scale of years: a tick a month, a long one each January.
  d.arc(DISC + 0.22, DISC + 1.5, -0.62, -0.4, 0, TAU, 0x2d343b, { n: 200, mat: M.board, rim: 0.9 });
  d.arc(DISC + 0.1, DISC + 0.22, -0.7, -0.34, 0, TAU, 0xb1babf, { n: 200, mat: M.brushed, rim: 0.5 });
  d.arc(DISC + 1.5, DISC + 1.62, -0.7, -0.34, 0, TAU, 0xb1babf, { n: 200, mat: M.brushed, rim: 0.5 });
  for (let m = 0; m < LAP; m += 1) {
    const jan = (m + 8) % 12 === 0, sep = m === 0, a = (m / LAP) * TAU, w = jan ? 0.011 : 0.0045, r0 = DISC + 0.3, r1 = DISC + (jan ? 0.74 : m % 3 === 1 ? 0.5 : 0.42);
    d.arc(r0, r1, -0.4, -0.394, a - w, a + w, sep || jan ? 0xffd800 : 0xd6dad9, { n: 1, sides: false, edge: false, mat: sep || jan ? M.signal : M.lawn });
  }
}

function base(d: Pen) {
  d.turn([[0, -0.72], [DISC + 1.72, -0.72], [DISC + 1.9, -0.84], [DISC + 1.9, -1.16], [DISC + 1.74, -1.3], [0, -1.3]], [0xe9ebe8, 0xf1f1ec, 0xf1f1ec, 0xd6dad9, 0xd6dad9], { n: 160, mat: M.clay });
  // The pointer: the month under it is the one the page talks about.
  d.at(0, 0, DISC + 1.9, null, () => {
    d.cut([[-0.34, -1.06], [0.34, -1.06], [0.34, -0.66], [-0.34, -0.66]], [], -0.16, 0.16, INK.graphite, { bevel: 0.03, mat: M.metal });
    d.slab([[-0.3, 0.2], [0.3, 0.2], [0.3, -0.1], [0, -0.92], [-0.3, -0.1]], -0.37, -0.3, INK.yellow, { mat: M.signal });
  });
}

function bus(d: Pen) {
  d.block(0, 0.085, 0, 0.1, 0.1, 0.34, 0.016, 0xffffff, { mat: M.paint, edge: true });
  d.box(0, 0.1, 0, 0.103, 0.036, 0.3, 0x20303c, { mat: M.glass, edge: false });
  d.box(0, 0.052, 0, 0.104, 0.014, 0.335, INK.yellow, { mat: M.signal, edge: false });
  for (const z of [-0.1, 0.1]) d.box(0, 0.03, z, 0.092, 0.05, 0.055, INK.ink, { mat: M.rubber, edge: false });
}

const draw = (fn: (d: Pen) => void) => { const d = new Pen(); fn(d); return d.finish(); };

export function build(): Model {
  const r = random(8);
  return {
    ground: draw((d) => { ground(d); buildings.filter((b) => !OWN.has(b.name)).forEach((b) => block(d, b, r, 0xf7f7f3)); }),
    own: draw((d) => buildings.filter((b) => OWN.has(b.name)).forEach((b) => block(d, b, r, 0xf7f7f3))),
    bezel: draw(bezel),
    base: draw(base),
    bus: draw(bus),
  };
}

export const buffers = (model: Model) => Object.values(model).flatMap((s: Sheet) => [s.position.buffer, s.normal.buffer, s.color.buffer, s.linePosition.buffer, s.lineColor.buffer]) as ArrayBuffer[];
