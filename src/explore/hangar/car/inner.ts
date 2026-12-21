// What one sees once something is open: the edges and linings of the doors, the hood and the lid,
// the frames they close against, the pillar between the doors and the trunk behind the seats.
// Half a car, like the body. None of it shows while everything is shut.
import { cross, dot, lerp3, normalize, scale, sub } from '../../../scene/math';
import type { Vec3 } from '../../../scene/math';
import { M, Pen } from '../../kit/pen';
import { LAMP_CUT, LINES, OUTLINE, V, folded, normal, off, sunk } from './body';
import type { Kit } from './body';
import { BASE, hull } from './form';
import type { Field } from './form';
import { CAR } from './matter';
import { Shell, lay, onward, upto, views } from './skin';
import type { Point } from './skin';
import { parting } from './trim';

const L = LINES, { side, above } = V;
const PAINT = 0xffffff, LINING = 0x121417, SEAL = 0x15181b, FELT = 0x2a2e33, CARPET = 0x1b1d21;
const paint = { color: PAINT, mat: CAR.paint, gap: 0, round: 0, hem: 0 };

/** Walls along a line on the surface, from d0 to d1 under it, facing towards a point or away from it. */
function walls(s: Shell, line: Vec3[], d0: number, d1: number, color: number, mat: number, centre: Vec3, toward: boolean) {
  for (let i = 1; i < line.length; i += 1) {
    const p = line[i - 1], q = line[i];
    // Along the middle the other half carries on.
    if (Math.abs(p[2]) < 1e-5 && Math.abs(q[2]) < 1e-5) continue;
    let n = normalize(cross(normal(p), sub(q, p)));
    if (dot(n, sub(centre, lerp3(p, q, 0.5))) > 0 !== toward) n = scale(n, -1);
    s.quad([off(p, -d0), off(q, -d0), off(q, -d1), off(p, -d1)], [n, n, n, n], color, mat);
  }
}
const closed = (line: Vec3[]) => [...line, line[0]];
/** x of a line drawn in the side view, at height y. */
const across = (line: Vec3[], y: number) => line.reduce((m, p) => (Math.abs(p[1] - y) < Math.abs(m[1] - y) ? p : m))[0];
/** The middle of the pillar between the doors: the doors' seam below the belt, their parting above it. */
const pillar = (y: number) => (y < 0.99 ? across(L.doorMiddle, y) : parting(y));
const ramp = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- doors ---------------------------------------------------------------------------
interface Leaf {
  s: Shell;
  outline: Vec3[];
  /** How far in the lining lies, as a share of its deepest, at a point of the side view. */
  bulge: (x: number, y: number) => number;
  arm: [number, number];
}
/** A door's edge all round, a ledge under the window and a lining that swells in towards the seats. */
function leaf({ s, outline, bulge, arm }: Leaf) {
  const middle = side.from([(Math.min(...outline.map((p) => p[0])) + Math.max(...outline.map((p) => p[0]))) / 2, 0.62]);
  const ring = closed(outline);
  for (let i = 1; i < ring.length; i += 1) {
    const p = ring[i - 1], q = ring[i], ledge = p[1] > 0.94 && q[1] > 0.94 && Math.abs(q[0] - p[0]) > Math.abs(q[1] - p[1]);
    walls(s, [p, q], ledge ? 0 : 0.008, 0.03, ledge ? LINING : PAINT, ledge ? CAR.hide : CAR.paint, middle, false);
  }
  const deep: Field = (x, y, z) => hull(x, y, z) + 0.03 + 0.055 * bulge(x, y), chart = views(deep).side;
  s.panel(deep, chart, outline.map((p) => chart.from([p[0], p[1]])), { color: LINING, mat: CAR.hide, gap: 0, round: 0, hem: 0, size: 0.06 });
  // An armrest and a pull, standing out of the lining
  const pen = new Pen(), [x0, x1] = arm, y = 0.665, z = side.from([(x0 + x1) / 2, y])[2] - 0.085;
  pen.block((x0 + x1) / 2, y, z - 0.035, x1 - x0, 0.055, 0.075, 0.02, 0x23262a, { mat: CAR.hide });
  pen.block(x0 - 0.05, 0.83, z - 0.004, 0.08, 0.018, 0.016, 0.006, 0xaab1b6, { mat: M.chrome });
  s.take(pen.finish());
}

/** The pillar between the doors: a post behind both of them, painted where it meets them. */
function post(s: Shell) {
  const ys = [0.3, 0.37, 0.43, 0.5, 0.58, 0.66, 0.74, 0.82, 0.88, 0.94, 0.982, 1.05, 1.15, 1.25, 1.33, 1.355];
  const edge = (d: number) => ys.map((y): Point => [pillar(y) + d, y]);
  // Its face, and the lining behind it: the skin moved in along its normal, since by the glass
  // a surface moved in as a whole would no longer be there.
  const face = (d: number) => ys.map((y) => [-0.03, -0.015, 0, 0.015, 0.03].map((e) => off(side.from([pillar(y) + e, y]), -d)));
  s.sheet(face(0.033), PAINT, CAR.paint);
  s.sheet(face(0.1), LINING, CAR.hide, false, true);
  for (const [d, ahead] of [[-0.03, 0.9], [0.03, 2.2]]) {
    const line = lay(side, edge(d), 0.02), toward = side.from([ahead, 0.62]);
    // Painted where the doors close over it; above the belt one would see it through the glass.
    walls(s, line.filter((p) => p[1] <= 1.0), 0.033, 0.1, PAINT, CAR.paint, toward, true);
    walls(s, line.filter((p) => p[1] >= 0.98), 0.033, 0.1, LINING, CAR.hide, toward, true);
  }
}

/** The frames the doors close against: painted below the belt, a black seal above it. */
function frames(s: Shell) {
  const nearX = (line: Vec3[], x: number) => line.reduce((m, p) => (Math.abs(p[0] - x) < Math.abs(m[0] - x) ? p : m));
  const front = side.from([1.0, 0.62]), rear = side.from([2.05, 0.66]);
  const lower = (line: Vec3[], centre: Vec3) => walls(s, line, 0.016, 0.1, PAINT, CAR.paint, centre, true);
  const upper = (line: Vec3[], centre: Vec3) => walls(s, line, 0.016, 0.1, SEAL, M.rubber, centre, true);
  lower(L.doorFront, front);
  lower(upto(L.doorFoot, nearX(L.doorFoot, pillar(0.3) - 0.03)), front);
  upper([L.doorFront[0], L.frame[0]], front);
  upper(upto(L.frame, nearX(L.frame, pillar(1.36) - 0.03)), front);
  lower(onward(L.doorFoot, nearX(L.doorFoot, pillar(0.3) + 0.03)), rear);
  lower(L.doorRear.filter((p) => p[1] < 1.07), rear);
  upper(L.frameTip, rear);
  upper(onward(L.frame, nearX(L.frame, pillar(1.36) + 0.03)), rear);
}

// ---- hood and lid ------------------------------------------------------------------------
/** A flat outline, smaller by d all round. */
function inset(shape: Point[], d: number): Point[] {
  const turn = shape.reduce((s, p, i) => { const q = shape[(i + 1) % shape.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) > 0 ? 1 : -1;
  return shape.map((p, i) => {
    const a = shape[(i + shape.length - 2) % shape.length], b = shape[(i + 2) % shape.length], u = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(u[0], u[1]) || 1;
    return [p[0] - (u[1] / l) * d * turn, p[1] + (u[0] / l) * d * turn];
  });
}

function bonnet(s: Shell) {
  const centre = above.from([-0.2, 0.35]);
  walls(s, [...L.bonnetRear, ...L.bonnetSide.slice(1)], 0.006, 0.028, PAINT, CAR.paint, centre, false);
  // The underside: painted steel with a felt pad in it
  const under = views(sunk(0.028)).above, from = s.mark;
  s.panel(sunk(0.028), under, OUTLINE.bonnet.map((p) => under.from([p[0], p[2]])), { ...paint, size: 0.07 });
  s.turnOver(from);
  const felt = views(sunk(0.032)).above, flat = OUTLINE.bonnet.map((p): Point => [p[0], p[2]]);
  const pad = inset(flat, 0.075).map(([x, z], i): Point => [x, flat[i][1] < 1e-5 ? 0 : z]);
  s.panel(sunk(0.032), felt, pad.map((p) => felt.from(p)), { color: FELT, mat: CAR.hide, gap: 0, round: 0, hem: 0, size: 0.08 });
}

/** The lid's edge in three runs: across the front, along the sides and down the tail, and the low edge under the lamps. */
const lidEdge = () => ({ front: L.rearFoot, sides: [...onward(L.gutter, L.rearFoot[L.rearFoot.length - 1]), ...upto(L.lidSide, LAMP_CUT.top)], low: onward(L.lidSide, LAMP_CUT.foot) });
function lid(s: Shell) {
  const centre: Vec3 = [3.42, 0.98, 0.3], { front, sides, low } = lidEdge();
  for (const line of [front, sides, low]) walls(s, line, 0.006, 0.028, PAINT, CAR.paint, centre, false);
  const under = folded(sunk(0.028)), from = s.mark;
  s.panel(sunk(0.028), under, OUTLINE.lid.map((p) => under.from(under.to(p))), { ...paint, size: 0.05, fine: 0.008, bend: 0.09 });
  s.turnOver(from);
  // The gooseneck hinge: from the hinge line down into the trunk and up under the lid. It turns with the lid.
  const neck: [number, number][] = [[3.26, 1.075], [3.262, 1.02], [3.28, 0.965], [3.32, 0.93], [3.37, 0.925], [3.415, 0.95], [3.445, 0.995], [3.46, 1.04]];
  bar(s, neck.map(([x, y]): Vec3 => [x, y, 0.48]), 0.011, PAINT, CAR.paint);
}

/** A round bar along a line in a plane of constant z, its normals outward. */
function bar(s: Shell, line: Vec3[], r: number, color: number, mat: number, n = 8) {
  const rings = line.map((p, i) => {
    const [tx, ty] = normalize(sub(line[Math.min(i + 1, line.length - 1)], line[Math.max(i - 1, 0)]));
    return Array.from({ length: n + 1 }, (_, j): [Vec3, Vec3] => {
      const a = (j / n) * 2 * Math.PI, d: Vec3 = [-ty * Math.cos(a), tx * Math.cos(a), Math.sin(a)];
      return [[p[0] + d[0] * r, p[1] + d[1] * r, p[2] + d[2] * r], d];
    });
  });
  for (let i = 1; i < rings.length; i += 1) for (let j = 0; j < n; j += 1) {
    const q = [rings[i - 1][j], rings[i - 1][j + 1], rings[i][j + 1], rings[i][j]];
    s.quad(q.map((v) => v[0]), q.map((v) => v[1]), color, mat);
  }
}

/** What the hood and the lid close against. */
function rims(s: Shell) {
  const hood = above.from([-0.2, 0.35]);
  walls(s, L.bonnetSide, 0.016, 0.05, PAINT, CAR.paint, hood, true);
  walls(s, L.bonnetRear, 0.014, 0.06, SEAL, M.rubber, hood, true);
  const trunk: Vec3 = [3.42, 0.98, 0.3], { front, sides, low } = lidEdge();
  walls(s, front, 0.016, 0.07, SEAL, M.rubber, trunk, true);
  walls(s, sides, 0.016, 0.07, PAINT, CAR.paint, trunk, true);
  walls(s, upto(onward(L.lidSide, LAMP_CUT.top), LAMP_CUT.foot), 0.04, 0.07, PAINT, CAR.paint, trunk, true);
  walls(s, low, 0.016, 0.07, PAINT, CAR.paint, trunk, true);
}

/** The trunk behind the rear seats, lined with carpet. Shown only while the lid is open. */
export function boot(): Pen {
  const d = new Pen(), c = CARPET, mat = CAR.hide;
  d.quad([3.0, 0.45, 0], [3.58, 0.45, 0], [3.58, 0.45, 0.5], [3.0, 0.45, 0.5], c, mat);
  d.quad([3.58, 0.45, 0], [3.58, 0.66, 0], [3.58, 0.66, 0.46], [3.58, 0.45, 0.5], c, mat);
  d.quad([3.0, 0.45, 0.5], [3.58, 0.45, 0.5], [3.58, 0.66, 0.46], [3.4, 0.98, 0.54], c, mat).quad([3.0, 0.45, 0.5], [3.4, 0.98, 0.54], [3.0, 0.98, 0.54], [3.0, 0.45, 0.5], c, mat);
  d.quad([3.0, 0.45, 0], [3.0, 0.45, 0.5], [3.0, 0.98, 0.54], [3.0, 0.98, 0], 0x15171a, mat);
  // The wheel arch stands into it, round over the wheel: from the seat back down to the floor
  const a0 = Math.asin((3.0 - BASE) / 0.46), a1 = Math.acos((0.45 - 0.33) / 0.46);
  const arch = Array.from({ length: 9 }, (_, i): [number, number] => {
    const a = a0 + ((a1 - a0) * i) / 8;
    return [BASE + 0.46 * Math.sin(a), 0.33 + 0.46 * Math.cos(a)];
  });
  for (let i = 1; i < arch.length; i += 1) {
    const [[x0, y0], [x1, y1]] = [arch[i - 1], arch[i]];
    d.quad([x0, y0, 0.42], [x1, y1, 0.42], [x1, y1, 0.53], [x0, y0, 0.53], c, mat);
  }
  d.poly([[3.0, 0.45, 0.42], ...arch.map(([x, y]): Vec3 => [x, y, 0.42])], c, mat);
  return d;
}

/** Everything above, for half a car. */
export function inner(k: Kit) {
  leaf({ s: k.door, outline: OUTLINE.door, bulge: (x, y) => ramp(0.58, 0.68, x) * ramp(1.53, 1.43, x) * ramp(0.31, 0.4, y) * ramp(0.95, 0.86, y), arm: [1.0, 1.42] });
  leaf({ s: k.back, outline: OUTLINE.back, bulge: (x, y) => ramp(1.62, 1.72, x) * ramp(2.205 + (y - 0.305) * 0.554, 2.105 + (y - 0.305) * 0.554, x) * ramp(0.32, 0.41, y) * ramp(0.99, 0.9, y), arm: [1.82, 2.08] });
  post(k.body);
  frames(k.body);
  bonnet(k.bonnet);
  lid(k.lid);
  rims(k.body);
}
