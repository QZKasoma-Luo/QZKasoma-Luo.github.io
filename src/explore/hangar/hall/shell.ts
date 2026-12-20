// The hall itself: nine walls with their posts, a window as wide as three of them,
// a ceiling with rings of light, and the two rings that float over the car.
import type { Sheet } from '../../../scene/draft';
import { TAU } from '../../../scene/math';
import type { Vec3 } from '../../../scene/math';
import { Pen, rounded } from '../../kit/pen';
import type { Point } from '../../kit/pen';
import { HALL_M as H } from './matter';
import { CABINS, DEEP, DOOR, FLAT, HIGH, LINTEL, SIDE, SIDES, TOP, WALL, WIDE, bearing } from './plan';

const SNOW = 0xeceeee, PALE = 0xd5d9db, MID = 0xa4abb0, SLATE = 0x59636b, COAL = 0x2a3036, JET = 0x15191d;
/** How far the window leans into the hall. */
const LEAN = 0.1;

/** A flat light with a thin frame, lying on the XY plane of the local frame. */
export function strip(d: Pen, x: number, y: number, z: number, w: number, h: number, mat: number = H.strip, frame = 0.022) {
  d.quad([x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z], SNOW, mat);
  if (!frame) return;
  const W = w / 2 + frame, K = h / 2 + frame;
  for (const [a, b, c, e] of [[-W, -K, W, -h / 2], [-W, h / 2, W, K], [-W, -h / 2, -w / 2, h / 2], [w / 2, -h / 2, W, h / 2]]) d.box(x + (a + c) / 2, y + (b + e) / 2, z, c - a, e - b, 0.03, JET, { mat: H.dark, edge: false });
}
/** A plate with two corners cut off, raised from the wall. */
export function plate(d: Pen, x: number, y: number, w: number, h: number, z: number, deep: number, cut: number, color: number, mat: number = H.panel) {
  const X = w / 2, Y = h / 2;
  d.at(x, y, 0, null, () => d.cut([[-X, -Y], [X - cut, -Y], [X, -Y + cut], [X, Y], [-X + cut, Y], [-X, Y - cut]], [], z, z + deep, color, { mat, bevel: Math.min(0.02, deep / 2.2) }));
}
/** The outline of a cabin's door, grown by `g`. */
const door = (g = 0): Point[] => {
  const X = DOOR + g, Y = LINTEL + g, c = 0.62 + g * 0.41;
  return [[-X, 0], [-X, Y - c], [-X + c, Y], [X - c, Y], [X, Y - c], [X, 0]];
};

/** One wall with a cabin behind it. Its ceiling goes to `lid`, which comes off with the roof. */
function berth(d: Pen, lid: Pen) {
  const W = WIDE / 2;
  // The wall round the door, and a thick frame in it
  d.cut([[-W, 0], ...door(0.3), [W, 0], [W, HIGH], [-W, HIGH]], [], -0.5, -0.12, PALE, { mat: H.panel, edge: false });
  d.cut([...door(0.34), ...door(0).reverse()], [], -0.62, 0.12, SNOW, { mat: H.panel, bevel: 0.05 });
  d.cut([...door(0.02), ...door(-0.1).reverse()], [], -0.5, -0.04, JET, { mat: H.dark, edge: false });
  // A line of light follows the frame on the inside
  const line = door(-0.05).map(([x, y]): Vec3 => [x, Math.max(0.02, y), -0.03]);
  d.pipe(line, 0.021, SNOW, { mat: H.strip, n: 6 });
  // Above it: plates, a long light, small vents
  strip(d, 0, 3.98, -0.1, 6.1, 0.11);
  for (const s of [-1, 1]) {
    plate(d, s * 2.05, 4.62, 3.5, 0.72, -0.12, 0.1, 0.16, SNOW);
    if (s > 0) for (let i = 0; i < 5; i += 1) d.box(3.3 - i * 0.14, 4.62, 0.005, 0.07, 0.34, 0.03, SLATE, { mat: H.dark, edge: false });
    d.box(s * 0.62, 4.62, 0.0, 0.05, 0.4, 0.02, SNOW, { mat: H.amber, edge: false });
    plate(d, s * 3.66, 1.9, 0.36, 2.9, -0.12, 0.08, 0.1, MID);
  }
  // The room behind: side walls, back wall, ceiling
  const X = DOOR + 0.35, Y = LINTEL + 0.4, Z = -DEEP;
  d.quad([-X, 0, -0.5], [-X, 0, Z], [-X, Y, Z], [-X, Y, -0.5], SNOW, H.panel).quad([X, 0, Z], [X, 0, -0.5], [X, Y, -0.5], [X, Y, Z], SNOW, H.panel);
  d.quad([-X, 0, Z], [X, 0, Z], [X, Y, Z], [-X, Y, Z], SNOW, H.panel);
  for (const s of [-1, 1]) {
    for (const z of [-1.35, -2.3, -3.25]) d.line([s * (X - 0.004), 0, z], [s * (X - 0.004), Y, z], 0x151a1f, 0.4);
    d.box(s * (X - 0.02), 0.12, (Z - 0.5) / 2, 0.04, 0.24, -Z - 0.5, COAL, { mat: H.dark, edge: false });
    strip(d, s * (X - 0.16), Y / 2, Z + 0.03, 0.05, Y - 0.7);
  }
  d.box(0, 0.12, Z + 0.02, X * 2, 0.24, 0.04, COAL, { mat: H.dark, edge: false });
  // A loop of light under its ceiling
  const loop = rounded(X * 2 - 1.3, -Z - 1.7, 0.5, 6).map(([x, z]): Vec3 => [x, Y - 0.05, z + (Z - 0.5) / 2]);
  lid.quad([-X, Y, Z], [X, Y, Z], [X, Y, -0.5], [-X, Y, -0.5], PALE, H.panel).pipe(loop, 0.05, SNOW, { mat: H.strip, n: 6, closed: true });
}

/** A post where two walls meet. */
function post(d: Pen, slim: boolean) {
  const w = slim ? 0.5 : 1.06, h = HIGH + 0.5;
  d.cut([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], [], -0.5, 0.1, slim ? MID : PALE, { mat: H.panel, bevel: 0.06, edge: !slim });
  if (slim) {
    for (const s of [-1, 1]) d.box(s * 0.19, h / 2, 0.11, 0.035, h - 1.3, 0.02, SNOW, { mat: H.strip, edge: false });
    d.box(0, h / 2, 0.13, 0.2, h - 1, 0.06, COAL, { mat: H.dark, edge: false });
    return;
  }
  // A shield in front with a deep slot for the light
  d.cut([[-0.4, 0.34], [0.4, 0.34], [0.4, 4.4], [0.26, 4.62], [-0.26, 4.62], [-0.4, 4.4]], [[[-0.1, 0.62], [0.1, 0.62], [0.1, 4.08], [-0.1, 4.08]]], 0.1, 0.3, SNOW, { mat: H.panel, bevel: 0.03 });
  d.box(0, 2.35, 0.14, 0.2, 3.5, 0.05, JET, { mat: H.dark, edge: false }).box(0, 2.35, 0.19, 0.075, 3.3, 0.03, SNOW, { mat: H.strip, edge: false });
  d.box(0, 4.86, 0.16, 0.62, 0.22, 0.12, SLATE, { mat: H.dark, edge: false });
  // A lit foot, and a small console
  d.block(0, 0.13, 0.22, 1.02, 0.26, 0.5, 0.05, COAL, { mat: H.dark });
  d.box(0, 0.135, 0.475, 0.9, 0.1, 0.02, SNOW, { mat: H.amber, edge: false });
  for (const s of [-1, 1]) d.box(s * 0.3, 1.5, 0.305, 0.07, 0.012, 0.01, SNOW, { mat: H.amber, edge: false });
}

/** One of the three walls of the window: a row of consoles, a leaning frame, thin rails across. */
function window(d: Pen, i: number) {
  const W = WIDE / 2;
  d.at(0, 0, 0, null, () => {
    // Sill and consoles
    d.at(-W, 0, 0, { ry: Math.PI / 2 }, () => d.cut([[0.2, 0], [-0.62, 0], [-0.62, 0.16], [-0.52, 0.22], [-0.52, 0.5], [-0.62, 0.58], [-0.62, 0.66], [-0.12, 0.86], [0.2, 0.86]], [], 0, WIDE, COAL, { mat: H.dark, bevel: 0.015, edge: false }));
    strip(d, 0, 0.36, 0.53, WIDE - 1.5, 0.05, H.amber, 0);
    for (let k = -3; k <= 3; k += 1) {
      const x = k * 1.02;
      d.at(x, 0.765, 0.37, { rx: -1.19 }, () => {
        d.block(0, 0, 0.02, 0.86, 0.4, 0.05, 0.015, (k + i) % 2 ? PALE : MID, { mat: H.panel });
        d.box(-0.12, 0.02, 0.05, 0.5, 0.24, 0.006, SNOW, { mat: (k * 3 + i) % 4 === 1 ? H.amber : H.cool, edge: false });
        for (let j = 0; j < 4; j += 1) d.box(0.2 + (j % 2) * 0.12, 0.07 - (j >> 1) * 0.12, 0.05, 0.07, 0.07, 0.012, j === 2 ? SNOW : JET, { mat: j === 2 ? H.strip : H.dark, edge: false });
      });
    }
  });
  // The frame, leaning into the hall
  d.at(0, 0.8, 0.02, { rx: LEAN }, () => {
    const h = 4.75, top = W - 0.17;
    d.box(0, 0.07, -0.06, WIDE, 0.16, 0.3, SLATE, { mat: H.dark, edge: false });
    d.at(0, h, 0, null, () => d.cut([[-top, -0.2], [top, -0.2], [top, 0.75], [-top, 0.75]], [], -0.3, 0.14, PALE, { mat: H.panel, bevel: 0.05 }));
    strip(d, 0, h - 0.07, 0.15, WIDE - 1.3, 0.075);
    for (let k = -2; k <= 2; k += 1) plate(d, k * 1.5, h + 0.36, 1.3, 0.4, 0.14, 0.05, 0.1, SNOW);
    // Rails with short lights in them
    for (const [y, z, r] of [[3.3, 0.12, 0.018], [3.38, 0.12, 0.01]]) d.rod([-top, y, z], [top, y, z], r, JET, { mat: H.dark, n: 6 });
    for (const x of [-2.6, 0.3, 2.35]) d.box(x, 3.3, 0.142, 0.62, 0.02, 0.012, SNOW, { mat: H.strip, edge: false });
  });
}

export function shell(): { shell: Sheet; lids: Sheet } {
  const d = new Pen(), lid = new Pen();
  for (let i = 0; i < SIDES; i += 1) {
    const a = bearing(i), far = i >= CABINS.length;
    const here = (pen: Pen, draw: () => void) => pen.at(Math.sin(a) * WALL, 0, Math.cos(a) * WALL, { ry: a + Math.PI }, draw);
    here(d, () => (far ? window(d, i) : here(lid, () => berth(d, lid))));
    // Posts stand on the corner to the right of each wall.
    const c = a - SIDE / 2, r = WALL / Math.cos(SIDE / 2), slim = i === 6 || i === 7;
    d.at(Math.sin(c) * r, 0, Math.cos(c) * r, { ry: c + Math.PI, rx: slim ? LEAN * 0.92 : 0 }, () => post(d, slim));
  }
  return { shell: d.finish(), lids: lid.finish() };
}

export function ceiling(): Sheet {
  const d = new Pen(), at = (a: number, r: number, y: number): Vec3 => [Math.sin(a) * r, y, Math.cos(a) * r], k = 1 / Math.cos(SIDE / 2);
  for (let i = 0; i < SIDES; i += 1) {
    const a = bearing(i), l = a - SIDE / 2, r = a + SIDE / 2;
    d.quad(at(l, WALL * k, HIGH), at(r, WALL * k, HIGH), at(r, FLAT * k, TOP), at(l, FLAT * k, TOP), PALE, H.panel);
    // A beam along each corner, with a light in it
    d.pipe([at(r, WALL * k - 0.3, HIGH + 0.02), at(r, FLAT * k, TOP - 0.08), at(r, 2.4, TOP - 0.08)], 0.13, MID, { mat: H.panel, n: 4 });
    const mid = (q: number) => HIGH + ((TOP - HIGH) * (WALL - q)) / (WALL - FLAT) - 0.05;
    d.pipe([at(a, WALL - 0.9, mid(WALL - 0.9)), at(a, FLAT + 0.6, mid(FLAT + 0.6))], 0.045, SNOW, { mat: H.strip, n: 5 });
    d.poly([at(l, FLAT * k, TOP), at(r, FLAT * k, TOP), [0, TOP, 0]], PALE, H.panel);
  }
  for (const [r, w] of [[1.55, 0.34], [3.55, 0.15], [5.75, 0.22]]) {
    d.turn([[r - w - 0.07, TOP], [r - w - 0.07, TOP - 0.1], [r - w, TOP - 0.1], [r - w, TOP - 0.06], [r + w, TOP - 0.06], [r + w, TOP - 0.1], [r + w + 0.07, TOP - 0.1], [r + w + 0.07, TOP]], [SLATE, SLATE, SLATE, SNOW, SLATE, SLATE, SLATE], { n: 90, mats: [H.dark, H.dark, H.dark, H.strip, H.dark, H.dark, H.dark], edge: false });
  }
  d.turn([[0, TOP - 0.5], [0.32, TOP - 0.46], [0.5, TOP - 0.3], [0.8, TOP]], SLATE, { mat: H.dark, n: 36, edge: false });
  return d.finish();
}

/** A ring of thin light in a dark band, lying flat. It floats over the car. */
export function hoop(r: number, lights: number): Sheet {
  const d = new Pen();
  d.turn([[r - 0.04, -0.045], [r + 0.04, -0.045], [r + 0.055, 0], [r + 0.04, 0.045], [r - 0.04, 0.045], [r - 0.04, -0.045]], [SLATE, COAL, COAL, SLATE, COAL], { n: 120, mat: H.dark, edge: false });
  for (let i = 0; i < lights; i += 1) {
    const a = (i / lights) * TAU, w = (TAU / lights) * 0.84;
    d.arc(r - 0.024, r + 0.024, -0.052, -0.047, a, a + w, SNOW, { mat: H.strip, n: Math.ceil(100 / lights), edge: false, sides: false });
    d.turn([[r - 0.044, 0.02], [r - 0.044, -0.02]], SNOW, { mat: H.strip, n: Math.ceil(100 / lights), arc: w, phase: a, edge: false });
  }
  return d.finish();
}

/** Half a ring that stands across the car and runs along it. With its mirror image it makes a whole one. Across is z. */
export function arch(): Sheet {
  const d = new Pen(), N = 72, at = (a: number, r: number, x: number): Vec3 => [x, Math.sin(a) * r, Math.cos(a) * r];
  const rows = (r: number, x: number) => Array.from({ length: N + 1 }, (_, i) => at((i / N) * Math.PI, r, x));
  d.net([rows(2.12, -0.07), rows(2.12, 0.07), rows(2.27, 0.05), rows(2.27, -0.05), rows(2.12, -0.07)], COAL, { mat: H.dark });
  d.net([rows(2.115, -0.035), rows(2.115, 0.035)], SNOW, { mat: H.strip });
  for (const s of [-1, 1]) d.net([rows(2.185, s * 0.064), rows(2.205, s * 0.061)], SNOW, { mat: H.amber });
  for (let i = 1; i < 12; i += 1) { const a = (i / 12) * Math.PI; d.box(0, Math.sin(a) * 2.28, Math.cos(a) * 2.28, 0.09, 0.04, 0.04, SLATE, { mat: H.dark, edge: false }); }
  for (const s of [-1, 1]) d.block(0, 0.06, s * 2.23, 0.5, 0.12, 0.3, 0.03, SLATE, { mat: H.dark }).box(0, 0.06, s * 2.385, 0.3, 0.03, 0.01, SNOW, { mat: H.amber, edge: false });
  return d.finish();
}
