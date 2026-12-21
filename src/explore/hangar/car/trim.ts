// What sits in and on the bodywork: glass, bright trim, lamps, grille, mirrors and
// handles. Half a car again, apart from the few things that are on one side only.
import { TAU, add, cross, lerp3, normalize, scale, sub } from '../../../scene/math';
import type { Vec3 } from '../../../scene/math';
import { M, Pen } from '../../kit/pen';
import { HEAD, LAMP_CUT, LINES, TAIL, V, at, back, middle, normal, noseCorner, off, patch, sunk, tailCorner } from './body';
import type { Kit } from './body';
import { BASE, hull } from './form';
import { CAR } from './matter';
import { Shell, even, lay, loop, onward, upto, views, wrap } from './skin';
import type { Chart, Point } from './skin';

const { side, above, front, rear } = V;
const L = LINES;
const BLACK = 0x0c0e10, RUBBER = 0x15181b, BRIGHT = 0xcfd4d8;

/** Raised moulding between two lines: `a` and `b` say where it starts and ends between them, `h` how high it stands. */
function bead(s: Shell, A: Vec3[], B: Vec3[], a: number, b: number, h: number, color: number, mat: number, base = 0) {
  const n = Math.min(A.length, B.length), steps = [0, 0.08, 0.3, 0.6, 0.9, 1];
  s.sheet(steps.map((u) => Array.from({ length: n }, (_, i) => { const p = lerp3(A[i], B[i], a + (b - a) * u); return add(p, scale(normal(A[i]), base + h * Math.sin(Math.PI * u) ** 0.6)); })), color, mat);
}
/** Two lines with the same number of points. */
const pair = (a: Vec3[], b: Vec3[], step = 0.014): [Vec3[], Vec3[]] => {
  const length = (l: Vec3[]) => l.reduce((m, p, i) => (i ? m + Math.hypot(...sub(p, l[i - 1])) : 0), 0), n = Math.round(length(a) / step);
  return [even(a, length(a) / n), even(b, length(b) / n)];
};
/** The same shape, smaller by d all round, in the flat view. */
function shrink(shape: Point[], d: number | ((p: Point) => number)): Point[] {
  const turn = shape.reduce((s, p, i) => { const q = shape[(i + 1) % shape.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) > 0 ? 1 : -1;
  return shape.map((p, i) => {
    const a = shape[(i + shape.length - 2) % shape.length], b = shape[(i + 2) % shape.length], u = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(u[0], u[1]) || 1, k = (typeof d === 'number' ? d : d(p)) * turn;
    return [p[0] - (u[1] / l) * k, p[1] + (u[0] / l) * k];
  });
}
const flat = (chart: Chart, line: Vec3[]) => line.map((p) => chart.to(p));
/** Walls down from an opening to a floor `d` below the surface. */
function well(s: Shell, outline: Vec3[], d: number, color: number, mat: number, from = 0.006) {
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length];
    if (Math.abs(p[2]) < 1e-5 && Math.abs(q[2]) < 1e-5) return;
    const out = normalize(cross(normal(p), sub(q, p)));
    s.quad([off(p, -from), off(q, -from), off(q, -d), off(p, -d)], [out, out, out, out], color, mat);
  });
}
/** A pipe with fine normals. */
export function tube(s: Shell, line: Vec3[], r: number | ((t: number) => number), color: number, mat: number, n = 10) {
  const dir = line.map((_, i) => normalize(sub(line[Math.min(line.length - 1, i + 1)], line[Math.max(0, i - 1)])));
  let u = normalize(cross(dir[0], Math.abs(dir[0][1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]));
  s.sheet(line.map((p, i) => {
    u = normalize(sub(u, scale(dir[i], u[0] * dir[i][0] + u[1] * dir[i][1] + u[2] * dir[i][2])));
    const v = cross(dir[i], u), q = typeof r === 'number' ? r : r(i / (line.length - 1));
    return Array.from({ length: n }, (_, j): Vec3 => { const a = (TAU * j) / n; return add(p, add(scale(u, Math.cos(a) * q), scale(v, Math.sin(a) * q))); });
  }), color, mat, true);
}

// ---- windows ------------------------------------------------------------------------
/** Where the doors part above the belt: the line between the black pillars of the two doors. */
export const parting = (y: number) => 1.6555 + 0.235 * (y - 1);

export function windows(k: Kit) {
  const s = k.body, g = k.glass;
  const glass = { color: 0x10181c, mat: M.glass, gap: 0, round: 0, hem: 0, size: 0.08, bend: 0.11 }, black = { color: BLACK, mat: CAR.gloss, gap: 0.002, round: 0.002, hem: 0.004, size: 0.07 };
  const under = views(sunk(0.005));
  const roofFront = at(L.screenHead, -1), roofBack = at(L.rearHead, -1), lidFront = at(L.rearFoot, -1);
  const down = (line: Vec3[], chart: Chart) => line.map((p) => chart.from(chart.to(p)));
  /** A point on the parting line, `d` behind it. */
  const part = (y: number, d = 0) => side.from([parting(y) + d, y]);

  // Side windows: one pane in each door, behind black pillars. They part between the pillars.
  const top = part(1.333), foot = part(1.012);
  k.doorPane.panel(sunk(0.005), under.side, down(loop(upto(L.pane, top), back(upto(L.paneFoot, foot))), under.side), glass);
  k.backPane.panel(sunk(0.005), under.side, down(loop(onward(L.pane, top), L.paneTip, back(onward(L.paneFoot, foot))), under.side), glass);
  // Both screens, with their black printed border
  const screens: [Vec3[], (p: Point) => number][] = [
    [loop(L.screenFoot, upto(L.gutter, roofFront), back(L.screenHead), middle(at(L.screenHead), at(L.screenFoot), above)), ([x]) => (x > 1.05 ? 0.06 : 0.034)],
    [loop(L.rearHead, upto(onward(L.gutter, roofBack), lidFront), back(L.rearFoot), middle(at(L.rearFoot), at(L.rearHead), above)), ([x]) => (x > 3.1 ? 0.075 : 0.036)],
  ];
  for (const [outline, width] of screens) {
    const low = down(outline, under.above), hole = shrink(flat(above, outline), width).map(([x, z]): Point => [x, Math.max(0, z)]);
    // The border is open along the middle, so its hole shares that edge.
    const edge = hole.filter((p) => p[1] > 0.004), rim = low.filter((p) => p[2] > 1e-5), first = rim[0], last = rim[rim.length - 1];
    g.panel(sunk(0.005), under.above, low, glass);
    const deep = views(sunk(0.009)).above, inner = even(edge.map((p) => deep.from(p)), 0.02), a = inner[0], b = inner[inner.length - 1];
    s.panel(sunk(0.009), deep, loop([[first[0], first[1], 0]], rim, [[last[0], last[1], 0]], [deep.from([b[0], 0])], back(inner), [deep.from([a[0], 0])]).map((p) => (Math.abs(p[2]) < 1e-5 ? deep.from([p[0], 0]) : p)), { ...black, gap: 0, round: 0, hem: 0 });
  }
  // Pillars, divider and the black corner that carries the mirror: all of them on the doors
  const post = (d: Shell, a: Point[], b: Point[]) => d.panel(hull, side, loop(lay(side, a), back(lay(side, b))), black);
  post(k.door, [[1.55, 1.006], [1.647, 1.327]], [[1.653, 1.011], [1.732, 1.3335]]);
  post(k.back, [[1.658, 1.011], [1.737, 1.334]], [[1.757, 1.016], [1.817, 1.337]]);
  post(k.back, [[2.312, 1.056], [2.345, 1.29]], [[2.337, 1.0595], [2.367, 1.284]]);
  k.door.panel(hull, side, loop(lay(side, [[0.622, 0.9585], [0.7, 1], [0.815, 1.062]]), lay(side, [[0.815, 1.062], [0.8, 0.972]]), lay(side, [[0.8, 0.972], [0.7, 0.9645], [0.622, 0.9585]])), black);

  // Frame: a black joint, the bright strip, rubber. Each door has its own, ending at the parting.
  const frames: [Shell, Vec3[], Vec3[]][] = [
    [k.door, upto(L.frame, part(1.362, -0.002)), upto(L.pane, part(1.333, -0.002))],
    [k.back, [...onward(L.frame, part(1.362, 0.002)), ...L.frameTip.slice(1)], [...onward(L.pane, part(1.333, 0.002)), ...L.paneTip.slice(1)]],
  ];
  for (const [d, outer, inner] of frames) {
    const [A, B] = pair(outer, inner);
    bead(d, A, B, 0.02, 0.16, 0, 0x050607, CAR.dark, -0.004);
    bead(d, A, B, 0.16, 0.62, 0.0022, BRIGHT, CAR.trim);
    bead(d, A, B, 0.62, 1.04, 0.0005, RUBBER, M.rubber, -0.001);
  }
  const belts: [Shell, Vec3[], Vec3[]][] = [
    [k.door, upto(L.belt, side.from([1.655, 0.996])), upto(L.paneFoot, part(1.012, -0.002))],
    [k.back, onward(L.belt, side.from([1.659, 0.996])), onward(L.paneFoot, part(1.012, 0.002))],
  ];
  for (const [d, outer, inner] of belts) {
    const [C, D] = pair(outer, inner);
    bead(d, C, D, 0.1, 0.6, 0.003, BRIGHT, CAR.trim);
    bead(d, C, D, 0.6, 1.05, 0.002, RUBBER, M.rubber, -0.001);
  }
  // Gutter along the roof
  s.strip(L.gutter.map((p) => off([p[0], p[1], p[2] - 0.004], -0.0015)), L.gutter.map((p) => off([p[0], p[1], p[2] + 0.004], -0.0015)), normal, BLACK, M.rubber);

  // Where the wipers rest: black plastic between bonnet and glass
  const floor = views(sunk(0.012)).above, cowl = loop(L.bonnetRear, lay(above, [[0.43, 0.776], [0.5, 0.785], [0.6, 0.79]]), lay(above, [[0.6, 0.79], [0.6, 0.735]]), back(L.screenFoot), middle(at(L.screenFoot), at(L.bonnetRear), above));
  s.panel(sunk(0.012), floor, down(cowl, floor), { color: RUBBER, mat: M.rubber, gap: 0, round: 0, hem: 0, size: 0.08 });
  // Glass roof
  const moon: Point[] = [[1.3, 0], [1.3, 0.34], [1.312, 0.372], [1.345, 0.388], [1.55, 0.386], [1.74, 0.38], [1.772, 0.362], [1.784, 0.33], [1.784, 0]];
  const lid = lay(above, moon.slice(0, 3)).concat(lay(above, moon.slice(2, 4)), lay(above, moon.slice(3, 6)), lay(above, moon.slice(5, 8)), lay(above, moon.slice(7)));
  const high = sunk(-0.0015), roof = views(high).above;
  s.panel(high, roof, down(loop(lid, middle(at(lid, -1), at(lid), above)), roof), { ...black, size: 0.09 });
  s.line(lid, 0.6);
}

// ---- lamps --------------------------------------------------------------------------
export function lamps(k: Kit) {
  const s = k.body, g = k.glass;
  const lens = { gap: 0.001, round: 0.005, hem: 0, size: 0.035, mat: M.glass };
  const deep = (d: number) => views(sunk(d));
  // Head lamp: black bucket, a lit ring that is open at the top, two projectors
  const nose = noseCorner(hull), bowl = noseCorner(sunk(0.055)), eye = loop(HEAD.top, HEAD.foot);
  well(s, eye, 0.055, 0x16191d, CAR.gloss);
  s.panel(sunk(0.055), bowl, eye.map((p) => bowl.from(bowl.to(p))), { color: 0x14171b, mat: CAR.gloss, gap: 0, round: 0, hem: 0, size: 0.05 });
  g.panel(hull, nose, eye, { ...lens, color: 0xffffff });
  const ring = lay(deep(0.02).front, [[0.628, 0.7], [0.632, 0.672], [0.65, 0.648], [0.688, 0.634], [0.728, 0.64], [0.757, 0.662], [0.772, 0.7], [0.774, 0.717]], 0.006);
  tube(s, ring, 0.0062, 0xffffff, CAR.head);
  // A thin line of light runs back to the tip.
  tube(s, lay(deep(0.016).side, [[-0.53, 0.722], [-0.47, 0.7285], [-0.4, 0.7335], [-0.345, 0.7355]], 0.01), 0.0026, 0xdfe6ea, CAR.head, 6);
  for (const [z, y, r] of [[0.702, 0.684, 0.027], [0.585, 0.643, 0.02]] as const) {
    const p = deep(0.03).front.from([z, y]), n = normalize([-0.94, -0.02, 0.3] as Vec3);
    tube(s, [add(p, scale(n, -0.02)), add(p, scale(n, 0.004))], r * 1.18, 0x30363c, M.chrome, 20);
    s.sheet(Array.from({ length: 6 }, (_, i) => { const a = (i / 5) * (Math.PI / 2), u = normalize(cross([0, 1, 0], n)), v = cross(n, u); return Array.from({ length: 20 }, (_, j): Vec3 => { const t = (TAU * j) / 20; return add(p, add(scale(n, Math.sin(a) * r * 0.5), scale(add(scale(u, Math.cos(t)), scale(v, Math.sin(t))), Math.cos(a) * r + 1e-5))); }); }), 0xbcd0dc, CAR.eye, true);
  }

  // Tail lamp: two rings open at the top under a dark red lens; light lines run to the tip.
  // The lid's edge cuts across it: the inner ring, its part of the lens and of the housing open with the lid.
  const corner = tailCorner(hull), pit = tailCorner(sunk(0.04)), cut = upto(onward(L.lidSide, LAMP_CUT.top), LAMP_CUT.foot);
  const halves: [Shell, Shell, Vec3[]][] = [
    [s, g, loop(upto(TAIL.top, LAMP_CUT.top), cut, onward(TAIL.foot, LAMP_CUT.foot))],
    [k.lid, k.lens, loop(onward(TAIL.top, LAMP_CUT.top), upto(TAIL.foot, LAMP_CUT.foot), back(cut))],
  ];
  for (const [d, glass, drop] of halves) {
    well(d, drop, 0.04, 0x19090a, CAR.gloss);
    d.panel(sunk(0.04), pit, drop.map((p) => pit.from(pit.to(p))), { color: 0x1d0a0b, mat: CAR.gloss, gap: 0, round: 0, hem: 0, size: 0.05 });
    glass.panel(hull, corner, drop, { ...lens, color: 0x9c0a10 });
  }
  const in1 = deep(0.013).rear, in2 = deep(0.03).rear;
  for (const [z, y, r] of [[0.511, 0.921, 0.0475], [0.676, 0.919, 0.052]]) {
    const arc = (chart: Chart, q: number, open: number) => Array.from({ length: 33 }, (_, i) => { const a = Math.PI / 2 + open + ((TAU - 2 * open) * i) / 32; return chart.from([z + Math.cos(a) * q, y + Math.sin(a) * q]); });
    const d = z < 0.6 ? k.lid : s;
    tube(d, arc(in1, r, 0.55), 0.0056, 0xff2a1c, CAR.tail);
    const a = arc(in1, r * 0.8, 0), b = arc(in2, r * 0.62, 0);
    d.sheet([a, b], 0x2a2d31, M.chrome);
  }
  for (const [y, from] of [[0.94, 3.22], [0.922, 3.25], [0.904, 3.29]] as const) tube(s, lay(deep(0.016).side, [[3.34, y - 0.004], [(3.34 + from) / 2, y], [from, y + 0.004]], 0.012), 0.0024, 0xd8241a, CAR.tail, 6);
  s.line(upto(onward(L.lidSide, rear.from([0.6108, 0.9752])), rear.from([0.5693, 0.8502])).map((p) => off(p, 0.001)), 0.7);
}

// ---- face and tail --------------------------------------------------------------------
export function face(k: Kit) {
  const s = k.body, d = k.fill, lid = new Pen();
  const nose = noseCorner(hull);
  // The bright wing: from the middle up the side of the grille, then out under the lamp
  const tip = at(L.wingIn), lampLow = at(L.wingOut), foot = upto(onward(HEAD.foot, tip), lampLow);
  const proud = sunk(-0.003), up = noseCorner(proud), wing = loop(back(L.wingIn), foot, L.wingOut, middle(at(L.wingOut, -1), at(L.wingIn, -1), nose));
  s.panel(proud, up, wing.map((p) => up.from(up.to(p))), { color: BRIGHT, mat: CAR.trim, gap: 0.003, round: 0.0065, hem: 0.012, size: 0.03, fine: 0.005 });

  // Grille: a dark box with rows of small wings
  const mouth = loop(L.grilleTop, upto(onward(HEAD.foot, at(L.grilleTop, -1)), tip), L.wingIn, middle(at(L.wingIn, -1), at(L.grilleTop), nose)), cave = noseCorner(sunk(0.07));
  well(s, mouth, 0.07, BLACK, CAR.gloss);
  s.panel(sunk(0.07), cave, mouth.map((p) => cave.from(cave.to(p))), { color: 0x060708, mat: CAR.dark, gap: 0, round: 0, hem: 0, size: 0.08 });
  const shape = flat(front, mouth), holds = (z: number, y: number) => { let odd = false; for (let i = 0, j = shape.length - 1; i < shape.length; j = i, i += 1) { const a = shape[i], b = shape[j]; if (a[1] > y !== b[1] > y && z < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd; } return odd; };
  const grid = views(sunk(0.022)).front, cell = 0.054, row = 0.0168;
  for (let j = 0; j < 24; j += 1) for (let i = -1; i < 11; i += 1) {
    const y = 0.352 + j * row, z = (i + (j % 2 ? 0.5 : 0)) * cell, a = z - cell * 0.45, b = z + cell * 0.45;
    // Two blades per wing, dipped in the middle; only the half on this side
    for (const [u, v, p, q] of [[a, z, 0.0035, -0.0035], [z, b, -0.0035, 0.0035]]) {
      const z0 = Math.max(0, u), z1 = Math.max(0, v);
      if (z1 - z0 < 0.004 || !holds(z0 + 0.003, y) || !holds(z1 + 0.003, y) || !holds((z0 + z1) / 2, y + 0.006) || !holds((z0 + z1) / 2, y - 0.006)) continue;
      const h = (t: number) => y + p + ((q - p) * (t - u)) / (v - u), P = (t: number, o: number, x: number): Vec3 => { const w = grid.from([t, h(t)]); return [w[0] + x, w[1] + o, w[2]]; };
      s.quad([P(z0, -0.0024, 0), P(z1, -0.0024, 0), P(z1, 0.0024, 0.004), P(z0, 0.0024, 0.004)], Array(4).fill(normalize([-0.95, 0.3, 0.1] as Vec3)), 0x1a1d21, CAR.gloss);
      s.quad([P(z0, 0.0024, 0.004), P(z1, 0.0024, 0.004), P(z1, 0.0024, 0.026), P(z0, 0.0024, 0.026)], Array(4).fill([0, 1, 0] as Vec3), 0x0c0e10, CAR.dark);
    }
  }

  // Lower intake with two blades and a bright edge at each end
  const gulp = loop(onward(L.wingOut, at(L.ventTop)), middle(at(L.wingOut, -1), at(L.ventFoot, -1), nose), back(L.ventFoot), back(L.ventTop)), hole = noseCorner(sunk(0.1));
  well(s, gulp, 0.1, BLACK, M.rubber);
  s.panel(sunk(0.1), hole, gulp.map((p) => hole.from(hole.to(p))), { color: 0x070809, mat: CAR.dark, gap: 0, round: 0, hem: 0, size: 0.1 });
  const bay = views(sunk(0.03)).front;
  tube(s, lay(bay, [[0, 0.3], [0.3, 0.302], [0.52, 0.308], [0.62, 0.312]], 0.03), 0.0055, 0x1b1e22, CAR.gloss, 8);
  tube(s, lay(views(sunk(0.012)).front, [[0.545, 0.352], [0.575, 0.322], [0.605, 0.303], [0.65, 0.2935], [0.74, 0.291], [0.815, 0.29]], 0.012), (t) => 0.0035 + 0.0035 * Math.sin(Math.PI * Math.min(1, t * 1.4)), BRIGHT, CAR.trim, 8);

  // Badge: a dark disc in a bright ring with three stars on it, one large between two small: no maker's
  // mark, and not a cluster of six either, which is another maker's. The one at the back is on the lid.
  const star = (x: number, y: number, size: number): Point[] =>
    Array.from({ length: 4 }, (_, k) => {
      // From one point of the star to the next, on a curve drawn in towards the middle.
      const a = (TAU * k) / 4 + Math.PI / 2, b = a + TAU / 4, tip = [Math.cos(a) * size, Math.sin(a) * size], next = [Math.cos(b) * size, Math.sin(b) * size], pull = 0.14;
      return Array.from({ length: 6 }, (_, i): Point => {
        const t = i / 6, u = 1 - t, mid = [(tip[0] + next[0]) * pull, (tip[1] + next[1]) * pull];
        return [x + u * u * tip[0] + 2 * u * t * mid[0] + t * t * next[0], y + u * u * tip[1] + 2 * u * t * mid[1] + t * t * next[1]];
      });
    }).flat();
  const badge = (d: Pen, x: number, y: number, way: number, r: number, tilt: number) => d.at(x, y, 0, { ry: way * (Math.PI / 2), rx: 0 }, () => {
    d.at(0, 0, 0, { rx: tilt }, () => {
      d.at(0, 0, 0, { rx: Math.PI / 2 }, () => d.turn([[0, 0.006], [r * 0.82, 0.006]], 0x16191d, { mat: CAR.gloss, n: 48, edge: false }));
      d.pipe(Array.from({ length: 48 }, (_, i): Vec3 => { const a = (TAU * i) / 48; return [Math.cos(a) * r, Math.sin(a) * r * 0.82, 0.004]; }), 0.0062, BRIGHT, { mat: M.chrome, closed: true, n: 8 });
      // The car is drawn as two mirrored halves: the large star stands on the middle, the small one comes twice.
      for (const [sx, sy, size] of [[0, -0.06, 0.52], [0.47, 0.3, 0.19]]) d.cut(star(sx * r, sy * r, size * r), [], 0.0055, 0.0088, BRIGHT, { mat: CAR.alloy, bevel: 0.0009, edge: false });
    });
  });
  const b0 = grid.from([0, 0.597]);
  badge(d, b0[0] - 0.012, 0.597, -1, 0.066, 0.06);
  const b1 = rear.from([0, 0.918]);
  badge(lid, b1[0] + 0.004, 0.918, 1, 0.054, 0.03);
  k.lid.take(lid.finish());

  // Tail: reflectors, a thin bright line, the plate, the black apron and two pipes
  const red = views(sunk(-0.0012)).rear;
  s.panel(sunk(-0.0012), red, loop(lay(red, [[0.565, 0.4485], [0.7, 0.446], [0.79, 0.4425]]), lay(red, [[0.79, 0.4425], [0.8, 0.43], [0.79, 0.415], [0.765, 0.407]]), lay(red, [[0.765, 0.407], [0.68, 0.4055], [0.592, 0.406]]), lay(red, [[0.592, 0.406], [0.565, 0.4485]])), { color: 0x8e0c12, mat: CAR.gloss, gap: 0, round: 0.003, hem: 0.003, size: 0.04 });
  tube(s, [...lay(views(sunk(-0.001)).rear, [[0, 0.457], [0.3, 0.4565], [0.56, 0.4535], [0.7, 0.4505], [0.78, 0.447]], 0.02), ...lay(views(sunk(-0.001)).side, [[3.5, 0.4465], [3.4, 0.4485]], 0.02)], 0.0022, BRIGHT, CAR.trim, 6);
  const apron = wrap(sunk(0.012), BASE, 1, 1), edge = L.tailFootLine, low = edge.map((p): Vec3 => apron.from([apron.to(p)[0], Math.min(apron.to(p)[1] - 0.012, 0.215)]));
  s.strip(edge.map((p) => off(p, -0.012)), low, normal, RUBBER, M.rubber);
  for (const x of [0.57]) {
    d.at(3.5, 0.293, x, { ry: Math.PI / 2 }, () => {
      d.at(0, 0, 0, { rx: Math.PI / 2 }, () => d.turn([[0.033, 0.195], [0.0355, 0.2], [0.039, 0.197], [0.039, 0.02]], BRIGHT, { mat: M.chrome, n: 36, edge: false }).turn([[0.0005, 0.05], [0.033, 0.05], [0.033, 0.195]], 0x0a0b0c, { mat: M.rubber, n: 36, edge: false }));
    });
  }
}

// ---- below and beside -------------------------------------------------------------------
export function rest(k: Kit) {
  const s = k.body, d = k.fill;
  // Black sill
  const sill = loop(lay(side, [[0.3691, 0.2786], [0.562, 0.284], [1.57, 0.296], [2.225, 0.304], [2.3437, 0.2982]]), lay(side, [[2.3437, 0.2982], [2.352, 0.232]]), lay(side, [[2.352, 0.232], [1.5, 0.218], [0.386, 0.204]]), lay(side, [[0.386, 0.204], [0.3691, 0.2786]]));
  s.panel(sunk(0.006), views(sunk(0.006)).side, sill.map((p) => views(sunk(0.006)).side.from([p[0], p[1]])), { color: RUBBER, mat: M.rubber, gap: 0.001, round: 0.004, hem: 0.01, size: 0.09 });
  // Wheel houses and the floor
  for (const [x, r] of [[0, 0.392], [BASE, 0.403]]) {
    const rows = [0.48, 0.872].map((z) => Array.from({ length: 33 }, (_, i): Vec3 => { const a = -0.2 + ((Math.PI + 0.4) * i) / 32; return [x + Math.cos(a) * r, 0.325 + Math.sin(a) * r, z]; }));
    s.sheet(rows, 0x0b0c0e, CAR.dark);
    for (let i = 1; i < 33; i += 1) s.quad([[x, 0.325, 0.48], rows[0][i - 1], rows[0][i], [x, 0.325, 0.48]], Array(4).fill([0, 0, 1] as Vec3), 0x090a0b, CAR.dark);
  }
  d.quad([-0.72, 0.2, 0], [3.5, 0.24, 0], [3.5, 0.24, 0.5], [-0.72, 0.2, 0.5], 0x0a0b0c, CAR.dark);
  d.quad([0.36, 0.21, 0.45], [2.36, 0.22, 0.45], [2.36, 0.235, 0.86], [0.36, 0.21, 0.86], 0x0a0b0c, CAR.dark);

  // Mirror: a shell in the car's colour, swept back, on a black foot. It stands on the front door.
  const m = k.door;
  const shell = (k: number, t0: number, t1: number, n: number) => Array.from({ length: n + 1 }, (_, i) => {
    const t = t0 + ((t1 - t0) * i) / n, q = Math.sqrt(Math.max(1e-6, 1 - (1 - t) ** 2.3)) * k * (1 - 0.06 * t * t);
    return Array.from({ length: 36 }, (_, j): Vec3 => {
      const a = (TAU * j) / 36, c = Math.cos(a), sn = Math.sin(a), e = 0.74, z = Math.sign(c) * Math.abs(c) ** e, y = Math.sign(sn) * Math.abs(sn) ** e;
      const Z = 0.1 * q * z, Y = 0.062 * q * y * (1 - 0.22 * z);
      return [0.846 + 0.185 * t + 0.34 * Math.max(0, Z + 0.06) ** 1.35 * 1.6 * (1 - 0.3 * t), 1.036 + Y + 0.06 * Z, 0.916 + Z];
    });
  });
  m.sheet(shell(1, 0, 1, 14), 0xffffff, CAR.paint, true, true);
  const rim = shell(1, 1, 1, 1)[0], inside = rim.map((p): Vec3 => [p[0] - 0.012, 1.036 + (p[1] - 1.036) * 0.9, 0.916 + (p[2] - 0.916) * 0.93]);
  m.sheet([rim, inside], BLACK, CAR.gloss, true);
  for (let j = 0; j < 36; j += 1) m.quad([[0.985, 1.036, 0.916], inside[j], inside[(j + 1) % 36], [0.985, 1.036, 0.916]], Array(4).fill(normalize([1, 0.02, -0.12] as Vec3)), 0x6a747c, M.chrome);
  m.sheet(Array.from({ length: 5 }, (_, i) => { const t = i / 4, c: Vec3 = [0.872 + 0.05 * t, 0.937 + 0.052 * t, 0.806 + 0.082 * t]; return Array.from({ length: 16 }, (_, j): Vec3 => { const a = (TAU * j) / 16; return [c[0] + Math.cos(a) * (0.052 + 0.012 * t), c[1] + Math.sin(a) * 0.02, c[2] + Math.sin(a) * 0.016]; }); }), BLACK, CAR.gloss, true);

  // Door handles: slim grips over hollows in the doors
  for (const [h, a, b] of [[k.door, [1.315, 0.8325], [1.56, 0.8505]], [k.back, [2.252, 0.866], [2.497, 0.8835]]] as [Shell, Point, Point][]) {
    h.sheet(Array.from({ length: 19 }, (_, i) => {
      const t = i / 18, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, p = side.from([x, y]), w = Math.sin(Math.PI * Math.min(1, Math.max(0, 0.04 + t * 0.92))) ** 0.55, lift = 0.026 * w;
      return Array.from({ length: 14 }, (_, j): Vec3 => { const q = (TAU * j) / 14; return [x, y + Math.sin(q) * 0.0135 * w, Math.max(p[2], flush(x, y)) + lift * 0.62 + Math.cos(q) * 0.0085 * w - 0.004]; });
    }), 0xffffff, CAR.paint, true, true);
  }
}
/** The door's surface without the hollow behind the handle. */
const flush = (x: number, y: number) => Math.max(side.from([x - 0.13, y])[2], side.from([x + 0.13, y])[2]);

/** Parts that are on one side only: number plate, fuel flap, wipers, aerial. */
export function single(s: Shell, d: Pen, plate: { picture: number; mat: number }) {
  const foot = rear.from([0, 0.48]), head = rear.from([0, 0.62]), lean = Math.atan2(foot[0] - head[0], head[1] - foot[1]);
  d.at((foot[0] + head[0]) / 2 + 0.006, (foot[1] + head[1]) / 2, 0, { ry: Math.PI / 2, rx: -lean }, () => {
    d.block(0, 0, 0, 0.305, 0.152, 0.004, 0.0015, 0xd7dcdf, { mat: M.paint });
    d.tile([[-0.15, -0.074, 0.0026], [0.15, -0.074, 0.0026], [0.15, 0.074, 0.0026], [-0.15, 0.074, 0.0026]], plate.picture, plate.mat);
    for (const x of [-0.1, 0.1]) d.at(x, 0.064, 0.003, { rx: Math.PI / 2 }, () => d.bolts(0, 0, 1, 0.0045, 0x8c979f));
  });
  const flap = patch(side, Array.from({ length: 40 }, (_, i): Point => { const a = (TAU * i) / 40; return [2.846 + Math.cos(a) * 0.083, 0.917 + Math.sin(a) * 0.083]; }), 0.012);
  s.strip([...flap, flap[0]].map((p) => off(p, 0.0006)), [...flap, flap[0]].map((p, i, all) => { const c = side.from([2.846, 0.917]), q = normalize(sub(all[i], c)); return off(add(p, scale(q, 0.0034)), 0.0006); }), normal, 0x050607, CAR.dark);
  s.line([...flap, flap[0]], 0.6);
  for (const [from, to] of [[[0.425, 0.42], [0.52, -0.2]], [[0.43, -0.16], [0.545, -0.68]]] as [Point, Point][]) {
    const z = (t: number) => from[1] + (to[1] - from[1]) * t, x = (t: number) => from[0] + (to[0] - from[0]) * t, put = (t: number, h: number) => { const p = above.from([x(t), Math.abs(z(t))]), n = normal(p); return [p[0] + n[0] * h, p[1] + n[1] * h, z(t)] as Vec3; };
    d.pipe(Array.from({ length: 13 }, (_, i) => put(i / 12, 0.012)), (t) => 0.0065 - 0.003 * t, 0x101214, { mat: M.rubber, n: 6 });
    d.pipe(Array.from({ length: 13 }, (_, i) => put(0.14 + (i / 12) * 0.95, 0.004)), 0.0035, 0x0a0b0c, { mat: M.rubber, n: 5 });
  }
  // Aerial on the roof
  s.sheet(Array.from({ length: 13 }, (_, i) => { const t = i / 12, x = 2.395 + 0.15 * t, p = above.from([x, 0]), h = 0.047 * Math.sin(Math.PI * Math.min(1, t * 0.62 + 0.0)) ** 1.1 * (t > 0.86 ? Math.sqrt(Math.max(0, 1 - ((t - 0.86) / 0.14) ** 2)) : 1), w = 0.026 * Math.sin(Math.PI * (0.06 + t * 0.8)) ** 0.6; return Array.from({ length: 13 }, (_, j): Vec3 => { const a = (Math.PI * j) / 12; return [x + 0.02 * Math.sin(a) * t, p[1] - 0.002 + h * Math.sin(a) ** 0.8, Math.cos(a) * w]; }); }), 0xffffff, CAR.paint, false, true);
}
