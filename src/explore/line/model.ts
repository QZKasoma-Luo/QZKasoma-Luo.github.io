// The line in white clay: a loader, a printer, two placing machines, an oven, a camera
// and a rack at the end. Machines of the usual kind with made-up shapes.
// Every machine is drafted round its own middle, with the belt along x at y = BELT.
import type { Sheet } from '../../scene/draft';
import { TAU, mix, random } from '../../scene/math';
import type { Vec3 } from '../../scene/math';
import { INK, M, Pen, rounded } from '../kit/pen';
import type { Point } from '../kit/pen';
import { AT, OVEN } from './plan';

export const BELT = 1.02;
/** The floor plate. */
export const PLATE = { w: 27.4, d: 10.6, z: 0.7 };
/** The sign over the line: middle, size of the lit face, dots. */
export const SIGN = { x: 0, y: 2.95, z: -2.75, w: 7.2, h: 1.6, across: 144, up: 32 };
/** The store at the near corner, and the lane the carriers drive on. */
export const STORE: Point = [-11.2, 4.5];
export const LANE = 3.95;
/** The way of the carrier with the stencils, next to the printer. */
export const NEAR = 2.75;
export const KINDS = [0x2f9468, 0x2f78c8];
const WHITE = INK.white, PALE = 0xe2e6e5, DARK = INK.graphite, SILVER = INK.silver;

const seam = (d: Pen, a: Vec3, b: Vec3, k = 0.45) => d.line(a, b, INK.ink, k);
/** Doors on the front of a cabinet. */
function doors(d: Pen, w: number, z: number, n: number, y0 = 0.1, y1 = 0.76) {
  for (let i = 0; i < n; i += 1) {
    const x0 = -w / 2 + 0.08 + ((w - 0.16) * i) / n + 0.03, x1 = -w / 2 + 0.08 + ((w - 0.16) * (i + 1)) / n - 0.03;
    d.path([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], INK.ink, 0.5, true);
    d.box(x1 - 0.1, (y0 + y1) / 2, z + 0.012, 0.03, 0.2, 0.024, DARK, { mat: M.metal, edge: false });
  }
}
/** Pole with room for three lamps on top. */
function pole(d: Pen, x: number, y: number, z: number) {
  d.rod([x, y, z], [x, y + 0.34, z], 0.02, SILVER, { n: 8, mat: M.metal });
  d.turn([[0.075, y + 0.34], [0.075, y + 0.37], [0, y + 0.37]], DARK, { n: 14, x, z, mat: M.metal });
}
/** Screen on an arm. */
function screen(d: Pen, x: number, y: number, z: number, turn = 0.3) {
  d.rod([x, y - 0.3, z - 0.1], [x, y, z], 0.018, SILVER, { n: 6, mat: M.metal });
  d.at(x, y + 0.12, z, { ry: turn, rx: -0.12 }, () => {
    d.block(0, 0, 0, 0.5, 0.36, 0.04, 0.012, DARK, { mat: M.metal });
    d.quad([-0.22, -0.15, 0.022], [0.22, -0.15, 0.022], [0.22, 0.15, 0.022], [-0.22, 0.15, 0.022], 0x9fd2ee, M.screen);
  });
}
const feet = (d: Pen, w: number, z: number) => {
  for (const x of [-1, 1]) for (const s of [-1, 1]) d.turn([[0.07, -0.02], [0.07, 0.03], [0.03, 0.05], [0.03, 0.1]], DARK, { n: 10, x: x * (w / 2 - 0.16), z: s * (z - 0.16), mat: M.metal, edge: false });
};

function floor(d: Pen) {
  const { w, d: deep, z } = PLATE, rim = rounded(w, deep, 0.7, 8, 0, z);
  d.raise(rim, [], -0.26, 0, PALE, { mat: M.ground, roof: 0xe9ebea, roofMat: M.road, ink: 0.4 });
  const y = 0.004, line = (p: Point[], wide: number, color: number, mat: number = M.signal, closed = false) => d.ribbon(p, wide, y, color, { mat, closed });
  // Yellow line round the machines, with a gate where the carriers come in
  line([[-12.1, 2.05], [-12.1, -1.75], [12.1, -1.75], [12.1, 2.05]], 0.07, INK.yellow);
  for (const [a, b] of [[-12.1, -9.6], [-0.9, 12.1]]) line([[a, 2.05], [b, 2.05]], 0.07, INK.yellow);
  for (const x of [AT.placerA, AT.placerB]) line([[x - 1.2, 3.35], [x - 1.2, 2.2], [x + 1.2, 2.2], [x + 1.2, 3.35]], 0.045, 0x9aa5ab, M.clay);
  // Dashes the trolleys and the carrier follow
  for (const [a, b, z] of [[-10.4, -0.6, LANE], [-12.4, -7.6, NEAR]]) for (let x = a; x < b; x += 0.5) line([[x, z], [x + 0.26, z]], 0.05, 0x7d8990, M.clay);
  // Striped corner of the store
  for (let i = 0; i < 9; i += 1) { const x = -12.8 + i * 0.36; d.quad([x, y, 5.62], [x + 0.18, y, 5.62], [x + 0.38, y, 5.4], [x + 0.2, y, 5.4], i % 2 ? INK.yellow : DARK, i % 2 ? M.signal : M.clay); }
}

/** Two rails; the rear one moves when the width changes, so each is a part of its own. */
function rail(d: Pen) {
  d.box(0, BELT - 0.06, 0, 22.2, 0.1, 0.05, SILVER, { mat: M.metal });
  d.box(0, BELT - 0.075, 0.032, 22.2, 0.03, 0.014, DARK, { edge: false, mat: M.metal });
}
function legs(d: Pen) {
  for (const x of [-9.65, -6.95, -3.85, -0.75, 6.95, 9.3]) {
    for (const z of [-0.36, 0.36]) { d.rod([x, 0, z], [x, BELT - 0.1, z], 0.028, SILVER, { n: 8, mat: M.metal }); d.turn([[0.07, 0], [0.07, 0.03], [0, 0.03]], DARK, { n: 10, x, z, mat: M.metal, edge: false }); }
    d.rod([x, 0.35, -0.36], [x, 0.35, 0.36], 0.016, SILVER, { n: 6, mat: M.metal });
  }
  // The belt under the boards
  d.box(0, BELT - 0.1, 0, 22.2, 0.012, 0.56, 0x3a434b, { edge: false, mat: M.rubber });
}

function tower(d: Pen) {
  d.block(0, 0.16, 0, 1.36, 0.32, 1.3, 0.04, WHITE, { edge: true });
  for (const z of [-0.54, 0.54]) { d.box(-0.5, 1.4, z, 0.1, 2.2, 0.1, WHITE); d.box(0.5, 1.4, z, 0.1, 2.2, 0.1, WHITE); }
  d.block(0, 2.5, 0, 1.2, 0.1, 1.24, 0.03, WHITE, { edge: true });
  for (const z of [-0.5, 0.5]) d.rod([-0.36, 0.3, z * 0.98], [-0.36, 2.46, z * 0.98], 0.025, SILVER, { n: 8, mat: M.metal });
  pole(d, -0.4, 2.55, -0.4);
}
/** Open rack with slots; a step is 0.13 high. */
function magazine(kind: number) {
  return (d: Pen) => {
    for (const z of [-0.4, 0.4]) d.box(0, 0.7, z, 0.82, 1.4, 0.035, INK.grey, { mat: M.metal });
    for (const y of [0, 1.4]) d.box(0, y, 0, 0.84, 0.04, 0.84, DARK, { mat: M.metal });
    for (let i = 0; i < 10; i += 1) { d.box(0, 0.12 + i * 0.13, 0, 0.8, 0.018, 0.72, KINDS[kind], { edge: false, mat: M.paint }); seam(d, [-0.4, 0.13 + i * 0.13, 0.385], [0.4, 0.13 + i * 0.13, 0.385], 0.25); }
  };
}

function printer(d: Pen) {
  d.block(0, 0.47, 0, 2.1, 0.74, 1.9, 0.05, WHITE, { edge: true });
  doors(d, 2.1, 0.952, 2, 0.18, 0.7);
  feet(d, 2.1, 0.95);
  for (const s of [-1, 1]) {
    // Side walls with a slot for the belt
    d.at(s * 0.98, 0, 0, { ry: Math.PI / 2 }, () => d.cut([[-0.95, 0.84], [0.95, 0.84], [0.95, 2.02], [0.78, 2.2], [-0.95, 2.2]], [[[-0.52, 0.92], [-0.52, 1.24], [0.52, 1.24], [0.52, 0.92]]], -0.07, 0.07, WHITE, { bevel: 0.02 }));
  }
  d.block(0, 1.52, -0.9, 1.84, 1.36, 0.08, 0.02, PALE);
  d.block(0, 2.2, -0.36, 2.1, 0.12, 1.16, 0.04, WHITE, { edge: true });
  // Window in the hood, swung open
  d.at(0, 2.24, 0.26, { rx: -0.95 }, () => { d.cut(rounded(2.0, 0.9, 0.07, 4, 0, -0.45), [rounded(1.76, 0.66, 0.05, 4, 0, -0.45)], -0.025, 0.025, WHITE, { bevel: 0.008 }); });
  for (const s of [-1, 1]) d.rod([s * 0.62, 1.78, -0.8], [s * 0.62, 1.78, 0.74], 0.03, SILVER, { n: 10, mat: M.metal });
  d.box(0, 0.6, 0.957, 2.06, 0.05, 0.012, INK.yellow, { mat: M.signal, edge: false });
  pole(d, -0.82, 2.26, -0.6);
  screen(d, 0.78, 1.5, 1.06, -0.1);
}
/** Frame with a thin sheet of metal, full of small openings. */
function stencil(kind: number) {
  return (d: Pen) => {
    d.at(0, 0, 0, { rx: -Math.PI / 2 }, () => d.cut(rounded(1.3, 1.24, 0.06, 4), [rounded(1.08, 1.02, 0.04, 4)], -0.03, 0.03, SILVER, { bevel: 0.01, mat: M.metal }));
    d.box(0, 0, 0, 1.1, 0.01, 1.04, 0xc3ccd1, { mat: M.metal, edge: false });
    const r = random(5 + kind * 9);
    for (let i = 0; i < 34; i += 1) d.box(mix(-0.38, 0.38, r()), 0.008, mix(-0.28, 0.28, r()), 0.03 + 0.07 * r(), 0.004, 0.03, DARK, { edge: false });
    d.box(0, 0.034, 0.56, 0.3, 0.012, 0.07, KINDS[kind], { edge: false, mat: M.paint });
  };
}
function blade(d: Pen) {
  d.block(0, 0.3, 0, 1.36, 0.12, 0.16, 0.03, WHITE, { edge: true });
  d.at(0, 0.12, 0.02, { rx: 0.42 }, () => d.box(0, 0, 0, 0.94, 0.26, 0.02, SILVER, { mat: M.metal }));
  d.box(0, 0.42, 0, 0.22, 0.14, 0.14, INK.yellow, { mat: M.signal });
}

function placer(d: Pen) {
  d.block(0, 0.47, -0.06, 2.6, 0.74, 1.44, 0.05, WHITE, { edge: true });
  feet(d, 2.6, 0.7);
  for (const s of [-1, 1]) {
    d.at(s * 1.2, 0, 0, { ry: Math.PI / 2 }, () => d.cut([[-0.78, 0.84], [0.78, 0.84], [0.78, 2.1], [0.66, 2.24], [-0.66, 2.24], [-0.78, 2.1]], [[[-0.56, 0.9], [-0.56, 1.72], [-0.46, 1.84], [0.46, 1.84], [0.56, 1.72], [0.56, 0.9]]], -0.1, 0.1, WHITE, { bevel: 0.025 }));
    // Rails the bridge runs on
    d.box(0, 2.0, s * 0.62, 2.3, 0.14, 0.14, WHITE).box(0, 2.085, s * 0.62, 2.3, 0.03, 0.05, SILVER, { mat: M.metal, edge: false });
  }
  for (const s of [-1, 1]) d.box(s * 1.306, 1.62, 0, 0.012, 0.06, 1.3, INK.yellow, { mat: M.signal, edge: false });
  pole(d, -1.1, 2.24, -0.6);
  screen(d, 1.36, 1.42, 0.94, 0.15);
}
function bridge(d: Pen) {
  d.block(0, 2.2, 0, 0.26, 0.18, 1.44, 0.03, WHITE, { edge: true });
  d.box(0.14, 2.2, 0, 0.03, 0.06, 1.3, SILVER, { mat: M.metal, edge: false });
}
/** Hangs from the bridge; the nozzles end at y = 0. */
function head(d: Pen) {
  d.block(0.26, 0.72, 0, 0.26, 0.62, 0.36, 0.04, DARK, { mat: M.metal, edge: true });
  d.box(0.395, 0.8, 0, 0.012, 0.2, 0.22, INK.yellow, { mat: M.signal, edge: false });
  for (const z of [-0.12, -0.04, 0.04, 0.12]) d.turn([[0, 0], [0.012, 0], [0.018, 0.12], [0.03, 0.16], [0.03, 0.42]], SILVER, { n: 8, x: 0.26, z, mat: M.metal, edge: false });
}
/** Trolley with reels of parts. Its strips point to -z, into the machine. */
function cart(kind: number) {
  return (d: Pen) => {
    d.block(0, 0.2, 0.12, 1.9, 0.08, 0.72, 0.02, DARK, { mat: M.metal });
    for (const x of [-0.82, 0.82]) {
      d.box(x, 0.58, 0.36, 0.05, 0.76, 0.07, SILVER, { mat: M.metal }).box(x, 0.58, -0.14, 0.05, 0.76, 0.07, SILVER, { mat: M.metal });
      for (const z of [-0.16, 0.38]) d.at(x * 0.96, 0.08, z, { rz: Math.PI / 2 }, () => d.turn([[0, -0.03], [0.08, -0.03], [0.08, 0.03], [0, 0.03]], DARK, { n: 14, mat: M.rubber, edge: false }));
      d.pipe([[x, 0.94, 0.4], [x, 1.06, 0.56], [x, 1.06, 0.6]], 0.02, SILVER, { n: 8, mat: M.metal });
    }
    d.rod([-0.82, 1.06, 0.6], [0.82, 1.06, 0.6], 0.028, INK.yellow, { n: 10, mat: M.signal });
    d.block(0, 0.42, 0.485, 1.6, 0.26, 0.02, 0.008, KINDS[kind], { mat: M.paint });
    for (let i = 0; i < 9; i += 1) {
      const x = -0.68 + i * 0.17, big = i % 3 !== 1, r = big ? 0.25 : 0.19;
      d.at(x, 0.84, 0.16, { rz: Math.PI / 2 }, () => {
        d.turn([[0.05, -0.05], [r, -0.05], [r, -0.04], [r * 0.82, -0.036], [r * 0.82, 0.036], [r, 0.04], [r, 0.05], [0.05, 0.05]], [WHITE, WHITE, WHITE, KINDS[kind], WHITE, WHITE, WHITE], { n: 24, mat: M.paint, edge: false });
        for (const y of [-0.051, 0.051]) for (let k = 0; k < 24; k += 1) d.line([Math.sin((TAU * k) / 24) * r, y, Math.cos((TAU * k) / 24) * r], [Math.sin((TAU * (k + 1)) / 24) * r, y, Math.cos((TAU * (k + 1)) / 24) * r], INK.ink, 0.4);
      });
      // Strip that leads the tape into the machine
      d.box(x, 1.02, -0.3, 0.12, 0.07, 0.56, i % 2 ? SILVER : PALE, { mat: M.metal });
      d.box(x, 1.06, -0.5, 0.05, 0.012, 0.12, KINDS[kind], { edge: false, mat: M.paint });
    }
  };
}

function oven(d: Pen) {
  const w = OVEN[1] - OVEN[0], n = 7;
  d.block(0, 0.44, 0, w, 0.68, 1.5, 0.05, WHITE, { edge: true });
  doors(d, w, 0.752, 6, 0.18, 0.66);
  feet(d, w, 0.75);
  for (const x of [-w / 2 + 0.5, 0, w / 2 - 0.5]) for (const z of [-0.66, 0.66]) d.box(x, 0.98, z, 0.16, 0.44, 0.1, SILVER, { mat: M.metal });
  // Hot chamber behind the slit
  d.quad([-w / 2 + 0.1, 0.79, -0.6], [w / 2 - 0.1, 0.79, -0.6], [w / 2 - 0.1, 1.2, -0.6], [-w / 2 + 0.1, 1.2, -0.6], 0xff8a2a, M.lamp);
  d.quad([-w / 2 + 0.1, 0.788, 0.6], [w / 2 - 0.1, 0.788, 0.6], [w / 2 - 0.1, 0.788, -0.6], [-w / 2 + 0.1, 0.788, -0.6], 0xff8a2a, M.lamp);
  // Hood, drafted across and laid along the belt
  d.at(0, 0, 0, { ry: Math.PI / 2 }, () => {
    const shape: Point[] = [[-0.76, 1.2], [0.76, 1.2], [0.76, 1.52], [0.66, 1.74], [0.4, 1.9], [-0.4, 1.9], [-0.66, 1.74], [-0.76, 1.52]];
    for (let i = 0; i < n; i += 1) { const z0 = -w / 2 + (w * i) / n + 0.012, z1 = -w / 2 + (w * (i + 1)) / n - 0.012; d.cut(shape, [], z0, z1, WHITE, { bevel: 0.025, smooth: 0.2 }); }
  });
  for (let i = 0; i < n; i += 1) {
    const x = -w / 2 + (w * (i + 0.5)) / n;
    // A window in the slope of every zone, and a lid on the top
    d.at(x, 1.633, -0.714 * -1, { rx: -Math.atan2(0.1, 0.22) }, () => { d.box(0, 0, 0, 0.62, 0.15, 0.02, DARK, { mat: M.metal }); d.quad([-0.28, -0.05, 0.012], [0.28, -0.05, 0.012], [0.28, 0.05, 0.012], [-0.28, 0.05, 0.012], 0xff8a2a, M.lamp); });
    d.block(x, 1.915, 0, 0.66, 0.05, 0.54, 0.015, PALE, { edge: true });
  }
  // Exhaust
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.5);
    d.turn([[0.25, 1.9], [0.25, 1.96], [0.17, 2.04], [0.17, 2.62]], PALE, { n: 22, x, z: -0.36, mat: M.metal });
    d.pipe(Array.from({ length: 7 }, (_, i): Vec3 => { const a = (i / 6) * Math.PI * 0.5; return [x - s * 0.36 * (1 - Math.cos(a)), 2.6 + 0.36 * Math.sin(a), -0.36]; }), 0.17, PALE, { n: 20, mat: M.metal, caps: false });
  }
  d.rod([-w / 2 + 0.84, 2.96, -0.36], [w / 2 - 0.84, 2.96, -0.36], 0.17, PALE, { n: 20, mat: M.metal });
  for (let x = -w / 2 + 1.2; x < w / 2 - 1; x += 0.62) d.at(x, 2.96, -0.36, { rz: Math.PI / 2 }, () => d.turn([[0.185, -0.02], [0.185, 0.02]], SILVER, { n: 20, mat: M.metal, edge: false }));
  d.box(0, 0.62, 0.757, w - 0.04, 0.05, 0.012, INK.yellow, { mat: M.signal, edge: false });
  pole(d, -w / 2 + 0.16, 1.9, 0.3);
}

function camera(d: Pen) {
  d.block(0, 0.47, 0, 1.66, 0.74, 1.5, 0.05, WHITE, { edge: true });
  doors(d, 1.66, 0.752, 1, 0.18, 0.7);
  feet(d, 1.66, 0.75);
  for (const s of [-1, 1]) d.at(s * 0.76, 0, 0, { ry: Math.PI / 2 }, () => d.cut([[-0.75, 0.84], [0.75, 0.84], [0.75, 1.9], [0.6, 2.3], [-0.75, 2.3]], [[[-0.5, 0.92], [-0.5, 1.26], [0.5, 1.26], [0.5, 0.92]]], -0.06, 0.06, WHITE, { bevel: 0.02 }));
  d.block(0, 1.56, -0.7, 1.46, 1.44, 0.08, 0.02, PALE);
  d.block(0, 2.28, -0.12, 1.66, 0.12, 1.24, 0.03, WHITE, { edge: true });
  d.box(0, 2.0, -0.2, 0.3, 0.5, 0.3, DARK, { mat: M.metal });
  d.turn([[0.1, 1.56], [0.13, 1.6], [0.13, 1.8], [0, 1.8]], DARK, { n: 20, z: -0.05, mat: M.metal });
  d.turn([[0, 1.565], [0.09, 1.565]], INK.glass, { n: 20, z: -0.05, mat: M.glass, edge: false });
  d.box(0, 0.6, 0.757, 1.62, 0.05, 0.012, INK.yellow, { mat: M.signal, edge: false });
  pole(d, -0.6, 2.34, -0.5);
  screen(d, 0.86, 1.52, 0.9, -0.05);
}
const ring = (d: Pen) => d.at(0, 1.48, -0.05, null, () => d.torus(0, 0, 0, 0.34, 0.045, 0xffffff, { n: 40, k: 8, mat: M.lamp }));
/** One lamp of a signal pole, its foot at the origin. */
const lamp = (d: Pen) => d.turn([[0.066, 0.005], [0.066, 0.125], [0, 0.125]], 0xffffff, { n: 14, mat: M.lamp, edge: false });

function sign(d: Pen) {
  const { w, h } = SIGN;
  d.block(0, h / 2, -0.12, w + 0.28, h + 0.28, 0.2, 0.05, DARK, { mat: M.metal, edge: true });
  d.quad([-w / 2, 0, 0.001], [w / 2, 0, 0.001], [w / 2, h, 0.001], [-w / 2, h, 0.001], 0x101418, 23);
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.5);
    d.box(x, -1.5, -0.2, 0.16, 2.9, 0.16, WHITE);
    d.block(x, -2.92, -0.2, 0.6, 0.06, 0.6, 0.02, DARK, { mat: M.metal });
    d.rod([x, -0.4, -0.2], [x - s * 0.8, -0.12, -0.2], 0.03, SILVER, { n: 8, mat: M.metal });
  }
}

/** Flat carrier, nose towards +x. */
function carrier(d: Pen) {
  d.block(0, 0.13, 0, 1.36, 0.16, 0.82, 0.06, INK.yellow, { mat: M.signal });
  d.block(0, 0.08, 0, 1.44, 0.08, 0.9, 0.04, DARK, { mat: M.rubber });
  d.box(0, 0.215, 0, 1.0, 0.012, 0.62, DARK, { mat: M.rubber });
  d.turn([[0.09, 0.21], [0.09, 0.28], [0.07, 0.31], [0, 0.31]], DARK, { n: 18, x: 0.58, mat: M.metal });
  for (const z of [-0.28, 0.28]) d.box(0.69, 0.14, z, 0.02, 0.05, 0.14, 0xffffff, { mat: M.lamp, edge: false });
}
function store(d: Pen) {
  const [x, z] = STORE;
  d.at(x - 0.1, 0, z + 0.2, null, () => {
    for (const a of [-1.1, 1.1]) for (const b of [-0.34, 0.34]) d.box(a, 0.95, b, 0.06, 1.9, 0.06, WHITE);
    for (const y of [0.22, 0.86, 1.5]) d.box(0, y, 0, 2.26, 0.045, 0.74, PALE);
    const r = random(12);
    for (const y of [0.25, 0.89, 1.53]) for (let i = 0; i < 12; i += 1) {
      const q = 0.14 + 0.1 * r();
      d.at(-0.95 + i * 0.17, y + q, 0.02, { rz: Math.PI / 2 }, () => d.turn([[0.04, -0.045], [q, -0.045], [q, 0.045], [0.04, 0.045]], [WHITE, i % 4 ? SILVER : KINDS[y > 1 ? 1 : 0], WHITE], { n: 20, mat: M.paint }));
    }
  });
}

/** A board: bare, with paste, half full, full. */
function pcb(kind: number, done: number) {
  return (d: Pen) => {
    const deep = kind ? 0.7 : 0.6, r = random(31 + kind * 17), color = KINDS[kind];
    d.box(0, 0.015, 0, 0.86, 0.026, deep, color, { mat: M.paint });
    for (const s of [-1, 1]) d.box(s * 0.405, 0.03, 0, 0.022, 0.004, deep * 0.84, 0xd9b45a, { edge: false, mat: M.brass });
    const spots = Array.from({ length: kind ? 30 : 26 }, (_, i) => ({ x: mix(-0.34, 0.34, r()), z: mix(-0.4, 0.4, r()) * deep, w: 0.035 + 0.05 * r(), i }));
    const chips = kind ? [[-0.16, 0.06, 0.26, 0.26], [0.2, -0.12, 0.16, 0.14], [0.2, 0.16, 0.1, 0.16]] : [[0.1, 0.0, 0.24, 0.24], [-0.24, -0.12, 0.14, 0.16], [-0.24, 0.14, 0.18, 0.08]];
    const free = spots.filter((s) => chips.every(([x, z, w, h]) => Math.abs(s.x - x) > w / 2 + 0.03 || Math.abs(s.z - z) > h / 2 + 0.03));
    if (done >= 1) for (const s of free) d.box(s.x, 0.031, s.z, s.w, 0.005, 0.025, 0xc9d2d6, { edge: false, mat: M.metal });
    if (done >= 1 && done < 3) for (const [x, z, w, h] of chips) for (let k = 0; k < 6; k += 1) for (const s of [-1, 1]) d.box(x - w / 2 + ((k + 0.5) * w) / 6, 0.031, z + s * h * 0.5, 0.016, 0.005, 0.03, 0xc9d2d6, { edge: false, mat: M.metal });
    if (done >= 2) for (const s of free) if (done >= 3 || s.i % 2) d.box(s.x, 0.045, s.z, s.w * 0.9, 0.03, 0.028, s.i % 3 ? 0xcdb28a : DARK, { edge: false });
    if (done >= 3) {
      for (const [x, z, w, h] of chips) d.box(x, 0.055, z, w, 0.05, h, DARK, { mat: M.metal });
      for (const s of [-1, 1]) d.turn([[0.04, 0.03], [0.04, 0.13], [0, 0.13]], SILVER, { n: 12, x: kind ? 0.34 : 0.34, z: s * 0.2 * deep + (kind ? 0.1 : 0), mat: M.metal, edge: false });
    }
  };
}

const draft = (fn: (d: Pen) => void): Sheet => {
  const d = new Pen();
  fn(d);
  return d.finish();
};
export const build = () => ({
  floor: draft(floor), rail: draft(rail), legs: draft(legs), tower: draft(tower), printer: draft(printer), blade: draft(blade), placer: draft(placer), bridge: draft(bridge), head: draft(head),
  oven: draft(oven), camera: draft(camera), ring: draft(ring), lamp: draft(lamp), sign: draft(sign), carrier: draft(carrier), store: draft(store),
  rackA: draft(magazine(0)), rackB: draft(magazine(1)), stencilA: draft(stencil(0)), stencilB: draft(stencil(1)), cartA: draft(cart(0)), cartB: draft(cart(1)),
  a0: draft(pcb(0, 0)), a1: draft(pcb(0, 1)), a2: draft(pcb(0, 2)), a3: draft(pcb(0, 3)), b0: draft(pcb(1, 0)), b1: draft(pcb(1, 1)), b2: draft(pcb(1, 2)), b3: draft(pcb(1, 3)),
});
export type Model = ReturnType<typeof build>;
