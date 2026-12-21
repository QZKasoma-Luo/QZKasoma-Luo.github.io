// The bodywork: every seam as a line laid on the surface, and the panels between
// them. Half a car; the other half is the same one in a mirror. Seams were read off
// a dimension drawing and photographs, so they sit where they do on a real Mazda3.
import { add, scale } from '../../../scene/math';
import type { Vec3 } from '../../../scene/math';
import { BASE, hull, slope } from './form';
import type { Field } from './form';
import { Shell, ball, even, fold, lay, loop, onward, roll, through, upto, views, wrap } from './skin';
import type { Chart, Point } from './skin';
import { CAR } from './matter';
import type { Pen } from '../../kit/pen';

/** The surface moved in by d. */
export const sunk = (d: number): Field => (x, y, z) => hull(x, y, z) + d;
export const V = views(hull);
const { side, above, front, rear } = V;

// ---- seams --------------------------------------------------------------------
const bonnetSide = lay(above, [[0.43, 0.776], [0.3, 0.787], [0.2, 0.79], [0, 0.786], [-0.2, 0.785], [-0.4, 0.779], [-0.5, 0.757], [-0.55, 0.715], [-0.6, 0.665], [-0.65, 0.61], [-0.7, 0.55], [-0.748, 0.48], [-0.783, 0.4], [-0.804, 0.2], [-0.812, 0]]);
const bonnetRear = lay(above, [[0.24, 0], [0.25, 0.2], [0.27, 0.4], [0.31, 0.55], [0.36, 0.66], [0.43, 0.776]]);
/** Edge of the roof and of both screens, from the foot of the front pillar to the lid. */
const gutter = lay(above, [[0.6, 0.735], [0.7, 0.715], [0.8, 0.695], [0.9, 0.675], [1, 0.655], [1.1, 0.635], [1.2, 0.615], [1.4, 0.578], [1.6, 0.555], [1.8, 0.545], [2, 0.54], [2.2, 0.54], [2.4, 0.547], [2.6, 0.557], [2.8, 0.572], [3, 0.595], [3.2, 0.617], [3.35, 0.63], [3.5, 0.625], [3.514, 0.6242]]);
const screenFoot = lay(above, [[0.385, 0], [0.4, 0.3], [0.45, 0.5], [0.5, 0.62], [0.545, 0.69], [0.6, 0.735]]);
const screenHead = lay(above, [[1.15, 0], [1.162, 0.3], [1.18, 0.45], [1.2, 0.54], [1.225, 0.6095]]);
const rearHead = lay(above, [[2.72, 0], [2.7, 0.3], [2.685, 0.45], [2.66, 0.5613]]);
const rearFoot = lay(above, [[3.25, 0], [3.235, 0.3], [3.215, 0.5], [3.195, 0.6165]]);
const lidSide = lay(rear, [[0.6222, 1.018], [0.612, 0.98], [0.597, 0.93], [0.576, 0.87], [0.555, 0.82], [0.53, 0.775], [0.5, 0.733], [0.47, 0.712], [0.43, 0.704], [0.3, 0.7], [0, 0.7]]);

const doorFront = lay(side, [[0.577, 0.957], [0.545, 0.91], [0.53, 0.87], [0.522, 0.8], [0.522, 0.7], [0.527, 0.6], [0.533, 0.5], [0.54, 0.4], [0.548, 0.33], [0.562, 0.285]]);
const doorMiddle = lay(side, [[1.657, 0.982], [1.64, 0.94], [1.615, 0.88], [1.605, 0.82], [1.603, 0.74], [1.6, 0.66], [1.593, 0.58], [1.58, 0.5], [1.567, 0.43], [1.553, 0.37], [1.57, 0.297]]);
const doorRear = lay(side, [[2.645, 1.063], [2.62, 1], [2.585, 0.93], [2.55, 0.86], [2.5, 0.76], [2.44, 0.66], [2.38, 0.56], [2.32, 0.46], [2.27, 0.375], [2.225, 0.305]]);
const belt = lay(side, [[0.577, 0.957], [0.8, 0.959], [1, 0.97], [1.45, 0.988], [1.657, 0.996], [2, 1.016], [2.2, 1.032], [2.4, 1.053], [2.645, 1.076]]);
const doorFoot = lay(side, [[0.562, 0.285], [1.57, 0.297], [2.225, 0.305]]);
/** Outer edge of the door frames; the tip at the back is sharp. */
const frame = lay(side, [[0.6, 0.965], [0.65, 0.998], [0.7, 1.032], [0.8, 1.087], [0.9, 1.14], [1, 1.19], [1.1, 1.24], [1.2, 1.28], [1.3, 1.31], [1.4, 1.332], [1.6, 1.355], [1.8, 1.367], [2, 1.363], [2.2, 1.347], [2.3, 1.328], [2.4, 1.305], [2.5, 1.277], [2.6, 1.243], [2.68, 1.207], [2.706, 1.185]]);
const frameTip = lay(side, [[2.706, 1.185], [2.708, 1.165], [2.698, 1.138], [2.68, 1.11], [2.645, 1.063]]);
const pane = lay(side, [[0.62, 0.958], [0.7, 1], [0.8, 1.055], [0.9, 1.11], [1, 1.157], [1.1, 1.205], [1.2, 1.244], [1.3, 1.275], [1.4, 1.297], [1.6, 1.325], [1.8, 1.337], [2, 1.335], [2.2, 1.317], [2.3, 1.299], [2.4, 1.275], [2.5, 1.247], [2.6, 1.213], [2.648, 1.192]]);
const paneTip = lay(side, [[2.648, 1.192], [2.66, 1.178], [2.65, 1.152], [2.625, 1.115], [2.6, 1.084]]);
const paneFoot = lay(side, [[0.62, 0.958], [0.8, 0.972], [1, 0.984], [1.45, 1.003], [2, 1.027], [2.2, 1.043], [2.4, 1.066], [2.6, 1.084]]);

const ring = (x: number, r: number, from: number, to: number) => lay(side, Array.from({ length: 41 }, (_, i): Point => { const a = from + ((to - from) * i) / 40; return [x + Math.cos(a) * r, 0.325 + Math.sin(a) * r]; }));
const at = (line: Vec3[], k: 0 | -1 = 0) => line[k ? line.length - 1 : 0];

const lampTail = { x: 2.95, r: 0.383 };
const [tailA, tailB] = [Math.acos((2.95 - BASE) / lampTail.r), Math.acos((2.976 - BASE) / lampTail.r)];
const archRear = ring(BASE, lampTail.r, Math.PI + 0.07, tailA);
const archRearEnd = ring(BASE, lampTail.r, tailA, tailB);
const archBumper = ring(BASE, lampTail.r, tailB, -0.17);
const archFrontBumper = ring(0, 0.372, 2.426, Math.PI + 0.262);
const archFront = ring(0, 0.372, -0.125, 2.426);
const bumperGap = lay(side, [[3.195, 0.902], [3.16, 0.842], [3.1, 0.748], [3.045, 0.664], [3.01, 0.631], [2.976, 0.6139]]);
const wingGap = lay(side, [[-0.42, 0.676], [-0.39, 0.633], [-0.36, 0.602], [-0.33, 0.584], [-0.2811, 0.5687]]);
const join = (a: Vec3, b: Vec3, chart: Chart) => through(chart, [a, b]);
/** Along the middle of the car, exactly. */
const middle = (a: Vec3, b: Vec3, chart: Chart) => join([a[0], a[1], 0], [b[0], b[1], 0], chart).map((p): Vec3 => [p[0], p[1], 0]);

// ---- lamps ----------------------------------------------------------------------
const S = (x: number, y: number) => side.from([x, y]), F = (z: number, y: number) => front.from([z, y]), R = (z: number, y: number) => rear.from([z, y]);
/** Charts that look straight at the corners, where the lamps wrap round. */
export const tailCorner = (f: Field) => ball(f, [2.9, 0.82, 0.16], [0.66, 0.06, 0.75], 0.72);
export const noseCorner = (f: Field) => wrap(f, 0, -1, 0.95);
const tailTop = through(tailCorner(hull), [S(3.135, 0.955), S(3.152, 0.9615), S(3.2, 0.966), S(3.3, 0.972), S(3.4, 0.975), R(0.62, 0.976), R(0.5, 0.97), R(0.4, 0.9605), R(0.35, 0.953), R(0.325, 0.94)], 0.01);
const tailFoot = through(tailCorner(hull), [R(0.325, 0.94), R(0.337, 0.922), R(0.37, 0.89), R(0.41, 0.8665), R(0.47, 0.857), R(0.56, 0.851), R(0.65, 0.8485), S(3.42, 0.8565), S(3.33, 0.8705), S(3.25, 0.888), S(3.195, 0.902), S(3.155, 0.9265), S(3.135, 0.955)], 0.01);
export const TAIL = { top: tailTop, foot: tailFoot };
const headTop = through(noseCorner(hull), [S(-0.31, 0.7425), S(-0.35, 0.7485), S(-0.4, 0.7475), S(-0.5, 0.737), S(-0.6, 0.7195), F(0.65, 0.7025), F(0.56, 0.682), F(0.5, 0.667), F(0.452, 0.654)], 0.01);
const headFoot = through(noseCorner(hull), [F(0.452, 0.654), F(0.5, 0.64), F(0.55, 0.6145), F(0.6, 0.5985), F(0.66, 0.5965), F(0.73, 0.603), S(-0.6, 0.613), S(-0.5, 0.64), S(-0.45, 0.6605), S(-0.42, 0.676), S(-0.37, 0.7035), S(-0.33, 0.73), S(-0.31, 0.7425)], 0.01);
export const HEAD = { top: headTop, foot: headFoot };

// ---- the face ---------------------------------------------------------------------
const grilleTop = lay(front, [[0, 0.69], [0.2, 0.686], [0.35, 0.679], [0.41, 0.6675], [0.452, 0.654]]);
/** The bright wing under the grille: inner and outer edge. */
const wingIn = lay(front, [[0.478, 0.6465], [0.512, 0.62], [0.532, 0.585], [0.52, 0.55], [0.48, 0.49], [0.43, 0.435], [0.37, 0.402], [0.3, 0.384], [0.2, 0.369], [0, 0.35]]);
const wingOut = through(noseCorner(hull), [S(-0.42, 0.676), S(-0.45, 0.653), S(-0.5, 0.628), S(-0.6, 0.5995), F(0.73, 0.588), F(0.66, 0.574), F(0.605, 0.5595), F(0.565, 0.539), F(0.54, 0.51), F(0.5, 0.46), F(0.45, 0.411), F(0.4, 0.381), F(0.35, 0.364), F(0.3, 0.3545), F(0.2, 0.343), F(0, 0.327)], 0.01);
const ventTop = lay(front, [[0.452, 0.4125], [0.48, 0.385], [0.515, 0.375], [0.6, 0.364], [0.7, 0.349], [0.78, 0.3315], [0.815, 0.312], [0.832, 0.285], [0.826, 0.266]]);
const ventFoot = lay(front, [[0.826, 0.266], [0.78, 0.262], [0.6, 0.266], [0.3, 0.27], [0, 0.272]]);
const lipFoot = lay(front, [[0, 0.232], [0.3, 0.231], [0.45, 0.229], [0.6, 0.219], [0.72, 0.207], [0.8, 0.2], [0.856, 0.21]]);
const tailFootLine = [...lay(side, [[3.1025, 0.26], [3.2, 0.277], [3.3, 0.286], [3.36, 0.294]]), ...lay(rear, [[0.72, 0.308], [0.68, 0.322], [0.65, 0.35], [0.62, 0.3735], [0.57, 0.386], [0.3, 0.387], [0, 0.387]])];

export const LINES = { bonnetSide, bonnetRear, gutter, screenFoot, screenHead, rearHead, rearFoot, lidSide, doorFront, doorMiddle, doorRear, belt, doorFoot, frame, frameTip, pane, paneTip, paneFoot, archFront, archRear, bumperGap, wingGap, grilleTop, wingIn, wingOut, ventTop, ventFoot, lipFoot, tailFootLine };

const back = <T>(line: T[]) => [...line].reverse();
/** A rounded shape on the surface, seen in one of the views. */
export const patch = (chart: Chart, shape: Point[], step = 0.01) => lay(chart, [...shape, shape[0]], step).slice(0, -1);

// ---- what opens ---------------------------------------------------------------------
const lidFront = at(rearFoot, -1), beltSplit = side.from([1.657, 0.996]);
/** Where the lid's edge crosses the tail lamp: the lid takes the inner part of it. */
export const LAMP_CUT = { top: rear.from([0.6108, 0.9752]), foot: rear.from([0.5693, 0.8502]) };
/** The boot lid, seen from a line across the car: it bends from the deck down to the tail. */
export const folded = (f: Field) => fold(f, 3.33, 0.86, 0.3);
/** The outline of every piece that opens, on the surface. */
export const OUTLINE = {
  door: loop(doorFront, upto(doorFoot, at(doorMiddle, -1)), back(doorMiddle), back(upto(belt, beltSplit))),
  back: loop(doorMiddle, onward(doorFoot, at(doorMiddle, -1)), back(doorRear), back(onward(belt, beltSplit))),
  bonnet: loop(bonnetRear, bonnetSide, middle(at(bonnetSide, -1), at(bonnetRear), above)),
  lid: loop(rearFoot, onward(gutter, lidFront), upto(lidSide, LAMP_CUT.top), onward(tailTop, LAMP_CUT.top), upto(tailFoot, LAMP_CUT.foot), onward(lidSide, LAMP_CUT.foot), middle(at(lidSide, -1), at(rearFoot), folded(hull))),
};

/** The body, and the four pieces that open: each a mesh of its own, since each moves on its own. */
export interface Pieces { body: Shell; door: Shell; back: Shell; bonnet: Shell; lid: Shell }
/** All of half a car: the pieces, what the pen draws on the body, and glass for the body, each door and the lid's lamp. */
export interface Kit extends Pieces { fill: Pen; glass: Shell; doorPane: Shell; backPane: Shell; lens: Shell }

/** Half of everything that is painted. */
export function skin(k: Pieces) {
  const s = k.body, paint = { color: 0xffffff, mat: CAR.paint };
  const gutterAt = (x: number) => above.from([x, gutter.reduce((m, p) => (Math.abs(p[0] - x) < Math.abs(m[0] - x) ? p : m))[2]]);
  const roofFront = at(screenHead, -1), roofBack = at(rearHead, -1), seam = gutterAt(2.95), { top: inTop, foot: inFoot } = LAMP_CUT;

  k.bonnet.panel(hull, above, OUTLINE.bonnet, { ...paint, size: 0.06 });
  s.panel(hull, above, loop(screenHead, upto(onward(gutter, roofFront), roofBack), back(rearHead), middle(at(rearHead), at(screenHead), above)), { ...paint, size: 0.07 });
  // Boot lid, around its part of the lamp
  k.lid.panel(hull, folded(hull), OUTLINE.lid, { ...paint, size: 0.05, fine: 0.007, bend: 0.07 });

  const ahead = roll(hull, 0.45, 0.35, 0.5), lampOut = side.from([-0.5, 0.737]), bonnetOut = above.from([-0.515, 0.748]);
  const brow = ball(hull, [-0.42, 0.38, 0.12], [-0.62, 0.7, 0.2], 0.5), nose = wrap(hull, 0, -1, 0.95);
  const notch = join(bonnetOut, lampOut, brow), wingFoot = lay(side, [[0.562, 0.285], [0.46, 0.281], [0.3691, 0.2786]]);
  s.panel(hull, brow, loop(onward(bonnetSide, bonnetOut), middle(at(bonnetSide, -1), at(grilleTop), brow), grilleTop, back(onward(headTop, lampOut)), back(notch)), { ...paint, size: 0.045, fine: 0.008 });
  const lampLow = at(wingGap);
  s.panel(hull, ahead, loop(upto(bonnetSide, bonnetOut), notch, back(upto(headTop, lampOut)), back(onward(headFoot, lampLow)), wingGap, back(archFront), back(wingFoot), back(doorFront), join(at(doorFront), at(bonnetSide), above)), { ...paint, size: 0.05, hem: 0.014 });
  s.panel(hull, nose, loop(wingGap, archFrontBumper, back(lipFoot), middle(at(lipFoot), at(ventFoot, -1), nose), back(ventFoot), back(ventTop), back(upto(wingOut, at(ventTop)))), { ...paint, size: 0.045, hem: 0.016 });

  k.door.panel(hull, side, OUTLINE.door, { ...paint, size: 0.05 });
  k.back.panel(hull, side, OUTLINE.back, { ...paint, size: 0.05 });

  // Side frame: front pillar, roof rail, rear pillar and quarter in one piece, joined behind the wheel without a gap
  const blind = (a: Vec3, b: Vec3) => Math.abs(a[0] - 2.95) < 2e-4 && Math.abs(b[0] - 2.95) < 2e-4;
  const along = roll(hull, 0.62, 0.15, 0.7), corner = ball(hull, [2.86, 0.66, 0.22], [0.52, 0.3, 0.75], 0.62);
  const arch = side.from([2.95, 0.325 + Math.sin(tailA) * lampTail.r]), cross = even(Array.from({ length: 60 }, (_, i) => { const q = along.to(seam), p = along.to(arch); return along.from([2.95, p[1] + ((q[1] - p[1]) * i) / 59]); }), 0.012);
  s.panel(hull, along, loop(frame, frameTip, doorRear, lay(side, [[2.225, 0.305], [2.3437, 0.2982]]), archRear, cross, back(upto(gutter, seam)), join(at(gutter), at(frame), along)), { ...paint, size: 0.05, hem: 0.012, blind });
  const gapTop = at(bumperGap);
  s.panel(hull, corner, loop(cross, upto(onward(gutter, seam), at(gutter, -1)), upto(lidSide, inTop), back(upto(tailTop, inTop)), back(onward(tailFoot, gapTop)), bumperGap, back(archRearEnd)), { ...paint, size: 0.045, hem: 0.012, blind });
  const tail = wrap(hull, BASE, 1, 1);
  s.panel(hull, tail, loop(onward(lidSide, inFoot), middle(at(lidSide, -1), at(tailFootLine, -1), tail), back(tailFootLine), back(archBumper), back(bumperGap), back(upto(onward(tailFoot, inFoot), gapTop))), { ...paint, size: 0.045, fine: 0.008, hem: 0.016, bend: 0.07 });

  // Every seam as one thin line, so it holds when the car is small. The body keeps the lines round
  // what opens; the one between the doors goes with the front door, as nothing is left there.
  const ink = (line: Vec3[], alpha = 0.62) => s.line(line, alpha);
  [bonnetSide, bonnetRear, doorFront, doorRear, doorFoot, bumperGap, wingGap, lidSide, notch, rearFoot].forEach((l) => ink(l));
  k.door.line(doorMiddle, 0.62);
  ink(gutter, 0.5);
}
export { at, back, join, middle };
export const normal = (p: Vec3) => slope(hull, p);
export const off = (p: Vec3, d: number): Vec3 => add(p, scale(slope(hull, p), d));
