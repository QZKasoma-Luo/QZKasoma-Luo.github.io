// Ring debarker: a ring turns round the log, its arms press on the wood and the bark
// comes off. Log along z, coming out towards +z. The machine is of the usual kind, with
// made-up sizes; it is not a copy of a product.
import { TAU, clamp, mix, pose, smooth } from '../../scene/math';
import type { Mat4, Vec3 } from '../../scene/math';
import { INK, M, Pen, circle, gear, rounded } from '../kit/pen';
import type { Point } from '../kit/pen';
import { on, out, write } from './rig';
import type { Exhibit, State } from './rig';

const WHITE = 0xe3e8ea, DARK = 0x2a3138, BLACK = 0x15191d, YELLOW = 0xffd400, ALU = 0xb9c2c8, STEEL = 0x8c979f;
/** Height of the log's axis, the arms' pivots and their length. */
const AXIS = 0.42, PIVOT = 1.52, ARM = 1.02;
const thick = (value: number) => mix(0.52, 1.08, value);
const FLOOR = -2.95;

const along = (d: Pen, profile: Point[], color: number | number[], look: Parameters<Pen['turn']>[2] = {}) => d.at(0, 0, 0, { rx: Math.PI / 2 }, () => d.turn(profile, color, look));
const face = (d: Pen, r: number, z: number, n: number, size: number, color: number = INK.silver, phase = 0) => d.at(0, 0, z, { rx: Math.PI / 2 }, () => d.bolts(r, 0, n, size, color, phase));
const chamfer = (w: number, h: number, c: number, x = 0, y = 0): Point[] => [[x + w / 2, y - h / 2 + c], [x + w / 2, y + h / 2 - c], [x + w / 2 - c, y + h / 2], [x - w / 2 + c, y + h / 2], [x - w / 2, y + h / 2 - c], [x - w / 2, y - h / 2 + c], [x - w / 2 + c, y - h / 2], [x + w / 2 - c, y - h / 2]];

function housing() {
  const d = new Pen();
  d.at(0, AXIS, 0, null, () => {
    const body = chamfer(5.1, 4.9, 1.05, 0, -0.08);
    d.cut(body, [circle(2.02, 72)], -0.46, 0.34, WHITE, { bevel: 0.05, mat: M.paint, side: 0xcfd6d9 });
    // Ribs on the front, and the plates they stand on
    for (const s of [-1, 1]) {
      d.block(s * 2.32, -0.1, 0.37, 0.12, 2.5, 0.12, 0.02, 0xcfd6d9, { mat: M.paint });
      for (const y of [1.42, -1.6]) d.at(s * 1.86, y, 0.34, { rx: Math.PI / 2 }, () => d.bolts(0.13, 0, 4, 0.045, INK.silver, 0.78));
    }
    // Lifting eyes
    for (const s of [-1, 1]) d.at(s * 1.05, 2.44, -0.06, null, () => d.cut(rounded(0.42, 0.36, 0.16, 5), [circle(0.09, 18, 0, 0.03)], -0.05, 0.05, YELLOW, { bevel: 0.012, mat: M.signal }));
    // Name plates on both flanks
    d.tile([[2.554, 1.3, 0.24], [2.554, -1.2, 0.24], [2.554, -1.2, -0.36], [2.554, 1.3, -0.36]].map((q) => q as Vec3) as [Vec3, Vec3, Vec3, Vec3], 1);
    d.tile([[-2.554, 1.3, -0.36], [-2.554, -1.2, -0.36], [-2.554, -1.2, 0.24], [-2.554, 1.3, 0.24]], 1);
  });
  return d.finish();
}
function guard() {
  const d = new Pen();
  d.at(0, AXIS, 0, null, () => {
    along(d, [[1.8, 0.36], [2.26, 0.36], [2.3, 0.4], [2.3, 0.52], [2.24, 0.6], [1.94, 0.64], [1.86, 0.62], [1.8, 0.54], [1.8, 0.36]], [YELLOW, YELLOW, YELLOW, YELLOW, YELLOW, BLACK, BLACK, BLACK], { n: 96, mat: M.paint, crease: 0.9, edge: false });
    face(d, 2.1, 0.6, 16, 0.05);
    // Turning sense, painted on the ring
    for (let i = 0; i < 3; i += 1) d.at(0, 0, 0.645, { rz: (i * TAU) / 3 + 0.25 }, () => {
      const a = Array.from({ length: 9 }, (_, k): Point => [Math.cos(0.5 + k * 0.05) * 2.12, Math.sin(0.5 + k * 0.05) * 2.12]), b = [...a].reverse().map(([x, y]): Point => [x * 0.955, y * 0.955]);
      const tip = 0.5 + 8 * 0.05 + 0.11, mid = 2.07;
      d.cut([...a, [Math.cos(0.9) * 2.17, Math.sin(0.9) * 2.17], [Math.cos(tip) * mid, Math.sin(tip) * mid], [Math.cos(0.9) * 1.97, Math.sin(0.9) * 1.97], ...b], [], -0.06, 0.002, BLACK, { edge: false, mat: M.clay });
    });
  });
  return d.finish();
}

/** The rotor, axis through the origin. */
function ring() {
  const d = new Pen();
  d.at(0, 0, 0, null, () => {
    d.cut(gear(64, 1.84, 0.07), [circle(1.2, 64)], -0.34, -0.1, STEEL, { bevel: 0.02, mat: M.metal, edge: false });
    along(d, [[1.24, -0.1], [1.76, -0.1], [1.78, -0.06], [1.78, 0.1], [1.74, 0.14], [1.26, 0.14], [1.22, 0.1], [1.24, -0.1]], [DARK, DARK, DARK, DARK, 0x39424b, DARK], { n: 88, mat: M.paint, crease: 0.7 });
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU;
      d.at(Math.cos(a) * PIVOT, Math.sin(a) * PIVOT, 0, { rz: a }, () => {
        along(d, [[0.26, 0.13], [0.26, 0.2], [0.23, 0.23], [0, 0.23]], ALU, { n: 28, mat: M.brushed });
        // Air spring that presses the arm on the log
        d.at(0, 0.44, 0.2, { rz: 0.5 }, () => { d.rod([-0.06, -0.24, 0], [-0.06, 0.16, 0], 0.075, YELLOW, { n: 16, mat: M.signal }); d.rod([-0.06, -0.4, 0], [-0.06, -0.24, 0], 0.035, INK.silver, { n: 12, mat: M.chrome }); });
      });
    }
    face(d, 1.7, 0.13, 36, 0.032);
    face(d, 1.3, 0.13, 24, 0.026, INK.silver, 0.12);
  });
  return d.finish();
}
/** Pivot at the origin, tip at x = ARM. */
function arm() {
  const d = new Pen(), s: Point[] = [[-0.2, -0.04], [-0.16, -0.15], [0, -0.21], [0.18, -0.17], [0.4, -0.22], [0.66, -0.2], [0.86, -0.12], [ARM, 0.02], [0.94, 0.07], [0.76, 0.0], [0.5, -0.03], [0.28, 0.06], [0.14, 0.17], [0, 0.21], [-0.15, 0.15]];
  d.cut(s, [circle(0.075, 18)], 0.24, 0.46, 0xd4dadd, { bevel: 0.03, mat: M.metal, smooth: 0.8 });
  along(d, [[0.12, 0.45], [0.12, 0.52], [0.09, 0.55], [0, 0.55]], INK.graphite, { n: 6, mat: M.paint });
  // Wear pad at the tip
  d.cut([[0.84, -0.14], [ARM + 0.015, 0.02], [ARM - 0.05, 0.07], [0.8, -0.03]], [], 0.2, 0.5, YELLOW, { bevel: 0.015, mat: M.signal });
  return d.finish();
}

/** Table with three waisted rolls; its top, where the log lies, is at y = 0. Towards +z. */
function table() {
  const d = new Pen(), waist = 0.2;
  for (const s of [-1, 1]) {
    d.block(s * 1.16, -0.26, 2.42, 0.16, 0.42, 2.7, 0.03, YELLOW, { mat: M.paint });
    const x = s * 1.244, [z0, z1] = s > 0 ? [3.68, 1.16] : [1.16, 3.68];
    d.tile([[x, -0.43, z0], [x, -0.43, z1], [x, -0.09, z1], [x, -0.09, z0]], 0);
  }
  for (const z of [1.42, 2.42, 3.42]) d.at(0, -waist, z, { rz: Math.PI / 2 }, () => {
    d.turn([[0, -1.04], [0.4, -1.04], [0.42, -1.0], [0.42, -0.86], [waist + 0.02, -0.16], [waist, 0], [waist + 0.02, 0.16], [0.42, 0.86], [0.42, 1.0], [0.4, 1.04], [0, 1.04]], [DARK, DARK, DARK, STEEL, STEEL, STEEL, STEEL, DARK], { n: 36, mat: M.metal, crease: 0.35, edge: false });
    for (const y of [-0.74, -0.5, 0.5, 0.74]) for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU, r = mix(waist, 0.42, (Math.abs(y) - 0.1) / 0.8);
      d.at(Math.sin(a) * r, y, Math.cos(a) * r, { ry: a }, () => d.block(0, 0, 0.01, 0.06, 0.16, 0.06, 0.012, DARK, { mat: M.metal }));
    }
    for (const s of [-1, 1]) d.turn([[0.1, s * 1.04], [0.1, s * 1.1], [0, s * 1.1]].sort((a, b) => a[1] - b[1]) as Point[], INK.silver, { n: 16, mat: M.chrome, edge: false });
  });
  return d.finish();
}
function legs() {
  const d = new Pen();
  for (const z of [1.5, 3.36]) for (const s of [-1, 1]) {
    d.block(s * 1.16, -2.05, z, 0.3, 1.5, 0.3, 0.03, DARK, { mat: M.paint });
    d.block(s * 1.16, -2.72, z, 0.52, 0.1, 0.5, 0.02, DARK, { mat: M.paint });
    d.rod([s * 1.16, -1.4, z], [s * 1.16, -0.5, z], 0.085, INK.silver, { n: 18, mat: M.chrome });
  }
  for (const z of [1.5, 3.36]) d.block(0, -2.3, z, 2.1, 0.14, 0.14, 0.02, DARK, { mat: M.paint });
  return d.finish();
}

/** Roll that holds the log down: it rides on the log at y = 0. */
function press() {
  const d = new Pen();
  d.at(0, 0.3, 0, { rz: Math.PI / 2 }, () => {
    d.turn([[0, -0.52], [0.24, -0.52], [0.26, -0.48], [0.26, 0.48], [0.24, 0.52], [0, 0.52]], [DARK, DARK, STEEL, DARK, DARK], { n: 30, mat: M.metal });
    for (let k = 0; k < 5; k += 1) for (let i = 0; i < 12; i += 1) { const a = ((i + (k % 2) / 2) / 12) * TAU; d.at(Math.sin(a) * 0.26, -0.4 + k * 0.2, Math.cos(a) * 0.26, { ry: a }, () => d.turn([[0.028, 0], [0, 0.05]].map(([r, h]): Point => [r, h]), INK.silver, { n: 4, mat: M.chrome, edge: false })); }
  });
  for (const s of [-1, 1]) d.at(s * 0.6, 0.3, 0, { ry: Math.PI / 2 }, () => d.cut([[-0.16, -0.12], [0.16, -0.12], [0.2, 0.5], [0.12, 0.72], [-0.12, 0.72], [-0.2, 0.5]], [], -0.04, 0.04, YELLOW, { bevel: 0.012, mat: M.signal }));
  d.block(0, 1.0, 0, 1.28, 0.12, 0.3, 0.03, YELLOW, { mat: M.signal });
  d.rod([0, 1.05, 0], [0, 2.2, 0], 0.07, INK.silver, { n: 18, mat: M.chrome });
  return d.finish();
}
/** Cylinder that pushes the roll down, on its bracket. */
function ram() {
  const d = new Pen();
  d.turn([[0, 1.76], [0.15, 1.76], [0.17, 1.8], [0.17, 2.9], [0.13, 2.96], [0, 2.96]], [DARK, DARK, WHITE, DARK], { n: 28, mats: [M.paint, M.paint, M.brushed, M.paint] });
  for (const y of [1.84, 2.84]) d.turn([[0.175, y - 0.06], [0.21, y - 0.05], [0.21, y + 0.05], [0.175, y + 0.06]], DARK, { n: 28, mat: M.paint });
  d.block(0, 2.42, -0.5, 0.5, 0.5, 0.8, 0.05, 0xcfd6d9, { mat: M.paint });
  return d.finish();
}

function motor() {
  const d = new Pen();
  d.at(0, 0, 0, null, () => {
    along(d, [[0, -0.95], [0.36, -0.95], [0.46, -0.88], [0.48, -0.7], [0.48, -0.64], [0.42, -0.62], [0.42, 0.56], [0.5, 0.58], [0.5, 0.72], [0.2, 0.74], [0.2, 0.9], [0.07, 0.9], [0.07, 1.15], [0, 1.15]], [DARK, DARK, DARK, DARK, DARK, 0x3f6f8f, DARK, DARK, DARK, DARK, DARK, INK.silver], { n: 40, mats: [M.paint, M.paint, M.paint, M.paint, M.paint, M.paint, M.paint, M.paint, M.paint, M.paint, M.paint, M.chrome] });
    for (let i = 0; i < 28; i += 1) { const a = (i / 28) * TAU; if (Math.cos(a) < -0.86) continue; d.at(Math.sin(a) * 0.46, Math.cos(a) * 0.46, -0.03, { rz: -a }, () => d.block(0, 0, 0, 0.022, 0.1, 1.12, 0.006, 0x3f6f8f, { mat: M.paint })); }
    d.block(0, 0.54, -0.05, 0.34, 0.2, 0.4, 0.03, DARK, { mat: M.paint });
    d.block(0, -0.56, -0.03, 0.8, 0.1, 1.0, 0.02, DARK, { mat: M.paint });
  });
  // Belt guard up to the ring
  d.at(0, 0, 1.02, null, () => d.cut(rounded(0.6, 1.5, 0.28, 6, -0.16, 0.42), [], -0.12, 0.12, YELLOW, { bevel: 0.04, mat: M.signal }));
  return d.finish();
}

function base() {
  const d = new Pen();
  for (const s of [-1, 1]) {
    d.block(s * 1.72, -2.62, 0, 0.34, 0.08, 5.2, 0.015, DARK, { mat: M.paint, edge: true }).block(s * 1.72, -2.88, 0, 0.34, 0.08, 5.2, 0.015, DARK, { mat: M.paint, edge: true }).block(s * 1.72, -2.75, 0, 0.08, 0.24, 5.2, 0.01, DARK, { mat: M.paint });
    d.at(s * 1.72, -2.2, -0.06, { ry: Math.PI / 2 }, () => d.cut([[-0.4, -0.4], [0.4, -0.4], [0.3, 0.36], [-0.3, 0.36]], [], -0.16, 0.16, 0xcfd6d9, { bevel: 0.02, mat: M.paint }));
  }
  for (const z of [-2.3, 0, 2.3]) d.block(0, -2.75, z, 3.2, 0.2, 0.2, 0.02, DARK, { mat: M.paint });
  // Chute for the bark
  d.poly([[-1.5, -1.95, 0.9], [1.5, -1.95, 0.9], [1.1, -2.6, 0.5], [-1.1, -2.6, 0.5]].reverse() as Vec3[], STEEL, M.metal).poly([[-1.5, -1.95, -0.9], [1.5, -1.95, -0.9], [1.1, -2.6, -0.5], [-1.1, -2.6, -0.5]] as Vec3[], STEEL, M.metal);
  return d.finish();
}
function box() {
  const d = new Pen();
  d.block(0, -1.75, 0, 0.62, 2.1, 0.5, 0.05, WHITE, { mat: M.paint, edge: true });
  d.block(0, -2.84, 0, 0.7, 0.14, 0.58, 0.03, DARK, { mat: M.paint });
  d.block(0, -1.25, 0.256, 0.42, 0.34, 0.03, 0.02, BLACK, { mat: M.paint });
  d.tile([[-0.19, -1.4, 0.274], [0.19, -1.4, 0.274], [0.19, -1.1, 0.274], [-0.19, -1.1, 0.274]], 2);
  [0xd2442c, YELLOW, 0x3fae6a].forEach((c, i) => d.at(-0.14 + i * 0.14, -1.6, 0.25, { rx: Math.PI / 2 }, () => d.turn([[0.05, 0], [0.05, 0.05], [0, 0.06]], c, { n: 16, mat: M.paint, edge: false })));
  // Light column
  d.rod([0.15, -0.7, 0], [0.15, -0.35, 0], 0.03, INK.silver, { n: 10, mat: M.chrome });
  [0x3fae6a, YELLOW, 0xd2442c].forEach((c, i) => d.turn([[0.085, -0.35 + i * 0.17], [0.085, -0.2 + i * 0.17], [0, -0.2 + i * 0.17]], c, { x: 0.15, n: 20, mat: i === 0 ? M.lamp : M.paint, edge: false }));
  return d.finish();
}

/** Unit radius; scaled to the log. Bark stands a little proud and is uneven. */
function log(bark: boolean) {
  const d = new Pen(), rows: Vec3[][] = [], n = bark ? 72 : 48, long = bark ? 60 : 8;
  for (let k = 0; k <= long; k += 1) rows.push(Array.from({ length: n }, (_, i): Vec3 => {
    const a = (i / n) * TAU, z = mix(-1.5, 1.5, k / long);
    const q = bark ? 1.0 + 0.05 * Math.sin(a * 9 + Math.sin(z * 4) * 1.4) * Math.sin(a * 5 - z * 2.2) + 0.03 * Math.sin(a * 23 + z * 9) : 1;
    return [Math.cos(a) * q, Math.sin(a) * q, z];
  }));
  d.net(rows, bark ? 0x5b4636 : 0xe2bf8b, { mat: 23, round: true });
  for (const k of [0, long]) for (let i = 0; i < n; i += 1) {
    const a = rows[k][i], b = rows[k][(i + 1) % n], z = a[2];
    if (bark) { const inner = (p: Vec3): Vec3 => [p[0] * 0.92, p[1] * 0.92, z]; if (k) d.quad(inner(a), a, b, inner(b), 0x5b4636, 23); else d.quad(inner(b), b, a, inner(a), 0x5b4636, 23); } else if (k) d.tri([0, 0, z], a, b, 0xe2bf8b, 23);
    else d.tri([0, 0, z], b, a, 0xe2bf8b, 23);
  }
  return d.finish();
}
/** The face a log shows where the machine's end cuts it. */
function cap(color: number) {
  const d = new Pen();
  for (let i = 0; i < 48; i += 1) { const a = (i / 48) * TAU, b = ((i + 1) / 48) * TAU; d.tri([0, 0, 1.5], [Math.cos(a), Math.sin(a), 1.5], [Math.cos(b), Math.sin(b), 1.5], color, 23); }
  return d.finish();
}
function chip() {
  const d = new Pen();
  d.net([-1, 0, 1].map((u) => [-1, -0.33, 0.33, 1].map((v): Vec3 => [u * 0.1 + 0.02 * v, 0.045 * (1 - u * u) + 0.02 * v * v, v * 0.05])), 0x8a6a4c, { mat: M.clay });
  return d.finish();
}

const LONG = 3, GAP = 0.7, PACE = 0.62;
/** Distance from the ring at which logs begin and end. */
const cutAt = (apart: number) => 3.95 + 2.5 * smooth(0, 1, apart);
export const debarker: Exhibit = {
  yaw: -0.66, pitch: 0.24, spread: 1.62, centre: [0, -0.35, 0], middle: [0, 0.1, 0], floor: FLOOR, value: 0.62,
  pace: () => 2.1,
  build: () => ({ housing: housing(), guard: guard(), ring: ring(), arm: arm(), table: table(), legs: legs(), press: press(), ram: ram(), motor: motor(), base: base(), box: box(), wood: log(false), bark: log(true), cut: cap(0xe2bf8b), rind: cap(0x5b4636), chip: chip() }),
  stand(s: State) {
    const r = thick(s.value), turned = on(out(s, [0, 0, 1.5], 0.1, 0.9), pose(0, AXIS, 0, 0, 0, s.turn));
    // The arm, its pivot and the middle of the ring make a triangle: its angle follows from the log.
    const open = Math.acos(clamp((PIVOT ** 2 + ARM ** 2 - r ** 2) / (2 * PIVOT * ARM), -1, 1));
    const front = out(s, [0, 0, 3.2], 0, 0.9), back = out(s, [0, 0, -2.6], 0, 0.9), round = pose(0, 0, 0, Math.PI), low = pose(0, AXIS - r, 0), high = AXIS + r;
    const items = [
      { part: 'base', at: out(s, [0, -0.9, 0], 0.2, 1) }, { part: 'housing', at: out(s, [0, 0, 0]) }, { part: 'guard', at: out(s, [0, 0, 2.9], 0, 0.8) },
      { part: 'ring', at: turned }, ...Array.from({ length: 6 }, (_, i) => ({ part: 'arm', key: `arm${i}`, at: on(out(s, [0, 0, 0.75], 0.2, 1), turned, pose(Math.cos((i / 6) * TAU) * PIVOT, Math.sin((i / 6) * TAU) * PIVOT, 0, 0, 0, (i / 6) * TAU + Math.PI + open)) })),
      { part: 'table', at: on(front, low) }, { part: 'legs', at: front }, { part: 'table', key: 'table2', at: on(back, low, round) }, { part: 'legs', key: 'legs2', at: on(back, round) },
      { part: 'press', at: on(out(s, [0, 1.1, 1.2], 0, 0.8), pose(0, high, 1.3)) }, { part: 'ram', at: on(out(s, [0, 2.0, 1.2], 0, 0.8), pose(0, 0, 1.3)) },
      { part: 'motor', at: on(out(s, [2.2, 0, -1.2], 0, 0.85), pose(2.2, -1.9, -1.62)) }, { part: 'box', at: on(out(s, [-2.5, 0, -1.4], 0, 0.85), pose(-2.72, 0, 1.5)) },
    ];
    // Logs follow each other without end; the shader cuts them off at both ends of the machine.
    const end = cutAt(s.apart), step = LONG + GAP, shift = ((s.time * PACE) % step) - step * 1.5;
    const scaled = (z: number, q: number): Mat4 => { const m = pose(0, AXIS, z); m[0] = m[5] = q; return m; };
    for (let i = 0; i < 4; i += 1) {
      const z = shift + i * step - step * 0.5;
      items.push({ part: 'wood', key: `wood${i}`, at: scaled(z, r) }, { part: 'bark', key: `bark${i}`, at: scaled(z, r + 0.055) });
      if (Math.abs(end - z) < LONG / 2) items.push({ part: 'cut', at: scaled(end - 1.5, r) });
      if (Math.abs(-end - z) < LONG / 2) items.push({ part: 'cut', at: on(scaled(1.5 - end, r), pose(0, 0, 0, Math.PI)) }, { part: 'rind', at: on(scaled(1.503 - end, r + 0.05), pose(0, 0, 0, Math.PI)) });
    }
    const chips = Array.from({ length: 34 }, (_, i) => {
      const h = (k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 4375.85; return v - Math.floor(v); }, life = (s.time * 1.15 + h(1)) % 1, a = h(2) * TAU, q = life * 0.95;
      const x = Math.cos(a) * r - Math.sin(a) * q * (1.0 + h(3)), y = AXIS + Math.sin(a) * r + Math.cos(a) * q * (1.0 + h(3)) - 4.2 * q * q;
      return { part: 'chip', key: `chip${i}`, at: pose(x, y, 0.5 + q * (0.5 + h(4)), q * 9 + i, q * 7, q * 5, 0.9 + 0.9 * h(5)), hidden: s.apart > 0.02 || y < FLOOR + 0.04 };
    });
    return [...items, ...chips];
  },
  marks: [['arm', 'arm1', [0.5, 0.1, 0.5]], ['ring', 'ring', [0, 1.7, 0.1]], ['guard', 'guard', [0, AXIS + 2.1, 0.6]], ['housing', 'housing', [-1.0, 2.8, 0]], ['rolls', 'table', [1.1, 0, 3.0]], ['press', 'ram', [0, 2.96, 0]], ['motor', 'motor', [0, 0.6, 0]], ['log', 'table2', [0, 1.6, 3.2]]],
  pictures: [
    { w: 960, h: 130, draw(g, w, h) { g.fillStyle = '#ffd400'; g.fillRect(0, 0, w, h); g.fillStyle = '#171819'; for (let i = 0; i < 5; i += 1) for (const x of [20 + i * 44, w - 240 + i * 44]) { g.beginPath(); g.moveTo(x, h - 24); g.lineTo(x + 22, h - 24); g.lineTo(x + 52, 24); g.lineTo(x + 30, 24); g.fill(); } write(g, 'KEEP CLEAR', w / 2, h - 30, 96, { color: '#171819', fit: 420, align: 'center' }); } },
    { w: 800, h: 192, draw(g, w, h) { g.fillStyle = '#171819'; g.fillRect(0, 0, w, h); write(g, 'QZ—02', 30, 138, 120, { color: '#ffd400', fit: 330 }); write(g, 'RING', 400, 92, 62, { color: '#e9ecec', fit: 370 }); write(g, 'DEBARKER', 400, 146, 62, { color: '#e9ecec', fit: 370 }); } },
    { w: 256, h: 200, draw(g, w, h) { g.fillStyle = '#0c1a22'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffd400'; g.lineWidth = 7; g.beginPath(); for (let i = 0; i <= 24; i += 1) g.lineTo(18 + i * 9.2, 120 - 46 * Math.sin(i * 0.62) * Math.exp(-((i - 12) ** 2) / 90)); g.stroke(); g.fillStyle = '#7fd0e8'; for (let i = 0; i < 6; i += 1) g.fillRect(18 + i * 38, 160, 26, 14); } },
  ],
  values: (s) => ({ u_a: thick(s.value), u_b: cutAt(s.apart) }),
};
