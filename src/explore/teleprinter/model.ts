// A teleprinter: keyboard in front, a roller with the sheet behind it, a head that runs
// along the line, and to the right the punch with its roll of yellow tape. A made-up
// machine of the usual kind. The paper and the tape are not here: scene.ts bends them.
import type { Sheet } from '../../scene/draft';
import { TAU, random } from '../../scene/math';
import { INK, M, Pen, corners } from '../kit/pen';
import type { Point } from '../kit/pen';
import { CR, FIGURES, LETTERS, LF, SIGNS, SPACE } from './code';

/** The roller, and the line where the type meets the paper. */
export const ROLL = { y: 3.72, z: -0.36, r: 0.62 };
/** Half the width of the sheet, of what is printed on it, and the height of a line. */
export const PAGE = { half: 4, text: 3.44, line: 0.36 };
/** The punch: its middle, and the height of the tape in it. */
export const PUNCH = { x: 6.75, y: 2.74, z: 1.6 };
/** The roll the tape comes from. */
export const REEL = { y: 4.02, z: -1.1, r: 1.3 };
/** Width of the tape, and from row to row. Larger than life, so that it can be read. */
export const TAPE = { wide: 1.72, row: 0.2 };
/** Lamps on the front: one for every hole. */
export const LAMPS = { x: 2.46, y: 2.17, z: 1.86, gap: 0.36 };

/** The slope of the keyboard: a point so far up from its front edge, and lifted off it. */
const FRONT = { z: 5.1, y: 0.82 }, BACK = { z: 1.95, y: 1.8 };
export const SLOPE = Math.atan2(BACK.y - FRONT.y, FRONT.z - BACK.z);
const deck = (up: number, off = 0): [number, number] => [FRONT.y + Math.sin(SLOPE) * up + Math.cos(SLOPE) * off, FRONT.z - Math.cos(SLOPE) * up + Math.sin(SLOPE) * off];

/** Keys by the pattern they send, with their place on the slope. */
export interface Key { code: number; x: number; y: number; z: number; wide: number }
const ROWS: [string, number][] = [['QWERTYUIOP', -0.1], ['ASDFGHJKL<', 0.16], ['↓ZXCVBNM↑≡', -0.26]];
const codeOf = (c: string) => ({ '<': CR, '≡': LF, '↑': FIGURES, '↓': LETTERS })[c] ?? SIGNS.indexOf(c);
export const KEYS: Key[] = ROWS.flatMap(([row, shift], r) => [...row].map((c, i) => { const [y, z] = deck(2.8 - r * 0.74, 0.3); return { code: codeOf(c), x: (i - 4.5) * 0.84 + shift, y, z, wide: 0.68 }; }));
{
  const [y, z] = deck(0.55, 0.28);
  KEYS.push({ code: SPACE, x: 0, y, z, wide: 4.7 });
}

const draft = (fn: (d: Pen) => void): Sheet => {
  const d = new Pen();
  fn(d);
  return d.finish();
};
/** Outline in depth and height, drawn out from one side to the other. */
const across = (d: Pen, shape: Point[], x0: number, x1: number, color: number, look: Parameters<Pen['cut']>[5] = {}) => d.at(0, 0, 0, { ry: -Math.PI / 2 }, () => d.cut(shape, [], -x1, -x0, color, look));
const DARK = 0x262c33, WELL = 0x30383f;

/** Dots the punch has cut out lie about. */
function dots(d: Pen) {
  const any = random(7);
  for (let i = 0; i < 46; i += 1) {
    const a = any() * TAU, r = 0.35 + 1.5 * any() ** 1.5, x = 8.2 + Math.cos(a) * r * 0.55, z = 3.9 + Math.sin(a) * r;
    if (x < 8.06 && z < 2.6) continue;
    d.at(x, 0.004 + any() * 0.02, z, { ry: any() * 6, rx: (any() - 0.5) * 0.3 }, () => d.turn([[0.074, 0], [0, 0.004]], 0xffd800, { n: 10, mat: M.signal, edge: false }));
  }
}
function shell(d: Pen) {
  const side = corners([[5.36, 0.16], [5.36, 0.94], [2.12, 1.98], [1.5, 3.36], [0.92, 4.32], [-1.5, 4.5], [-4, 3.86], [-4.4, 3.3], [-4.4, 0.16]], 0.34, 6);
  const body = corners([[5.16, 0.2], [5.16, FRONT.y], [BACK.z, BACK.y], [1.84, 2.56], [1.5, 2.56], [1.46, 2.32], [-1.02, 2.32], [-1.18, 4.06], [-1.6, 4.26], [-3.9, 3.66], [-4.22, 3.2], [-4.22, 0.2]], 0.1, 3);
  for (const s of [-1, 1]) across(d, side, s > 0 ? 4.66 : -5.2, s > 0 ? 5.2 : -4.66, INK.white, { bevel: 0.1 });
  across(d, body, -4.66, 4.66, INK.snow, { bevel: 0 });
  for (const s of [-1, 1]) for (const z of [-3.2, 4.1]) d.at(s * 4.4, 0, z, null, () => d.turn([[0.34, 0], [0.4, 0.04], [0.4, 0.18]], DARK, { n: 24, mat: M.rubber }));
  // The well of the keys, and the dark room behind the front
  d.at(0, ...deck(1.66, 0.02), { rx: SLOPE }, () => d.block(0, 0, 0, 9.1, 0.12, 3.06, 0.05, WELL, { mat: M.rubber, edge: true }));
  d.box(0, 2.35, 0.2, 9.28, 0.06, 2.4, DARK, { edge: false });
  d.box(0, 3.1, -1.08, 9.28, 1.6, 0.05, DARK, { edge: false });
  // Rails for the head
  for (const [y, z] of [[3.02, 1.18], [2.78, 0.78]]) d.rod([-4.66, y, z], [4.66, y, z], 0.07, INK.silver, { n: 12, mat: M.metal });
  // A scale along the front edge of the window, one mark for every sign in a line
  for (let i = 0; i <= 36; i += 1) {
    const x = ((i / 36) * 2 - 1) * PAGE.text, long = i % 6 === 0;
    d.line([x, 2.565, 1.8], [x, 2.565, long ? 1.56 : 1.67], INK.ink, long ? 1 : 0.55);
  }
  // On the front: a name plate, slots, five lamps in a dark strip
  const { x, y, z, gap } = LAMPS, tilt = Math.atan2(1.84 - BACK.z, 2.56 - BACK.y);
  d.at(0, y, z + 0.01, { rx: tilt }, () => {
    d.block(x + gap * 2.5, 0, 0, gap * 6 + 0.22, 0.36, 0.06, 0.03, DARK, { mat: M.rubber, edge: true });
    d.block(-3.3, 0, 0, 2.02, 0.36, 0.05, 0.02, INK.yellow, { mat: M.signal, edge: true });
    d.tile([[-4.25, -0.16, 0.028], [-2.35, -0.16, 0.028], [-2.35, 0.16, 0.028], [-4.25, 0.16, 0.028]], 40, M.board);
    for (let i = 0; i < 9; i += 1) d.box(-1.5 + i * 0.4, 0, 0.005, 0.26, 0.2, 0.03, DARK, { edge: false });
  });
  // The lid behind the roller, with a seam and a grip
  d.line([-4.6, 4.03, -2.5], [4.6, 4.03, -2.5], INK.ink, 0.7);
  for (let i = 0; i < 14; i += 1) d.line([-2.6 + i * 0.4, 3.97, -2.72], [-2.6 + i * 0.4, 3.74, -3.6], INK.ink, 0.5);
  // A bell, for the end of a message
  d.at(3.95, 2.36, -0.1, null, () => d.turn([[0, 0.44], [0.12, 0.43], [0.3, 0.34], [0.4, 0.16], [0.42, 0]], INK.yellow, { n: 28, mat: M.brass }));
}
/** The box of the punch, the stand of the roll, and the block the tape runs through. */
function punch(d: Pen) {
  const { x, y } = PUNCH, w = 2.34;
  across(d, corners([[2.36, 0.14], [2.36, 2.1], [2.02, 2.44], [-2.5, 2.44], [-2.9, 2.04], [-2.9, 0.14]], 0.24, 5), x - w / 2, x + w / 2, INK.white, { bevel: 0.09 });
  for (const [a, z] of [[-0.8, -2.2], [0.8, -2.2], [-0.8, 1.7], [0.8, 1.7]]) d.at(x + a, 0, z, null, () => d.turn([[0.24, 0], [0.28, 0.03], [0.28, 0.16]], DARK, { n: 20, mat: M.rubber }));
  // A foot that joins it to the machine
  d.block(5.4, 1.1, -0.6, 0.6, 1.2, 1.6, 0.06, DARK, { mat: M.rubber, edge: true });
  // Anvil below the tape, cheeks beside it, a bridge above
  d.block(x, y - 0.17, 1.6, 1.98, 0.26, 0.9, 0.05, INK.graphite, { edge: true });
  for (const s of [-1, 1]) d.block(x + s * 0.99, y + 0.24, 1.6, 0.2, 1.02, 0.78, 0.05, INK.graphite, { edge: true });
  d.block(x, y + 0.86, 1.6, 2.18, 0.3, 0.78, 0.07, INK.white, { edge: true });
  d.block(x, y + 1.03, 1.6, 0.9, 0.06, 0.4, 0.02, INK.yellow, { mat: M.signal, edge: true });
  // Arms that carry the roll
  for (const s of [-1, 1]) d.at(x + s * 1.06, 0, 0, { ry: -Math.PI / 2 }, () => d.cut(corners([[-1.7, 2.4], [-0.5, 2.4], [-0.82, REEL.y + 0.2], [-1.38, REEL.y + 0.2]], 0.16, 4), [], -0.05, 0.05, INK.steel, { bevel: 0.02, mat: M.metal }));
  d.rod([x - 1.2, REEL.y, REEL.z], [x + 1.2, REEL.y, REEL.z], 0.12, INK.silver, { n: 16, mat: M.metal });
  // Slots on the side and the front
  for (let i = 0; i < 6; i += 1) d.box(x + w / 2 + 0.004, 1.5 - i * 0.18, -1.5, 0.02, 0.08, 1.3, DARK, { edge: false });
  d.block(x, 1.02, 2.37, 1.5, 0.9, 0.05, 0.03, WELL, { mat: M.rubber, edge: true });
}
/** The five needles and their bar: they go down together for every sign. */
function needles(d: Pen) {
  d.block(0, 0.32, 0, 1.6, 0.16, 0.5, 0.04, INK.silver, { mat: M.metal, edge: true });
  for (let i = 0; i < 6; i += 1) d.rod([-0.5 + i * TAPE.row, 0.26, 0], [-0.5 + i * TAPE.row, 0, 0], 0.05, INK.steel, { n: 8, mat: M.metal, edge: false });
}
/** Turns round x. */
function reel(d: Pen) {
  const { r } = REEL, w = TAPE.wide;
  d.at(0, 0, 0, { rz: -Math.PI / 2 }, () => {
    d.turn([[0.42, -w / 2], [r, -w / 2], [r, w / 2], [0.42, w / 2]], INK.yellow, { n: 56, mat: M.signal });
    for (const s of [-1, 1]) {
      for (let k = 0; k < 5; k += 1) for (let i = 0; i < 56; i += 1) { const a = (i / 56) * TAU, b = ((i + 1) / 56) * TAU, q = 0.56 + k * 0.145, y = s * (w / 2 + 0.003); d.line([Math.sin(a) * q, y, Math.cos(a) * q], [Math.sin(b) * q, y, Math.cos(b) * q], INK.ink, 0.35); }
      d.turn(s > 0 ? [[0.42, w / 2 - 0.02], [0.42, w / 2 + 0.05], [0.16, w / 2 + 0.05]] : [[0.16, -w / 2 - 0.05], [0.42, -w / 2 - 0.05], [0.42, -w / 2 + 0.02]], DARK, { n: 30, mat: M.rubber });
      d.line([0.2, s * (w / 2 + 0.054), 0], [0.4, s * (w / 2 + 0.054), 0], INK.white, 1).line([-0.2, s * (w / 2 + 0.054), 0], [-0.4, s * (w / 2 + 0.054), 0], INK.white, 1);
    }
  });
}
/** Turns round x as well: the roller with a knob at either end. */
function roller(d: Pen) {
  const { r } = ROLL;
  d.at(0, 0, 0, { rz: -Math.PI / 2 }, () => {
    d.turn([[0, -4.5], [r - 0.02, -4.5], [r - 0.02, 4.5], [0, 4.5]], DARK, { n: 44, mat: M.rubber });
    for (const s of [-1, 1]) {
      d.rod([0, s * 4.4, 0], [0, s * 5.4, 0], 0.16, INK.silver, { n: 14, mat: M.metal });
      const p: Point[] = [[0, 5.82], [0.5, 5.82], [0.58, 5.74], [0.58, 5.34], [0.5, 5.28], [0, 5.28]];
      d.turn(s > 0 ? [...p].reverse() : p.map(([q, y]): Point => [q, -y]), INK.graphite, { n: 40 });
      for (let i = 0; i < 24; i += 1) { const a = (i / 24) * TAU; d.line([Math.sin(a) * 0.585, s * 5.36, Math.cos(a) * 0.585], [Math.sin(a) * 0.585, s * 5.72, Math.cos(a) * 0.585], INK.white, 0.55); }
      d.box(0, s * 5.83, 0.3, 0.09, 0.02, 0.34, INK.yellow, { mat: M.signal, edge: false });
    }
  });
}
/** The head, its middle on the column that is being printed. */
function head(d: Pen) {
  d.block(0, 2.9, 1.0, 1.16, 0.5, 0.82, 0.08, INK.graphite, { edge: true });
  d.block(0, 3.17, 1.1, 0.72, 0.1, 0.36, 0.03, INK.yellow, { mat: M.signal, edge: true });
  d.turn([[0.12, 3.12], [0.12, 3.5]], INK.silver, { z: 0.72, n: 14, mat: M.metal, edge: false });
  // Guides that hold the ribbon in front of the paper
  for (const s of [-1, 1]) d.at(s * 0.56, 0, 0.5, null, () => d.rod([0, 3.0, 0.1], [0, 3.9, -0.12], 0.035, INK.silver, { n: 8, mat: M.metal }));
}
/** The wheel with the signs round it. */
function wheel(d: Pen) {
  d.turn([[0, -0.22], [0.3, -0.22], [0.34, -0.18], [0.34, 0.18], [0.3, 0.22], [0.1, 0.22], [0.1, 0.3], [0, 0.3]], INK.silver, { n: 32, mat: M.metal });
  for (let i = 0; i < 32; i += 1) for (const y of [-0.09, 0.09]) { const a = (i / 32) * TAU; d.line([Math.sin(a) * 0.346, y - 0.05, Math.cos(a) * 0.346], [Math.sin(a) * 0.346, y + 0.05, Math.cos(a) * 0.346], INK.ink, 1); }
}
function spool(d: Pen) {
  d.turn([[0, 0], [0.42, 0], [0.42, 0.04], [0.34, 0.05], [0.34, 0.24], [0.42, 0.25], [0.42, 0.29], [0.1, 0.29], [0.1, 0.35], [0, 0.35]], [INK.silver, INK.silver, INK.silver, 0x3a2f4d, INK.silver, INK.silver, INK.silver, DARK, DARK], { n: 30, mats: [M.metal, M.metal, M.metal, 0, M.metal, M.metal, M.metal, 0, 0] });
  for (let i = 0; i < 3; i += 1) { const a = (i / 3) * TAU; d.line([Math.sin(a) * 0.14, 0.294, Math.cos(a) * 0.14], [Math.sin(a) * 0.39, 0.294, Math.cos(a) * 0.39], INK.ink, 1); }
}
const cap = (key: Key) => (d: Pen) => {
  const { code, wide } = key, tone = code === CR || code === LF ? INK.yellow : code === FIGURES || code === LETTERS ? INK.steel : INK.snow, mat = tone === INK.yellow ? M.signal : M.clay;
  d.block(0, 0, 0, wide, 0.36, 0.62, 0.1, tone, { mat, k: 3, edge: true });
  d.box(0, -0.24, 0, wide * 0.5, 0.2, 0.3, DARK, { edge: false });
  if (code !== SPACE) d.tile([[-0.25, 0.183, 0.235], [0.25, 0.183, 0.235], [0.25, 0.183, -0.235], [-0.25, 0.183, -0.235]], code, M.board);
};
/** A box one unit long, from x = 0, for the ribbon between a spool and the head. */
const band = (d: Pen) => d.box(0.5, 0, 0, 1, 0.2, 0.012, 0x3a2f4d, { edge: false });
const lamp = (d: Pen) => d.at(0, 0, 0, { rx: Math.PI / 2 }, () => d.turn([[0.11, 0], [0.11, 0.03], [0.06, 0.07], [0, 0.075]], 0xffffff, { n: 18, mat: M.lamp, edge: false }));

export const build = () => ({
  dots: draft(dots), shell: draft(shell), punch: draft(punch), needles: draft(needles), reel: draft(reel), roller: draft(roller), head: draft(head), wheel: draft(wheel), spool: draft(spool), band: draft(band), lamp: draft(lamp),
  caps: KEYS.map((k) => draft(cap(k))),
});
export type Model = ReturnType<typeof build>;
