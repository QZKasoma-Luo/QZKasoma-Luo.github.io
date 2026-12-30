// What stands in the six cabins for good: signs over the doors, screens, benches, lockers,
// and the places for the exhibits (props.ts), which are fetched later.
// Everything is drafted in a wall's own frame: x to the right, z out into the hall.
import type { Sheet } from '../../../scene/draft';
import { TAU } from '../../../scene/math';
import type { Vec3 } from '../../../scene/math';
import { Pen, rounded } from '../../kit/pen';
import type { Point } from '../../kit/pen';
import { FIRST, PRINT } from './boards';
import { HALL_M as H } from './matter';
import { CABINS, DEEP, DOOR, WALL, bearing } from './plan';
import type { Cabin } from './plan';
import { plate } from './shell';

const SNOW = 0xeceeee, PALE = 0xd5d9db, MID = 0xa4abb0, SLATE = 0x59636b, COAL = 0x2a3036, JET = 0x15191d;
const BACK = -DEEP;

/** A picture of the hall's sheet, standing upright. */
function tile(d: Pen, n: number, x: number, y: number, z: number, w: number, h: number, mat: number) {
  d.tile([[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]], n, mat);
}
/** A screen in a thick frame on the back wall. */
function screen(d: Pen, i: number, x: number, y: number, w: number, h: number, mat: number = H.screen) {
  const z = BACK + 0.12;
  d.at(x, y, 0, null, () => {
    d.cut(rounded(w + 0.2, h + 0.2, 0.09, 4), [rounded(w, h, 0.03, 2)], BACK, z + 0.05, JET, { mat: H.dark, bevel: 0.02 });
    for (const s of [-1, 1]) d.box(s * (w / 2 + 0.19), 0, BACK + 0.07, 0.09, h * 0.6, 0.12, SLATE, { mat: H.dark, edge: false });
    d.box(0, -h / 2 - 0.15, z - 0.02, w * 0.34, 0.035, 0.03, SNOW, { mat: H.amber, edge: false });
  });
  tile(d, FIRST.screen + i, x, y, z, w, h, mat);
}
/** Low stage with a yellow edge. */
function stage(d: Pen, x: number, z: number, w: number, deep: number, h = 0.16) {
  const shape = (g: number): Point[] => { const X = w / 2 - g, Z = deep / 2 - g, c = 0.22; return [[-X + c, -Z], [X - c, -Z], [X, -Z + c], [X, Z - c], [X - c, Z], [-X + c, Z], [-X, Z - c], [-X, -Z + c]]; };
  d.at(x, 0, z, null, () => {
    d.slab(shape(0.06).reverse(), 0, h * 0.5, JET, { mat: H.dark, edge: false });
    d.slab(shape(0).reverse(), h * 0.5, h, COAL, { mat: H.dark, side: SLATE });
    const line = shape(0.1).map(([a, b]): Vec3 => [a, h + 0.004, b]);
    d.pipe(line, 0.012, SNOW, { mat: H.amber, n: 4, closed: true });
  });
}
/** Two lockers and a light on each side wall. */
function sides(d: Pen) {
  for (const s of [-1, 1]) d.at(s * (DOOR + 0.35), 0, 0, { ry: -s * (Math.PI / 2) }, () => {
    for (let i = 0; i < 3; i += 1) {
      const x = -s * (1.15 + i * 0.86 + 0.02);
      plate(d, x, 1.42, 0.74, 2.1, 0, 0.06, 0.12, i === 1 ? MID : SNOW);
      d.box(x + 0.24, 1.35, 0.075, 0.035, 0.36, 0.03, COAL, { mat: H.dark, edge: false });
      d.box(x - 0.1, 2.3, 0.066, 0.3, 0.02, 0.01, SNOW, { mat: i === 1 ? H.amber : H.strip, edge: false });
      plate(d, x, 2.86, 0.74, 0.56, 0, 0.05, 0.1, PALE);
    }
  });
}
/** A bench as they stand in ships: a hollow of light below, a thin cushion on top. */
function bench(d: Pen, x: number, z: number, w: number, deep = 0.44, ry = 0) {
  d.at(x, 0, z, { ry }, () => {
    d.box(0, 0.12, 0, w - 0.3, 0.24, deep - 0.2, JET, { mat: H.dark, edge: false });
    d.box(0, 0.2, deep / 2 - 0.09, w - 0.36, 0.03, 0.012, SNOW, { mat: H.amber, edge: false });
    d.block(0, 0.32, 0, w, 0.14, deep, 0.04, SNOW, { mat: H.panel, edge: true });
    d.block(0, 0.41, 0, w - 0.08, 0.06, deep - 0.08, 0.025, SLATE, { mat: H.dark });
  });
}
/** A long desk on two feet. */
function desk(d: Pen, x: number, z: number, w: number, deep: number, h: number) {
  d.at(x, 0, z, null, () => {
    d.block(0, h - 0.03, 0, w, 0.06, deep, 0.02, SNOW, { mat: H.panel, edge: true });
    d.box(0, h - 0.07, deep / 2 - 0.03, w - 0.1, 0.02, 0.02, SNOW, { mat: H.amber, edge: false });
    for (const s of [-1, 1]) d.at(s * (w / 2 - 0.28), 0, 0, { ry: Math.PI / 2 }, () => d.cut([[-deep / 2 + 0.06, 0], [deep / 2 - 0.06, 0], [deep / 2 - 0.06, 0.06], [0.14, 0.12], [0.1, h - 0.06], [-0.1, h - 0.06], [-0.14, 0.12], [-deep / 2 + 0.06, 0.06]], [], -0.04, 0.04, COAL, { mat: H.dark, bevel: 0.012 }));
  });
}

/** Where the leaning table of the campus turns: middle, lean, radius of its frame. */
export const ROUND = { at: [-0.86, 1.46, -2.15] as Vec3, lean: 0.92, r: 1.3 };
/** Height of the conveyor and its place. */
export const BELT = { z: -2.5, y: 1.02 };
/** The poster on the back wall of the projects' cabin: its middle and its size. */
const POSTER = { x: -0.98, y: 2.42, w: 0.8, h: 1.12 };
/** The tank: middle of its floor, size, height of the glass. */
export const TANK = { at: [-0.84, 0.46, -2.45] as Vec3, w: 3.4, d: 2.1, h: 2.2 };

const ROOMS: Record<Cabin, (d: Pen, i: number) => void> = {
  campus(d, i) {
    screen(d, i, 2.0, 2.06, 2.5, 1.56);
    const { at, lean, r } = ROUND;
    // A round frame that leans towards the door, on a foot with one thick arm
    d.at(at[0], at[1], at[2], { rx: lean }, () => {
      d.turn([[r + 0.01, -0.16], [r + 0.2, -0.16], [r + 0.26, -0.1], [r + 0.26, 0.02], [r + 0.2, 0.07], [r + 0.05, 0.07], [r + 0.01, 0.03], [r + 0.01, -0.16]], [SLATE, COAL, SNOW, SNOW, SNOW, JET, JET], { n: 120, mat: H.panel, mats: [H.dark, H.dark, H.panel, H.panel, H.panel, H.dark, H.dark], edge: false });
      d.turn([[r + 0.06, 0.074], [r + 0.105, 0.074]].reverse() as Point[], SNOW, { n: 120, mat: H.strip, edge: false });
      for (let k = 0; k < 24; k += 1) { const a = (k / 24) * TAU, q = r + 0.16, w = k % 6 ? 0.012 : 0.03; d.at(Math.sin(a) * q, 0.075, Math.cos(a) * q, { ry: a }, () => d.box(0, 0, 0, w, 0.006, 0.05, SNOW, { mat: k % 6 ? H.dark : H.amber, edge: false })); }
      d.turn([[0, -0.15], [r + 0.04, -0.15]].reverse() as Point[], COAL, { n: 60, mat: H.dark, edge: false });
      d.turn([[0, -0.34], [0.3, -0.34], [0.36, -0.15]], SLATE, { n: 36, mat: H.dark, edge: false });
    });
    d.at(at[0], 0, at[2], null, () => {
      d.turn([[0, 0.2], [0.62, 0.2], [0.78, 0.1], [0.82, 0]].reverse() as Point[], [COAL, COAL, SLATE], { n: 48, mat: H.dark });
      d.turn([[0.7, 0.165], [0.745, 0.135]].reverse() as Point[], SNOW, { n: 48, mat: H.amber, edge: false });
    });
    d.at(at[0], 0, at[2], { ry: Math.PI / 2 }, () => d.cut([[0.5, 0.1], [0.62, 0.5], [0.42, 1.22], [0.16, 1.42], [-0.02, 1.34], [0.14, 1.1], [0.2, 0.5], [-0.1, 0.1]], [], -0.14, 0.14, PALE, { mat: H.panel, bevel: 0.04 }));
    bench(d, 1.9, -3.4, 2.3);
  },
  mill(d, i) {
    screen(d, i, 2.0, 2.06, 2.5, 1.56);
    stage(d, -0.72, -2.35, 4.1, 2.9);
    // A rack of planks for the parts lists
    for (let k = 0; k < 3; k += 1) d.box(1.95, 0.22 + k * 0.3, -3.6, 2.1, 0.05, 0.6, SLATE, { mat: H.dark, edge: false });
    for (const s of [-1, 1]) d.box(1.95 + s * 1.05, 0.5, -3.6, 0.06, 1.0, 0.62, PALE, { mat: H.panel });
    for (let k = 0; k < 9; k += 1) d.box(1.15 + (k % 5) * 0.36 + (k > 4 ? 0.14 : 0), (k > 4 ? 0.345 : 0.645), -3.56, 0.26, 0.19, 0.42, k % 4 === 1 ? 0xd9b24a : k % 3 ? SNOW : MID, { mat: H.panel });
  },
  line(d, i) {
    screen(d, i, 2.0, 2.2, 2.5, 1.56);
    // The conveyor runs through the cabin from wall to wall.
    const { y, z } = BELT, X = DOOR + 0.3;
    for (const s of [-1, 1]) { d.box(0, y - 0.06, z + s * 0.36, X * 2, 0.1, 0.05, MID, { mat: H.metal }); d.box(0, y - 0.1, z + s * 0.392, X * 2, 0.03, 0.012, SNOW, { mat: H.amber, edge: false }); }
    d.box(0, y - 0.1, z, X * 2, 0.014, 0.6, JET, { mat: H.dark, edge: false });
    for (const x of [0.6, 1.9, 3.1, -2.9]) { for (const s of [-1, 1]) d.box(x, (y - 0.1) / 2, z + s * 0.34, 0.06, y - 0.1, 0.06, SLATE, { mat: H.dark }); d.box(x, 0.3, z, 0.05, 0.05, 0.68, SLATE, { mat: H.dark, edge: false }); }
    stage(d, -0.95, z + 0.08, 3.1, 2.1, 0.05);
  },
  bench(d, i) {
    screen(d, i, 2.0, 2.06, 2.5, 1.56);
    desk(d, -0.66, -2.65, 3.9, 1.16, 0.86);
    // Liuxi's poster from the posters page, on a rod with two clips
    const { x, y, w, h } = POSTER;
    d.box(x, y + h / 2 + 0.035, BACK + 0.05, w + 0.18, 0.04, 0.04, COAL, { mat: H.dark, edge: false });
    for (const s of [-1, 1]) d.box(x + s * (w / 2 + 0.09), y + h / 2 + 0.035, BACK + 0.04, 0.03, 0.08, 0.08, SLATE, { mat: H.dark, edge: false });
    for (const s of [-1, 1]) d.box(x + s * w * 0.33, y + h / 2 - 0.01, BACK + 0.052, 0.05, 0.1, 0.018, SNOW, { mat: H.metal, edge: false });
    tile(d, PRINT, x, y, BACK + 0.04, w, h, H.board);
    // A stool, and a case under the desk
    d.turn([[0.2, 0], [0.22, 0.03], [0.05, 0.07], [0.04, 0.5], [0.2, 0.53], [0.21, 0.58], [0, 0.6]], [COAL, COAL, COAL, COAL, SLATE, SLATE], { n: 28, x: -0.1, z: -1.75, mat: H.dark });
    d.block(-1.9, 0.36, -2.75, 0.42, 0.56, 0.86, 0.04, COAL, { mat: H.dark, edge: true }).box(-1.9, 0.5, -2.31, 0.26, 0.02, 0.01, SNOW, { mat: H.cool, edge: false });
  },
  class(d, i) {
    screen(d, i, 0.5, 2.06, 3.7, 1.92, H.notes);
    // Three rows of desks with a stool at every place
    for (let k = 0; k < 2; k += 1) {
      const z = -2.55 + k * 1.25;
      desk(d, 0, z, 4.9, 0.52, 0.72);
      for (let j = 0; j < 6; j += 1) {
        const x = -2.05 + j * 0.82;
        d.turn([[0.17, 0], [0.19, 0.03], [0.045, 0.06], [0.035, 0.4], [0.17, 0.43], [0.18, 0.47], [0, 0.48]], [COAL, COAL, COAL, SLATE, SLATE, k ? SNOW : PALE], { n: 22, x, z: z + 0.5, mat: H.dark, edge: false });
        if ((j + k) % 3 !== 1) d.at(x + 0.04, 0.724, z + 0.02, { ry: 0.2 * (((j * 5 + k * 3) % 5) / 2 - 1) }, () => { d.box(0, 0.004, 0, 0.21, 0.006, 0.29, SNOW, { mat: H.panel, edge: false }); for (let q = 0; q < 4; q += 1) d.box(-0.02, 0.008, -0.09 + q * 0.05, 0.13, 0.001, 0.008, SLATE, { mat: H.dark, edge: false }); });
        else d.at(x, 0.72, z, { ry: 0.14 }, () => { d.box(0, 0.012, 0.05, 0.3, 0.018, 0.21, MID, { mat: H.metal, edge: false }); d.at(0, 0.02, -0.055, { rx: -0.3 }, () => { d.box(0, 0.1, 0, 0.3, 0.2, 0.01, MID, { mat: H.metal, edge: false }); d.box(0, 0.1, 0.006, 0.27, 0.17, 0.002, SNOW, { mat: H.cool, edge: false }); }); });
      }
    }
  },
  lab(d, i) {
    screen(d, i, 2.05, 2.04, 2.3, 1.44);
    const { at, w, d: deep, h } = TANK, [x, y, z] = at;
    d.block(x, y / 2, z, w + 0.2, y, deep + 0.2, 0.06, COAL, { mat: H.dark, edge: true });
    d.box(x, y * 0.55, z + deep / 2 + 0.103, w - 0.3, 0.05, 0.012, SNOW, { mat: H.amber, edge: false });
    for (let k = 0; k < 7; k += 1) d.box(x - 1.2 + k * 0.09, y * 0.3, z + deep / 2 + 0.103, 0.04, 0.12, 0.012, SLATE, { mat: H.dark, edge: false });
    // Corner posts, and a lid with lamps in it
    for (const a of [-1, 1]) for (const b of [-1, 1]) d.box(x + a * (w / 2), y + h / 2, z + b * (deep / 2), 0.07, h, 0.07, SLATE, { mat: H.dark });
    d.at(x, y + h, z, { rx: -Math.PI / 2 }, () => d.cut(rounded(w + 0.16, deep + 0.16, 0.1, 4), [rounded(w - 0.5, deep - 0.5, 0.12, 4)], -0.02, 0.1, SNOW, { mat: H.panel, bevel: 0.025 }));
    for (const b of [-1, 1]) d.box(x, y + h - 0.035, z + b * (deep / 2 - 0.16), w - 0.6, 0.02, 0.07, SNOW, { mat: H.strip, edge: false });
    // Sand
    const rows: Vec3[][] = [];
    for (let a = 0; a <= 10; a += 1) rows.push(Array.from({ length: 17 }, (_, k): Vec3 => { const u = k / 16, v = a / 10; return [x + (u - 0.5) * w, y + 0.05 + 0.05 * Math.sin(u * 9 + v * 4) * Math.sin(v * 7 + 1), z + (0.5 - v) * deep]; }));
    d.net(rows, 0xc9b98f, { mat: 1 });
    // A tall case for the computers next to it
    d.block(2.35, 0.58, -3.62, 1.1, 1.0, 0.7, 0.05, SNOW, { mat: H.panel, edge: true });
    for (let k = 0; k < 5; k += 1) { d.box(2.35, 0.28 + k * 0.15, -3.262, 0.94, 0.1, 0.012, JET, { mat: H.dark, edge: false }); for (let q = 0; q < 4; q += 1) d.box(2.0 + q * 0.07, 0.28 + k * 0.15, -3.252, 0.025, 0.025, 0.008, SNOW, { mat: (q + k) % 4 ? H.cool : H.amber, edge: false }); }
  },
};

export function cabins(): Sheet {
  const d = new Pen();
  CABINS.forEach((name, i) => {
    const a = bearing(i);
    d.at(Math.sin(a) * WALL, 0, Math.cos(a) * WALL, { ry: a + Math.PI }, () => {
      // Over the door: number, name, years
      tile(d, FIRST.number + i, -2.9, 4.62, -0.014, 0.72, 0.48, H.sign);
      tile(d, FIRST.name + i, -1.6, 4.62, -0.014, 1.74, 0.31, H.sign);
      tile(d, FIRST.year + i, 1.42, 4.62, -0.014, 1.1, 0.4, H.sign);
      sides(d);
      ROOMS[name](d, i);
    });
  });
  return d.finish();
}
