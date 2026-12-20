// Underwater vehicle: an open frame, a pressure tube with a glass nose, six thrusters,
// lamps, a gripper and the cable to the surface. Nose towards +z. It is a made-up
// vehicle of the usual kind, not a copy of a product.
import { TAU, mix, pose, smooth } from '../../scene/math';
import type { Vec3 } from '../../scene/math';
import { INK, M, Pen, circle, corners, rounded } from '../kit/pen';
import type { Point } from '../kit/pen';
import { on, out, write } from './rig';
import type { Exhibit, State } from './rig';

const DARK = 0x262c33, BLACK = 0x15191d, YELLOW = 0xffd400, WHITE = 0xe9ecec, ALU = 0xb9c2c8;
const SIDE = 2.02, NOSE = 1.62;
/** The floats' own colour, so that lettering on them shows no edge. */
const PAINT = '#ffd400';

/** A ring of bolts whose heads look along +z. */
const bolts = (d: Pen, r: number, z: number, n: number, size: number, phase = 0) => d.at(0, 0, z, { rx: Math.PI / 2 }, () => d.bolts(r, 0, n, size, INK.silver, phase));
/** Solid of revolution lying along z. Profile: radius, z. */
const along = (d: Pen, profile: Point[], color: number | number[], look: Parameters<Pen['turn']>[2] = {}) => d.at(0, 0, 0, { rx: Math.PI / 2 }, () => d.turn(profile, color, look));

function plate(side: 1 | -1) {
  const d = new Pen();
  // Seen from the side: long edge on the skids, cut away at the nose and the tail.
  const shape: Point[] = [[-2.55, -1.55], [2.2, -1.55], [2.72, -1.1], [2.72, 0.1], [2.1, 1.02], [1.5, 1.28], [-1.85, 1.28], [-2.55, 0.72]];
  const soft = corners(shape, 0.16), holes = [rounded(1.5, 1.02, 0.3, 4, 0.72, -0.62), rounded(1.36, 1.02, 0.3, 4, -1.28, -0.62), rounded(0.92, 0.5, 0.22, 4, -0.2, 0.68), rounded(0.62, 0.5, 0.2, 4, 1.26, 0.62), rounded(0.62, 0.5, 0.2, 4, -1.52, 0.62), circle(0.19, 20, 2.32, -0.5)];
  d.at(side * SIDE, 0, 0, { ry: -Math.PI / 2 }, () => {
    d.cut(soft, holes, -0.075, 0.075, DARK, { bevel: 0.022, mat: M.paint });
    for (const [x, y] of [[-2.3, -1.3], [-0.28, -1.3], [2.0, -1.3], [-2.3, 0.55], [-0.85, 1.05], [0.5, 1.05], [1.75, 0.86], [2.5, -0.1], [-0.28, 0.1], [-0.28, -1.0]]) d.at(x, y, -side * 0.075, { rx: side > 0 ? -Math.PI / 2 : Math.PI / 2 }, () => d.bolts(0, 0, 1, 0.062, INK.silver));
    // Skid: a rubber runner with a yellow lip
    d.at(-0.18, -1.64, 0, null, () => {
      d.block(0, 0, 0, 4.5, 0.2, 0.3, 0.06, BLACK, { mat: M.rubber });
      d.block(0, 0.13, 0, 4.5, 0.06, 0.34, 0.02, YELLOW, { mat: M.signal });
    });
  });
  return d.finish();
}
function base() {
  const d = new Pen();
  d.at(0, -1.2, 0, { rx: Math.PI / 2 }, () => d.cut(corners([[-1.9, -2.0], [1.9, -2.0], [1.9, 2.0], [-1.9, 2.0]], 0.2), [-1.32, -0.44, 0.44, 1.32].flatMap((z) => [-1.06, 0, 1.06].map((x) => rounded(0.74, 0.46, 0.2, 4, x, z))), -0.05, 0.05, INK.steel, { bevel: 0.014, mat: M.metal }));
  // Cross bars that hold the sides apart
  for (const [y, z] of [[0.98, 1.42], [0.98, -1.62], [-0.1, -2.28]]) {
    d.rod([-SIDE + 0.08, y, z], [SIDE - 0.08, y, z], 0.075, ALU, { n: 14, mat: M.brushed });
    for (const s of [-1, 1]) d.at(s * (SIDE - 0.14), y, z, { rz: Math.PI / 2 }, () => d.turn([[0.13, -0.05], [0.13, 0.05]], INK.graphite, { n: 18, mat: M.paint }));
  }
  // Cradles for the tubes
  for (const z of [-0.85, 0.85]) d.at(0, 0, z, null, () => d.cut(corners([[-1.2, -1.14], [1.2, -1.14], [1.02, 0.34], [-1.02, 0.34]], 0.1), [circle(0.94, 40, 0, 0.12), circle(0.4, 24, 0, -1.02)].slice(0, 1), -0.07, 0.07, DARK, { bevel: 0.016, mat: M.paint }));
  return d.finish();
}

function float(side: 1 | -1) {
  const d = new Pen();
  const shape = corners([[-2.0, 0], [1.46, 0], [1.98, 0.28], [1.5, 0.82], [0.9, 0.92], [-1.6, 0.92], [-2.05, 0.6]], 0.14);
  d.at(side * 1.17, 1.06, 0, { ry: -Math.PI / 2 }, () => {
    d.cut(shape, [], -0.72, 0.72, YELLOW, { bevel: 0.1, mat: M.clay, smooth: 0.7, edge: false });
    // Straps
    for (const x of [-1.2, 0.62]) d.at(x, 0.46, 0, null, () => d.block(0, 0, 0, 0.16, 0.98, 1.5, 0.05, BLACK, { mat: M.rubber }));
  });
  // Lettering on the outer flank and on top
  const x = side * (1.17 + 0.724), [z0, z1] = side > 0 ? [0.5, -1.02] : [-1.02, 0.5];
  d.tile([[x, 1.24, z0], [x, 1.24, z1], [x, 1.84, z1], [x, 1.84, z0]], 0);
  d.tile([[side * 1.17 - 0.5, 1.984, 0.42], [side * 1.17 + 0.5, 1.984, 0.42], [side * 1.17 + 0.5, 1.984, -0.98], [side * 1.17 - 0.5, 1.984, -0.98]], 1);
  return d.finish();
}

function tube() {
  const d = new Pen();
  d.at(0, 0.12, 0, null, () => {
    const p: Point[] = [[0.8, -1.5], [0.8, -1.42], [0.92, -1.42], [0.94, -1.4], [0.94, -1.2], [0.92, -1.18], [0.84, -1.18], [0.84, 1.18], [0.92, 1.18], [0.94, 1.2], [0.94, 1.4], [0.92, 1.42], [0.8, 1.42], [0.8, 1.5]];
    along(d, p, [WHITE, WHITE, INK.graphite, INK.graphite, INK.graphite, INK.graphite, WHITE, WHITE, INK.graphite], { n: 64, mats: [M.brushed, M.brushed, M.paint, M.paint, M.paint, M.paint, M.brushed, M.paint, M.paint, M.paint, M.paint, M.paint, M.brushed] });
    for (const z of [-0.62, 0.62]) along(d, [[0.842, z - 0.07], [0.856, z - 0.06], [0.856, z + 0.06], [0.842, z + 0.07]], YELLOW, { n: 64, mat: M.signal, edge: false });
    bolts(d, 0.87, 1.41, 12, 0.045);
  });
  return d.finish();
}

function cap() {
  const d = new Pen();
  d.at(0, 0.12, -1.42, null, () => {
    along(d, [[0, -0.3], [0.7, -0.3], [0.76, -0.27], [0.9, -0.22], [0.94, -0.18], [0.94, -0.02], [0.8, 0], [0.78, 0.16], [0, 0.16]], INK.graphite, { n: 56, mat: M.paint });
    along(d, [[0.79, 0.04], [0.815, 0.07], [0.79, 0.1]], 0xd2442c, { n: 56, mat: M.rubber, edge: false });
    // Where the cables go in: one gland for every thruster, one for the tether
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 6) * TAU, x = i < 6 ? Math.sin(a) * 0.5 : 0, y = i < 6 ? Math.cos(a) * 0.5 : 0;
      d.at(x, y, -0.3, { rx: -Math.PI / 2 }, () => d.turn([[0.15, 0], [0.15, 0.1], [0.11, 0.12], [0.11, 0.26], [0.07, 0.3], [0.05, 0.3]], [INK.silver, INK.silver, i === 6 ? YELLOW : 0xd2442c, i === 6 ? YELLOW : 0xd2442c, i === 6 ? YELLOW : 0xd2442c], { n: 14, mats: [M.chrome, M.chrome, M.brushed] }));
    }
  });
  return d.finish();
}

/** Rubber leads from the end cap out to the thrusters. */
function leads() {
  const d = new Pen(), ends: Vec3[] = [[1.34, -0.5, -1.35], [1.5, -0.45, 0.6], [1.1, 0.55, -0.34], [-1.1, 0.55, -0.34], [-1.5, -0.45, 0.6], [-1.34, -0.5, -1.35]];
  ends.forEach((e, i) => {
    const a = ((i + 0.5) / 6) * TAU, s: Vec3 = [Math.sin(a) * 0.5, 0.12 + Math.cos(a) * 0.5, -2.02], pts: Vec3[] = [];
    const c1: Vec3 = [s[0] * 1.2, s[1], -2.5], c2: Vec3 = [e[0] * 1.02, mix(s[1], e[1], 0.7), -2.2];
    for (let k = 0; k <= 22; k += 1) {
      const t = k / 22, m = 1 - t;
      pts.push([0, 1, 2].map((j) => m ** 3 * s[j] + 3 * m * m * t * c1[j] + 3 * m * t * t * c2[j] + t ** 3 * e[j]) as Vec3);
    }
    d.pipe(pts, 0.042, BLACK, { n: 7, mat: M.rubber });
  });
  return d.finish();
}

function camera() {
  const d = new Pen();
  d.at(0, 0.12, NOSE, null, () => {
    // Yoke
    for (const s of [-1, 1]) d.at(s * 0.4, 0, 0.1, { ry: Math.PI / 2 }, () => d.cut(corners([[-0.16, -0.42], [0.34, -0.42], [0.2, 0.2], [-0.1, 0.2]], 0.06), [], -0.025, 0.025, INK.steel, { mat: M.metal }));
    d.block(0, -0.44, 0.1, 0.84, 0.05, 0.5, 0.02, INK.steel, { mat: M.metal });
    d.block(0, 0, 0.16, 0.52, 0.44, 0.36, 0.06, BLACK, { mat: M.paint });
    along(d, [[0.2, 0.3], [0.2, 0.44], [0.17, 0.5], [0.13, 0.5], [0.12, 0.43], [0, 0.4]], [INK.graphite, YELLOW, INK.graphite, BLACK, 0x1a3346], { n: 32, mats: [M.paint, M.signal, M.paint, M.paint, M.glass] });
    d.block(0.17, 0.14, 0.345, 0.05, 0.05, 0.02, 0.01, 0xff5a3c, { mat: M.lamp });
  });
  return d.finish();
}

/** What is inside the tube: a tray with boards, seen when the vehicle is apart. */
function tray() {
  const d = new Pen();
  d.at(0, 0.12, 0, null, () => {
    d.block(0, -0.16, 0, 1.16, 0.05, 2.5, 0.015, INK.silver, { mat: M.metal });
    for (const s of [-1, 1]) d.rod([s * 0.5, -0.24, -1.25], [s * 0.5, -0.24, 1.25], 0.04, ALU, { n: 10, mat: M.brushed });
    const board = (y: number, z: number, w: number, l: number, color: number) => {
      d.block(0, y, z, w, 0.04, l, 0.01, color, { mat: M.board, edge: true });
      for (const a of [-1, 1]) for (const b of [-1, 1]) d.rod([a * (w / 2 - 0.07), y - 0.18, z + b * (l / 2 - 0.07)], [a * (w / 2 - 0.07), y + 0.06, z + b * (l / 2 - 0.07)], 0.03, 0xd9b24a, { n: 8, mat: M.brass });
    };
    board(0.04, 0.55, 0.96, 1.2, 0x1d5c45);
    d.block(0.02, 0.1, 0.62, 0.34, 0.08, 0.34, 0.02, BLACK, { mat: M.paint });
    d.block(-0.3, 0.1, 0.3, 0.2, 0.07, 0.26, 0.02, INK.silver, { mat: M.metal });
    for (let i = 0; i < 4; i += 1) d.block(-0.33 + i * 0.22, 0.13, 1.08, 0.18, 0.16, 0.2, 0.02, i < 2 ? INK.silver : 0x2f6fb5, { mat: i < 2 ? M.metal : M.paint });
    board(0.04, -0.68, 0.96, 1.0, 0x22323f);
    for (let i = 0; i < 6; i += 1) d.at(-0.34 + (i % 3) * 0.34, 0.06, -0.9 + Math.floor(i / 3) * 0.42, null, () => d.turn([[0.1, 0], [0.1, 0.22], [0.08, 0.24], [0, 0.24]], [0x2c3a78, 0x2c3a78, INK.silver], { n: 16, mat: M.paint, edge: false }));
    // Status lights
    for (let i = 0; i < 3; i += 1) d.block(0.3, 0.09, 0.2 + i * 0.1, 0.05, 0.03, 0.05, 0.008, i === 1 ? YELLOW : 0x7fe0a0, { mat: M.lamp });
  });
  return d.finish();
}

function battery() {
  const d = new Pen();
  d.at(0, -0.94, 0, null, () => {
    along(d, [[0, -1.44], [0.3, -1.44], [0.36, -1.38], [0.36, -1.16], [0.31, -1.16], [0.31, 1.16], [0.36, 1.16], [0.36, 1.38], [0.3, 1.44], [0, 1.44]], [INK.graphite, INK.graphite, INK.graphite, INK.graphite, YELLOW, INK.graphite], { n: 40, mats: [M.paint, M.paint, M.paint, M.paint, M.signal, M.paint] });
    along(d, [[0.06, 1.44], [0.1, 1.5], [0.1, 1.6], [0.05, 1.62]], INK.silver, { n: 16, mat: M.chrome });
  });
  return d.finish();
}

/** Duct, motor pod and struts; the propeller is a part of its own. Axis along z. */
function nozzle() {
  const d = new Pen();
  along(d, [[0.47, -0.26], [0.52, -0.24], [0.56, -0.1], [0.565, 0.12], [0.54, 0.24], [0.5, 0.27], [0.465, 0.22], [0.455, 0], [0.47, -0.26]], [BLACK, BLACK, YELLOW, BLACK, BLACK, BLACK, BLACK, BLACK], { n: 44, mats: [M.paint, M.paint, M.signal, M.paint, M.paint, M.paint], crease: 0.9, edge: false });
  along(d, [[0, -0.5], [0.07, -0.49], [0.13, -0.42], [0.15, -0.3], [0.15, -0.06], [0, -0.06]], [INK.graphite], { n: 26, mat: M.paint, crease: 0.9 });
  for (let i = 0; i < 3; i += 1) d.at(0, 0, -0.17, { rz: (i * TAU) / 3 + 0.5 }, () => d.block(0, 0.31, 0, 0.05, 0.34, 0.16, 0.018, BLACK, { mat: M.paint }));
  return d.finish();
}
function propeller() {
  const d = new Pen();
  along(d, [[0.12, -0.04], [0.125, 0.06], [0.09, 0.16], [0.03, 0.21], [0, 0.215]], WHITE, { n: 22, mat: M.clay, crease: 0.9, edge: false });
  for (let b = 0; b < 4; b += 1) d.at(0, 0, 0.03, { rz: (b * TAU) / 4 }, () => {
    // A blade that twists from steep at the hub to flat at the tip
    const rows: Vec3[][] = [];
    for (let i = 0; i <= 7; i += 1) {
      const t = i / 7, r = mix(0.1, 0.435, t), w = 0.17 + 0.09 * Math.sin(t * Math.PI * 0.8), a = mix(1.0, 0.42, t), lean = 0.14 * t * t;
      rows.push([-1, -0.5, 0, 0.5, 1].map((k): Vec3 => [k * w * Math.cos(a) * 0.9 + lean, r, k * w * Math.sin(a) * 0.62 + 0.012 * (1 - k * k)]));
    }
    d.net(rows, YELLOW, { mat: M.signal });
  });
  return d.finish();
}

function lamp() {
  const d = new Pen();
  along(d, [[0, -0.34], [0.14, -0.33], [0.19, -0.26], ...Array.from({ length: 5 }, (_, i): Point[] => [[0.19, -0.24 + i * 0.07], [0.235, -0.235 + i * 0.07], [0.235, -0.2 + i * 0.07], [0.19, -0.195 + i * 0.07]]).flat(), [0.19, 0.14], [0.25, 0.16], [0.255, 0.28], [0.22, 0.31], [0.205, 0.27]], ALU, { n: 30, mat: M.brushed, edge: false });
  along(d, [[0.21, 0.262], [0, 0.262]], 0xfff2cf, { n: 24, mat: M.lamp, edge: false });
  // Bracket
  d.block(0, -0.3, -0.04, 0.1, 0.24, 0.2, 0.02, INK.graphite, { mat: M.paint });
  return d.finish();
}

function dome() {
  const d = new Pen(), p: Point[] = [];
  for (let i = 0; i <= 18; i += 1) { const a = (i / 18) * (Math.PI / 2); p.push([Math.cos(a) * 0.8, 1.5 + Math.sin(a) * 0.8]); }
  d.at(0, 0.12, 0, null, () => along(d, p, 0xdff1f6, { n: 48, mat: M.glass, crease: 1.2, edge: false }));
  return d.finish();
}
function collar() {
  const d = new Pen();
  d.at(0, 0.12, 0, null, () => {
    along(d, [[0.78, 1.43], [0.93, 1.43], [0.95, 1.45], [0.95, 1.56], [0.92, 1.6], [0.8, 1.6], [0.78, 1.43]], [INK.graphite, INK.graphite, YELLOW, INK.graphite], { n: 56, mats: [M.paint, M.paint, M.signal, M.paint] });
    bolts(d, 0.87, 1.59, 12, 0.042);
  });
  return d.finish();
}

function arm() {
  const d = new Pen();
  d.at(0.55, -1.0, 1.62, null, () => {
    along(d, [[0, -0.5], [0.15, -0.5], [0.17, -0.47], [0.17, 0.36], [0.13, 0.4], [0.11, 0.62], [0, 0.62]], [INK.graphite, INK.graphite, WHITE, INK.graphite, INK.silver], { n: 26, mats: [M.paint, M.paint, M.brushed, M.paint, M.chrome] });
    d.block(0, 0, 0.7, 0.36, 0.13, 0.22, 0.03, INK.graphite, { mat: M.paint });
  });
  return d.finish();
}
function claw() {
  const d = new Pen();
  // Pivot at the origin, finger reaching along +z and curling towards -x
  d.at(0, 0, 0, { rx: Math.PI / 2 }, () => d.cut(corners([[-0.07, -0.06], [0.09, -0.06], [0.2, 0.2], [0.17, 0.44], [0.0, 0.62], [-0.05, 0.58], [0.06, 0.4], [0.08, 0.22]], 0.04), [], -0.045, 0.045, YELLOW, { bevel: 0.014, mat: M.signal }));
  return d.finish();
}

function tether() {
  const d = new Pen(), pts: Vec3[] = [];
  for (let k = 0; k <= 60; k += 1) {
    const t = k / 60, a = t * TAU * 0.62;
    pts.push([0.0 + 1.7 * Math.sin(a * 0.9) * t, 0.12 + 3.5 * smooth(0.02, 1, t) + 0.2 * Math.sin(t * 9) * t, -1.9 - 0.95 * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5) + 0.7 * t * t]);
  }
  d.pipe(pts, 0.066, YELLOW, { n: 12, mat: M.rubber });
  // Plug at the loose end
  const [a, b] = [pts[59], pts[60]], u = [0, 1, 2].map((i) => (b[i] - a[i]) / Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])) as Vec3, on1 = (s: number): Vec3 => [b[0] + u[0] * s, b[1] + u[1] * s, b[2] + u[2] * s];
  d.rod(on1(-0.02), on1(0.3), 0.13, INK.graphite, { n: 20, mat: M.paint }).rod(on1(0.3), on1(0.36), 0.15, INK.silver, { n: 20, mat: M.chrome }).rod(on1(0.36), on1(0.52), 0.1, INK.silver, { n: 20, mat: M.metal });
  return d.finish();
}

/** Where the thrusters sit: place, heading of their axis, and the way out. Four push along, two lift. */
const THRUST: { at: Vec3; ry: number; rx: number; away: Vec3; spin: number }[] = [
  { at: [1.2, -0.42, 1.28], ry: -0.72, rx: 0, away: [2.6, -0.5, 1.5], spin: 1 }, { at: [-1.2, -0.42, 1.28], ry: 0.72, rx: 0, away: [-2.6, -0.5, 1.5], spin: -1 },
  { at: [1.2, -0.42, -1.4], ry: 0.72, rx: 0, away: [2.6, -0.5, -1.5], spin: -1 }, { at: [-1.2, -0.42, -1.4], ry: -0.72, rx: 0, away: [-2.6, -0.5, -1.5], spin: 1 },
  { at: [1.36, 0.42, 0], ry: 0, rx: -Math.PI / 2, away: [2.9, 0.5, 0], spin: 1 }, { at: [-1.36, 0.42, 0], ry: 0, rx: -Math.PI / 2, away: [-2.9, 0.5, 0], spin: -1 },
];

const LAMPS = [[1.62, 0.62], [-1.62, 0.62], [1.66, -0.98], [-1.66, -0.98]];

export const rov: Exhibit = {
  yaw: -0.62, pitch: 0.27, spread: 1.5, middle: [0, 0.15, 0], floor: -1.76, value: 1,
  pace: () => 5,
  build: () => ({ left: plate(-1), right: plate(1), base: base(), floatL: float(-1), floatR: float(1), tube: tube(), cap: cap(), leads: leads(), camera: camera(), tray: tray(), battery: battery(), nozzle: nozzle(), propeller: propeller(), lamp: lamp(), dome: dome(), collar: collar(), arm: arm(), claw: claw(), tether: tether() }),
  stand(s: State) {
    const nod = 0.16 * Math.sin(s.time * 0.7) * (1 - s.apart), grip = 0.16 + 0.14 * Math.sin(s.time * 0.9);
    const nose = out(s, [0, 0, 2.9], 0.1, 0.9), held = out(s, [0.5, -1.0, 2.2], 0.1, 0.95);
    return [
      { part: 'left', at: out(s, [-2.2, 0, 0], 0, 0.8) }, { part: 'right', at: out(s, [2.2, 0, 0], 0, 0.8) },
      { part: 'base', at: out(s, [0, -1.5, 0], 0.15, 0.95) },
      { part: 'floatL', at: out(s, [-0.5, 2.1, 0], 0, 0.75) }, { part: 'floatR', at: out(s, [0.5, 2.1, 0], 0, 0.75) },
      { part: 'tube', at: out(s, [0, 0, 0]) }, { part: 'tray', at: out(s, [0, 1.55, 0.2], 0.35, 1) },
      { part: 'cap', at: out(s, [0, 0, -1.5], 0.1, 0.9) }, { part: 'leads', at: out(s, [0, 0, -1.5], 0.1, 0.9), hidden: s.apart > 0.35 },
      { part: 'battery', at: out(s, [0, -0.75, 0.9], 0.2, 1) },
      { part: 'collar', at: out(s, [0, 0, 1.15], 0.1, 0.9) }, { part: 'dome', at: nose, glass: true },
      { part: 'camera', at: on(out(s, [0, 0, 1.9], 0.15, 0.95), pose(0, 0.12, NOSE + 0.16, 0, nod), pose(0, -0.12, -NOSE - 0.16)) },
      ...THRUST.flatMap((t, i) => {
        const place = on(out(s, t.away, 0.05, 0.85), pose(...t.at, t.ry, t.rx));
        return [{ part: 'nozzle', key: `nozzle${i}`, at: place }, { part: 'propeller', at: on(place, pose(0, 0, 0.02, 0, 0, s.turn * t.spin)) }];
      }),
      ...LAMPS.map(([x, y], i) => ({ part: 'lamp', key: `lamp${i}`, at: on(out(s, [x * 0.42, i < 2 ? 0.8 : -0.35, 1.5], 0.1, 0.9), pose(x, y, 2.3, 0, 0, 0, 0.8)) })),
      { part: 'arm', at: held },
      ...[1, -1].map((k) => ({ part: 'claw', at: on(held, pose(0.55 + k * 0.1, -1.0, 2.42, k * grip), k > 0 ? pose(0, 0, 0) : pose(0, 0, 0, 0, 0, Math.PI)) })),
      { part: 'tether', at: out(s, [0, 0.4, -2.3], 0.1, 0.9) },
    ];
  },
  marks: [['float', 'floatL', [-1.17, 1.98, -0.5]], ['side', 'left', [-2.02, 1.2, 0.2]], ['boards', 'tray', [0, 0.35, 0.4]], ['tube', 'tube', [0, 1.06, 0.2]], ['camera', 'camera', [0, 0.36, 1.8]], ['nose', 'dome', [0, 0.9, 1.7]], ['thruster', 'nozzle0', [0, 0.55, 0]], ['battery', 'battery', [0, -0.6, 1.0]], ['lamp', 'lamp1', [0, 0.25, 0]], ['tether', 'tether', [1.2, 3.0, -2.3]], ['gripper', 'arm', [0.55, -0.8, 2.1]]],
  pictures: [
    { w: 512, h: 200, draw(g, w, h) { g.fillStyle = PAINT; g.fillRect(0, 0, w, h); write(g, 'QZ—01', 10, h - 34, 168, { color: '#171819', fit: w - 20 }); } },
    { w: 320, h: 448, draw(g, w, h) { g.fillStyle = PAINT; g.fillRect(0, 0, w, h); g.fillStyle = '#171819'; for (let i = 0; i < 5; i += 1) { g.beginPath(); g.moveTo(20, 60 + i * 70); g.lineTo(w - 20, 20 + i * 70); g.lineTo(w - 20, 52 + i * 70); g.lineTo(20, 92 + i * 70); g.fill(); } write(g, 'UP', 24, h - 8, 74, { color: '#171819' }); } },
  ],
  light(s, at, glows) {
    // The sweep starts at the nose, so the lamps go out first.
    for (const i of [0, 1, 2, 3]) glows.add(at(`lamp${i}`, [0, 0, 0.3]), 0.62, [1, 0.93, 0.72], 0.5 * smooth(0.86, 0.95, s.value));
  },
  values: (s) => ({ u_a: s.value }),
};
