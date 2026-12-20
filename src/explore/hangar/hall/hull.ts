// The ship round the hall, for the view from above: a hull along the backs of the cabins,
// machines in the wedges between them, two arms that reach past the window, the engines behind.
import type { Sheet } from '../../../scene/draft';
import { TAU } from '../../../scene/math';
import type { Vec3 } from '../../../scene/math';
import { Pen } from '../../kit/pen';
import type { Point } from '../../kit/pen';
import { HALL_M as H } from './matter';
import { CABINS, DEEP, SIDE, WALL, bearing } from './plan';
import { plate } from './shell';

const SNOW = 0xeceeee, PALE = 0xd5d9db, MID = 0xa4abb0, SLATE = 0x59636b, COAL = 0x2a3036, JET = 0x15191d;
const BACK = WALL + DEEP, SLOPE = Math.tan(SIDE / 2), DECK = 3.86;

/** The hull in section: how far behind the cabins, how high, and what the face from here to the next point is. */
const PROFILE: [number, number, number, number][] = [
  [0.03, DECK, PALE, H.panel], [1.0, DECK, SNOW, H.panel], [1.22, 3.62, JET, H.dark], [1.22, 3.16, SNOW, H.panel], [2.1, 2.1, MID, H.panel], [2.1, 0.5, COAL, H.dark], [1.96, 0.36, COAL, H.dark], [1.96, -0.2, PALE, H.panel], [1.2, -1.9, COAL, H.dark],
];
/** One side of it, in the frame of the cabin's wall, cut to fit its neighbours. */
function side(d: Pen, i: number) {
  const at = (k: number, s: number): Vec3 => [s * (BACK + PROFILE[k][0]) * SLOPE, PROFILE[k][1], -DEEP - PROFILE[k][0]];
  for (let k = 0; k < PROFILE.length - 1; k += 1) d.quad(at(k, -1), at(k, 1), at(k + 1, 1), at(k + 1, -1), PROFILE[k][2], PROFILE[k][3]);
  // Seams across the deck, lamps in the groove, plates on the slope, a line of windows
  for (const x of [-3.6, -1.2, 1.2, 3.6]) d.line([x, DECK + 0.004, -DEEP], [x, DECK + 0.004, -DEEP - 1], 0x151a1f, 0.8).line([x * 1.06, 3.16, -DEEP - 1.225], [x * 1.06, 2.1, -DEEP - 2.105], 0x151a1f, 0.7);
  for (const x of [-4.2, -2.1, 0, 2.1, 4.2]) d.box(x, 3.4, -DEEP - 1.23, 1.3, 0.12, 0.03, SNOW, { mat: H.strip, edge: false });
  d.at(0, 2.63, -DEEP - 1.66, { ry: Math.PI, rx: -0.693 }, () => {
    for (const x of [-4.7, -2.45, 2.45, 4.7]) plate(d, x, 0, 1.9, 0.82, 0, 0.09, 0.2, i % 2 ? SNOW : PALE);
    d.box(0, 0.1, 0.02, 2.1, 0.5, 0.04, COAL, { mat: H.dark, edge: false });
    for (let k = -2; k <= 2; k += 1) d.box(k * 0.4, 0.1, 0.05, 0.1, 0.42, 0.04, SNOW, { mat: H.amber, edge: false });
  });
  d.box(0, 0.08, -DEEP - 1.99, 11.4, 0.1, 0.04, SNOW, { mat: H.amber, edge: false });
  // On the deck: a hatch, vents
  d.block(-2.4, DECK + 0.06, -DEEP - 0.5, 1.3, 0.14, 0.62, 0.05, SLATE, { mat: H.dark });
  for (let k = 0; k < 4; k += 1) d.box(1.8 + k * 0.32, DECK + 0.05, -DEEP - 0.5, 0.16, 0.1, 0.6, COAL, { mat: H.dark, edge: false });
}

/** Between two cabins, in the frame of the post: x to the side, −z outwards from the middle of the hall. */
const WEDGE: Point[] = [[-0.755, -12.02], [0.755, -12.02], [2.0, -15.45], [0, -16.18], [-2.0, -15.45]], PIT: Point[] = [[-0.5, -12.42], [0.5, -12.42], [1.5, -15.16], [0, -15.7], [-1.5, -15.16]];
function wedge(d: Pen, kind: number) {
  d.raise([...WEDGE].reverse(), [PIT], 2.5, DECK, PALE, { mat: H.panel, roofMat: H.panel });
  d.flat([...PIT].reverse(), [], 2.5, JET, { mat: H.dark });
  if (kind) {
    // A fan in a yellow ring
    d.at(0, 3.2, -14.3, null, () => {
      d.turn([[0.86, -0.5], [1.06, -0.5], [1.06, 0.3], [0.98, 0.38], [0.86, 0.3], [0.86, -0.5]], SNOW, { n: 48, mat: H.panel, edge: false });
      d.turn([[0.99, 0.385], [0.89, 0.325]], SNOW, { n: 48, mat: H.amber, edge: false });
      d.turn([[0.3, 0], [0.3, 0.16], [0.2, 0.26], [0, 0.28]], SLATE, { n: 24, mat: H.dark, edge: false });
      for (let k = 0; k < 9; k += 1) d.at(0, 0, 0, { ry: (k / 9) * TAU }, () => d.at(0.56, 0.06, 0, { rx: 0.55 }, () => d.box(0, 0, 0, 0.56, 0.03, 0.3, MID, { mat: H.metal, edge: false })));
    });
  } else {
    // Two tanks with straps, and the pipes between them
    for (const s of [-1, 1]) {
      d.at(s * 0.52, 3.16, -14.3, { rx: Math.PI / 2, rz: 0 }, () => {
        d.turn([[0, -1.02], [0.26, -0.98], [0.42, -0.82], [0.44, -0.7], [0.44, 0.7], [0.42, 0.82], [0.26, 0.98], [0, 1.02]].reverse() as Point[], s > 0 ? SNOW : MID, { n: 30, mat: H.panel, edge: false });
        for (const y of [-0.45, 0.45]) d.turn([[0.455, y + 0.05], [0.455, y - 0.05]], SNOW, { n: 30, mat: H.amber, edge: false });
      });
      d.pipe([[s * 0.2, 2.9, -12.6], [s * 0.24, 3.2, -12.9], [s * 0.4, 3.2, -13.3]], 0.07, SLATE, { mat: H.metal, n: 8 });
    }
  }
  d.box(0, DECK + 0.03, -12.2, 0.5, 0.06, 0.16, SNOW, { mat: H.amber, edge: false });
  // A lamp on the corner of the hull
  d.block(0, DECK + 0.1, -16.75, 0.34, 0.2, 0.34, 0.06, COAL, { mat: H.dark });
  d.box(0, DECK + 0.22, -16.75, 0.18, 0.08, 0.18, SNOW, { mat: H.red, edge: false });
}

/** An arm beside the window, s: which side. */
function arm(d: Pen, s: number) {
  const x = s * 13.5, y = 1.7, from = -6.2, to = -27;
  d.at(0, 0, 0, null, () => {
    const section: Point[] = [[-1.15, -0.5], [-0.8, -0.95], [0.8, -0.95], [1.15, -0.5], [1.15, 0.55], [0.75, 0.95], [-0.75, 0.95], [-1.15, 0.55]];
    d.at(x, y, 0, null, () => {
      d.cut(section, [], to + 1.6, from, PALE, { mat: H.panel });
      d.cut(section.map(([a, b]): Point => [a * 0.82, b * 0.78]), [], to, to + 1.7, COAL, { mat: H.dark, bevel: 0.2 });
      for (let z = from - 1.6; z > to + 2; z -= 3.1) d.cut(section.map(([a, b]): Point => [a * 1.1, b * 1.12]), [], z - 0.3, z + 0.3, SLATE, { mat: H.dark, bevel: 0.06 });
      // A channel with lamps on top, and a yellow mark on every second piece
      d.box(0, 0.955, (from + to) / 2 + 0.4, 0.66, 0.03, from - to - 3.4, JET, { mat: H.dark, edge: false });
      for (let z = from - 3.1, k = 0; z > to + 2; z -= 3.1, k += 1) { d.box(0, 0.98, z, 0.12, 0.03, 1.9, SNOW, { mat: H.strip, edge: false }); if (k % 2) for (const q of [-1, 1]) d.box(q * 0.56, 0.96, z, 0.14, 0.03, 1.5, SNOW, { mat: H.amber, edge: false }); }
      d.box(0, 0.7, to + 0.6, 0.3, 0.2, 0.3, SNOW, { mat: H.red, edge: false });
    });
    // Struts to the hull
    for (const [a, b] of [[-8.6, -6.4], [-11.6, -7.0]]) d.rod([x - s * 1.0, y + 0.2, a], [s * 11.2, 2.6, b], 0.17, MID, { mat: H.metal, n: 8 });
  });
}

/** Three engines behind the middle of the hall. */
function engines(d: Pen) {
  d.at(0, 0, 0, null, () => {
    d.cut([[-3.4, -1.5], [3.4, -1.5], [4.1, -0.6], [4.1, 1.5], [3.1, 2.7], [-3.1, 2.7], [-4.1, 1.5], [-4.1, -0.6]], [], 16.4, 20.2, PALE, { mat: H.panel, bevel: 0.25 });
    for (const x of [-2.4, -1.2, 0, 1.2, 2.4]) d.box(x, 2.72, 18.2, 0.5, 0.06, 2.6, x ? SLATE : COAL, { mat: H.dark, edge: false });
    for (const x of [-2.45, 0, 2.45]) d.at(x, 0.5, 20.2, { rx: Math.PI / 2 }, () => {
      d.turn([[0, 0.2], [0.72, 0.2], [0.8, 0.0], [1.1, 1.5], [1.2, 1.5], [1.08, -0.1]], [SNOW, SLATE, SLATE, COAL, COAL], { n: 40, mats: [H.cool, H.dark, H.dark, H.dark, H.dark], edge: false });
      d.turn([[1.17, 1.2], [1.14, 1.0]].reverse() as Point[], SNOW, { n: 40, mat: H.amber, edge: false });
    });
  });
}

export function hull(): Sheet {
  const d = new Pen();
  CABINS.forEach((_, i) => {
    const a = bearing(i);
    d.at(Math.sin(a) * WALL, 0, Math.cos(a) * WALL, { ry: a + Math.PI }, () => side(d, i));
  });
  for (let i = -1; i < CABINS.length; i += 1) d.at(0, 0, 0, { ry: bearing(i) - SIDE / 2 + Math.PI }, () => wedge(d, i & 1));
  // The hull ends beside the window.
  for (const s of [-1, 1]) d.at(0, 0, 0, { ry: s * SIDE * 3 + Math.PI }, () => d.poly(PROFILE.map(([p, y]): Vec3 => [0, y, -(BACK + p) / Math.cos(SIDE / 2)]), COAL, H.dark));
  for (const s of [-1, 1]) arm(d, s);
  engines(d);
  return d.finish();
}
