// What lies under the hood of the 2.5 T: the engine under its cover, the turbocharger behind it
// and what the owner looks after, each where the owner's manual draws it, the shapes simpler.
// Drawn whole, not as a half: the bay is not the same on both sides. The car's left (+z) is the
// driver's side. Shown only while the hood is open.
import { TAU, cross, dot, normalize, sub } from '../../../scene/math';
import type { Vec3 } from '../../../scene/math';
import { M, Pen } from '../../kit/pen';
import type { Point } from '../../kit/pen';
import { LINES, off } from './body';
import { CAR } from './matter';
import { UNDER } from './open';

const PAINT = 0xffffff, FLOOR = 0x0b0c0e, BLACK = 0x141619, COVER = 0x1e2125, CAST = 0x8b9196, ALLOY = 0xc3c8cc, RUBBER = 0x15171a, TANK = 0xd9d5c6;
/** The shelves over the front wheels, the floor under the engine, and where the cover over the radiator begins. */
const SHELF = 0.73, LOW = 0.27, FRONT = -0.56;

/** A face of four corners, its normal turned towards `seen`, the side one looks at it from. */
function plate(d: Pen, p: Vec3[], seen: Vec3, color: number, mat: number) {
  let n = normalize(cross(sub(p[1], p[0]), sub(p[3], p[0])));
  if (dot(n, sub(seen, p[0])) < 0) n = [-n[0], -n[1], -n[2]];
  return d.soft(p, [n, n, n, n], color, mat);
}

/** The body round the engine: walls down from under the hood's edges, shelves over the wheels, a floor and the bulkhead. */
function well(d: Pen) {
  const seen: Vec3 = [-0.15, 1.4, 0], paint = (p: Vec3[]) => plate(d, p, seen, PAINT, CAR.paint);
  for (const w of [1, -1]) {
    const edge = LINES.bonnetSide.filter((p) => p[0] > FRONT).map((p): Vec3 => { const q = off(p, -0.05); return [q[0], q[1], q[2] * w]; });
    // Towards the nose the hood's edge falls below the shelves, and they with it.
    const shelf = (p: Vec3) => Math.min(SHELF, p[1] - 0.005), out = (p: Vec3, y: number): Vec3 => [p[0], y, p[2] + 0.02 * w], wall = (p: Vec3, y: number): Vec3 => [p[0], y, 0.5 * w];
    for (let i = 1; i < edge.length; i += 1) {
      const a = edge[i - 1], b = edge[i];
      paint([out(a, a[1]), out(b, b[1]), out(b, shelf(b)), out(a, shelf(a))]);
      paint([out(a, shelf(a)), out(b, shelf(b)), wall(b, shelf(b)), wall(a, shelf(a))]);
      paint([wall(a, shelf(a)), wall(b, shelf(b)), wall(b, LOW), wall(a, LOW)]);
    }
    // The tower the strut stands in, with its three bolts and the nut in the middle
    d.turn([[0.085, SHELF - 0.01], [0.085, 0.775], [0.078, 0.79], [0.055, 0.8], [0.03, 0.802], [0, 0.802]], PAINT, { x: 0.04, z: 0.62 * w, mat: CAR.paint, n: 28 });
    d.at(0.04, 0.802, 0.62 * w, null, () => d.bolts(0.045, 0, 3, 0.008, 0x6b7379, 0.4).turn([[0.016, 0], [0.016, 0.012], [0.012, 0.016], [0, 0.016]], 0x2a2e33, { n: 8, mat: M.chrome, edge: false }));
  }
  // The bulkhead behind the engine, down from the seal under the hood's back edge
  const rear = [...LINES.bonnetRear].reverse().map((p) => off(p, -0.06)).concat(LINES.bonnetRear.slice(1).map((p) => { const q = off(p, -0.06); return [q[0], q[1], -q[2]] as Vec3; }));
  for (let i = 1; i < rear.length; i += 1) paint([rear[i - 1], rear[i], [rear[i][0], LOW, rear[i][2]], [rear[i - 1][0], LOW, rear[i - 1][2]]]);
  plate(d, [[FRONT, LOW, -0.5], [0.3, LOW, -0.5], [0.3, LOW, 0.5], [FRONT, LOW, 0.5]], seen, FLOOR, CAR.dark);
  // In front: the radiator, under a black cover that runs out under the hood's edge, with the latch in it
  const nose = LINES.bonnetSide.filter((p) => p[0] <= FRONT).map((p): Point => { const q = off(p, -0.03); return [q[0], q[2]]; });
  d.flat([...nose, ...[...nose].reverse().map(([x, z]): Point => [x, -z])], [], 0.703, BLACK, { mat: CAR.hide });
  d.block(-0.535, 0.49, 0, 0.04, 0.38, 1.12, 0.01, 0x1a1d20, { mat: CAR.dark });
  d.pipe([[-0.7, 0.703, -0.03], [-0.7, 0.725, -0.02], [-0.7, 0.725, 0.02], [-0.7, 0.703, 0.03]], 0.004, 0xb8bfc4, { mat: M.chrome, n: 6 });
}

/** A housing of the turbocharger: a snail round the shaft, which lies along z. `way` is the end it faces, `spin` which way the snail winds. */
function snail(d: Pen, at: Vec3, way: number, spin: number, r: number, color: number, mat: number) {
  d.at(at[0], at[1], at[2], { rx: (way * Math.PI) / 2 }, () => {
    d.turn([[0, -0.028], [r * 0.75, -0.028], [r * 0.95, -0.016], [r, 0], [r * 0.94, 0.018], [r * 0.6, 0.026], [r * 0.45, 0.026]], color, { mat, n: 32 });
    const n = 34, spiral = Array.from({ length: n }, (_, i): Vec3 => { const a = spin * (Math.PI * 0.25 + (i / (n - 1)) * Math.PI * 1.7), q = r * (0.86 + 0.26 * (i / (n - 1))); return [Math.sin(a) * q, 0.004, Math.cos(a) * q]; });
    const end = spiral[n - 1], go = normalize(sub(end, spiral[n - 2]));
    d.pipe([...spiral, [end[0] + go[0] * r * 0.8, 0.004, end[2] + go[2] * r * 0.8]], (t) => r * (0.16 + 0.2 * Math.min(1, t * 1.15)), color, { mat, n: 12 });
  });
}

/** Behind the engine: air comes in at the end towards the driver's side, through the compressor in bright aluminium; the exhaust drives the turbine in cast iron, under a brushed shield. */
function turbo(d: Pen) {
  const [x, top, z] = UNDER.turbo, y = top - 0.097, along = { rx: Math.PI / 2 };
  snail(d, [x, y, z + 0.06], 1, -1, 0.068, ALLOY, CAR.alloy);
  d.at(x, y, z + 0.09, along, () => d.turn([[0.03, 0], [0.034, 0.004], [0.034, 0.03], [0.03, 0.034]], ALLOY, { mat: CAR.alloy, n: 24 }));
  d.at(x, y, z, along, () => d.turn([[0.034, -0.03], [0.04, -0.02], [0.04, 0.02], [0.034, 0.03]], 0x5d646a, { mat: CAR.trim, n: 20 }));
  snail(d, [x, y, z - 0.055], -1, 1, 0.055, 0x51463f, CAR.dark);
  const shield = { mat: M.brushed, n: 18, arc: Math.PI * 1.1, phase: Math.PI * 0.45 };
  d.at(x, y, z - 0.055, along, () => d.turn([[0.088, -0.045], [0.093, -0.035], [0.093, 0.035], [0.088, 0.045]], 0xb6bcc1, shield));
  for (let i = -3; i <= 3; i += 1) d.at(x, y, z - 0.055 + i * 0.011, along, () => d.turn([[0.094, -0.002], [0.097, 0], [0.094, 0.002]], 0xc9ced2, { ...shield, edge: false }));
}

/** The engine and what sits on it and round it. */
function engine(d: Pen) {
  // The block in cast aluminium, under a low black cover with a plate in the middle and ribs towards both ends
  d.block(-0.14, 0.55, -0.14, 0.3, 0.38, 0.54, 0.03, CAST, { mat: M.clay });
  d.block(-0.155, 0.8, -0.15, 0.3, 0.06, 0.52, 0.028, COVER, { mat: CAR.hide, k: 3 });
  d.block(-0.16, 0.836, -0.15, 0.2, 0.014, 0.3, 0.006, 0x2a2e33, { mat: CAR.hide, edge: true });
  for (const from of [-0.37, 0.014]) for (let i = 0; i < 5; i += 1) d.block(-0.155, 0.831, from + i * 0.014, 0.2, 0.006, 0.006, 0.002, 0x2a2e33, { mat: CAR.hide, edge: false });
  // Oil filler cap with a yellow ring, and the dipstick's yellow loop
  const [fx, ftop, fz] = UNDER.filler;
  d.turn([[0.03, 0.835], [0.03, ftop - 0.004], [0.026, ftop], [0, ftop]], 0x111316, { x: fx, z: fz, mat: CAR.hide, n: 24 });
  d.turn([[0.031, ftop - 0.012], [0.032, ftop - 0.008]], 0xf2c200, { x: fx, z: fz, mat: CAR.hide, n: 24, edge: false });
  const [sx, stop, sz] = UNDER.dipstick;
  d.pipe(Array.from({ length: 15 }, (_, i): Vec3 => { const a = Math.PI * 0.07 + (i / 14) * TAU * 0.86; return [sx, stop - 0.0185 + Math.cos(a) * 0.014, sz + Math.sin(a) * 0.016]; }), 0.0045, 0xf2a900, { mat: CAR.hide, n: 6 });
  // Cooling system cap, on the outlet at the gearbox's end of the head
  const [cx, ctop, cz] = UNDER.cooling;
  d.turn([[0.018, 0.68], [0.018, ctop - 0.016], [0.027, ctop - 0.014], [0.027, ctop - 0.003], [0.023, ctop], [0, ctop]], [0x4c5258, 0x4c5258, 0x15171a], { x: cx, z: cz, mats: [CAR.trim, CAR.trim, CAR.hide], n: 20 });
  // Upper radiator hose, and the gearbox under the battery
  d.pipe([[-0.53, 0.62, -0.36], [-0.44, 0.65, -0.36], [-0.36, 0.63, -0.33], [-0.31, 0.6, -0.3]], 0.022, RUBBER, { mat: M.rubber, n: 10 });
  d.block(-0.08, 0.42, 0.3, 0.34, 0.24, 0.3, 0.04, 0x6c7277, { mat: M.clay });
  turbo(d);
}

/** Air box at the front on the driver's side, and the ribbed duct from it back to the turbocharger. */
function air(d: Pen) {
  d.block(-0.37, 0.59, 0.34, 0.26, 0.18, 0.28, 0.03, 0x1a1c1f, { mat: CAR.hide, k: 3, edge: true });
  for (const s of [-1, 1]) d.block(-0.37 + s * 0.1, 0.64, 0.48, 0.03, 0.03, 0.01, 0.004, 0x0e0f11, { mat: CAR.hide, edge: false });
  const [x, top, z] = UNDER.turbo, inlet: Vec3 = [x, top - 0.097, z + 0.12];
  const path: Vec3[] = [[-0.3, 0.655, 0.3], [-0.22, 0.712, 0.288], [-0.1, 0.733, 0.278], [0.02, 0.733, 0.27], [0.095, 0.715, 0.255], [x, inlet[1] + 0.02, inlet[2] + 0.05], inlet];
  // Through every point, bending smoothly (Catmull-Rom)
  const line: Vec3[] = [];
  for (let i = 1; i < path.length; i += 1) for (let k = 0; k < 24; k += 1) {
    const t = k / 24, a = path[Math.max(0, i - 2)], b = path[i - 1], c = path[i], e = path[Math.min(path.length - 1, i + 1)];
    const p = (j: number) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t * t * t);
    line.push([p(0), p(1), p(2)]);
  }
  line.push(inlet);
  d.pipe(line, (t) => 0.036 + 0.005 * Math.max(0, Math.cos(t * TAU * 26)) ** 2, RUBBER, { mat: M.rubber, n: 14 });
}

/** What the owner looks after: battery, fuses, brake fluid, coolant and washer fluid. */
function service(d: Pen) {
  const [bx, btop, bz] = UNDER.battery;
  d.block(bx, btop - 0.105, bz, 0.24, 0.17, 0.17, 0.012, 0x24272b, { mat: CAR.hide, edge: true });
  d.block(bx, btop - 0.02, bz, 0.235, 0.004, 0.165, 0.002, 0x1b1e21, { mat: CAR.hide, edge: false });
  d.block(bx + 0.06, btop - 0.012, bz - 0.05, 0.04, 0.024, 0.035, 0.006, 0xd8262c, { mat: CAR.hide });
  d.block(bx - 0.08, btop - 0.012, bz - 0.05, 0.03, 0.02, 0.03, 0.005, 0x2d3136, { mat: CAR.hide });
  d.pipe([[bx + 0.06, btop - 0.005, bz - 0.05], [bx + 0.1, btop - 0.01, bz - 0.08], [bx + 0.13, btop - 0.06, bz - 0.09]], 0.007, 0xd8262c, { mat: M.rubber, n: 6 });
  const [fx, ftop, fz] = UNDER.fuses;
  d.block(fx, ftop - 0.05, fz, 0.16, 0.1, 0.1, 0.012, 0x16181b, { mat: CAR.hide, edge: true });
  d.block(fx - 0.05, ftop - 0.004, fz, 0.024, 0.008, 0.06, 0.003, 0x24282c, { mat: CAR.hide, edge: false });
  // Brake fluid: a pale tank on the master cylinder, which stands out of the booster on the bulkhead in front of the driver
  const [kx, ktop, kz] = UNDER.brake, across = { rz: Math.PI / 2 };
  d.at(kx + 0.06, ktop - 0.17, kz, across, () => d.turn([[0.11, -0.045], [0.11, 0.045], [0.098, 0.055], [0, 0.055]], 0x1a1c1f, { mat: CAR.hide, n: 32 }));
  d.at(kx - 0.02, ktop - 0.115, kz, across, () => d.turn([[0.026, -0.08], [0.026, 0.06]], 0x9aa1a6, { mat: CAR.alloy, n: 16 }));
  d.block(kx, ktop - 0.05, kz, 0.11, 0.055, 0.075, 0.014, TANK, { mat: CAR.hide });
  d.turn([[0.018, ktop - 0.024], [0.022, ktop - 0.022], [0.022, ktop - 0.004], [0.018, ktop], [0, ktop]], 0x101214, { x: kx, z: kz, mat: CAR.hide, n: 18 });
  // Coolant: a pale tank in front of the tower on the other side, its cap on top
  const [cx, ctop, cz] = UNDER.coolant;
  d.block(cx, (SHELF + ctop - 0.02) / 2, cz, 0.15, ctop - 0.02 - SHELF, 0.1, 0.018, TANK, { mat: CAR.hide });
  d.turn([[0.022, ctop - 0.024], [0.026, ctop - 0.02], [0.026, ctop - 0.004], [0.022, ctop], [0, ctop]], 0x101214, { x: cx, z: cz, mat: CAR.hide, n: 18 });
  // Washer fluid: a blue cap on the filler neck at the front corner
  const [wx, wtop, wz] = UNDER.washer;
  d.pipe([[wx, 0.6, wz], [wx, wtop - 0.016, wz]], 0.018, 0x111214, { mat: M.rubber, n: 12 });
  d.turn([[0.025, wtop - 0.018], [0.025, wtop - 0.004], [0.021, wtop], [0, wtop]], 0x1f6fd1, { x: wx, z: wz, mat: CAR.hide, n: 20 });
}

export function bay(): Pen {
  const d = new Pen();
  well(d);
  engine(d);
  air(d);
  service(d);
  return d;
}
