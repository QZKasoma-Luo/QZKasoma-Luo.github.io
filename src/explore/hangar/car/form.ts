// The shape of the car, as one smooth function: below zero inside, above zero outside.
// Metres. x runs from the nose (−0.92) to the tail (3.74) with the front axle at 0,
// y is up from the ground, z is the half width; the other half is its mirror image.
// The sizes are the factory's: 4,662 long, 1,445 high, 2,725 between the axles.
import { clamp, mix, normalize, smooth } from '../../../scene/math';
import type { Vec3 } from '../../../scene/math';

export const BASE = 2.725;
export const TYRE = 0.325;

type Pair = [number, number];
/** Natural cubic spline through points, straight on beyond both ends. */
export function spline(points: Pair[]) {
  const n = points.length, x = points.map((p) => p[0]), y = points.map((p) => p[1]);
  const m = new Float64Array(n), c = new Float64Array(n), d = new Float64Array(n);
  for (let i = 1; i < n - 1; i += 1) {
    const h0 = x[i] - x[i - 1], h1 = x[i + 1] - x[i], b = 2 * (h0 + h1) - h0 * c[i - 1], r = 6 * ((y[i + 1] - y[i]) / h1 - (y[i] - y[i - 1]) / h0);
    c[i] = h1 / b;
    d[i] = (r - h0 * d[i - 1]) / b;
  }
  for (let i = n - 2; i > 0; i -= 1) m[i] = d[i] - c[i] * m[i + 1];
  return (v: number) => {
    let i = 0;
    while (i < n - 2 && v > x[i + 1]) i += 1;
    const h = x[i + 1] - x[i], t = (v - x[i]) / h, s = (y[i + 1] - y[i]) / h;
    if (t < 0) return y[0] + (v - x[0]) * (s - (h * m[1]) / 6);
    if (t > 1) return y[n - 1] + (v - x[n - 1]) * (s + (h * m[n - 2]) / 6);
    return (1 - t) * y[i] + t * y[i + 1] + ((h * h) / 6) * ((((1 - t) ** 3) - (1 - t)) * m[i] + ((t ** 3) - t) * m[i + 1]);
  };
}
/** The larger of two, with a rounding of width k that keeps the curvature continuous. */
const over = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + (h * h * h * k) / 6;
};
const under = (a: number, b: number, k: number) => -over(-a, -b, k);
const hump = (v: number, at: number, w: number) => Math.exp(-(((v - at) / w) ** 2));
/** A step whose curvature starts and ends at nothing. */
const step = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

// ---- lower body ---------------------------------------------------------------
/** Half width of the flanks, seen from above. */
const flank = spline([[-1.0, 0.8635], [-0.6, 0.8795], [-0.25, 0.8885], [0.05, 0.89], [0.35, 0.8855], [0.7, 0.8795], [1.2, 0.8775], [1.7, 0.8795], [2.2, 0.8845], [2.6, 0.8895], [2.9, 0.889], [3.2, 0.8805], [3.5, 0.8635], [3.8, 0.8365]]);
/** How far the flank leans in at a height, over the waist and under it. */
const lean = spline([[0.14, 0.052], [0.22, 0.034], [0.3, 0.021], [0.4, 0.0095], [0.5, 0.0035], [0.6, 0.0005], [0.68, 0], [0.76, 0.0015], [0.82, 0.0055], [0.87, 0.013], [0.91, 0.026], [0.95, 0.048], [0.99, 0.083], [1.04, 0.14], [1.1, 0.225]]);
/** The shoulder climbs towards the tail. */
const rise = spline([[-0.9, -0.12], [-0.4, -0.075], [0, -0.03], [0.4, -0.006], [1.0, 0], [1.6, 0.008], [2.1, 0.035], [2.5, 0.07], [2.9, 0.088], [3.3, 0.085], [3.7, 0.07]]);
/** Hollows behind the door handles. */
function dent(x: number, y: number) {
  if (y < 0.76 || y > 0.96 || x < 1.33 || x > 2.5) return 0;
  let d = 0;
  for (const [cx, cy] of [[1.437, 0.843], [2.374, 0.8765]]) { const r = ((x - cx) / 0.088) ** 2 + ((y - cy) / 0.058) ** 2; if (r < 1) d += 0.021 * (1 - r) ** 2 * (1 + r); }
  return d;
}
function side(x: number, y: number) {
  // Below the shoulder the lean keeps its height, above it moves with the shoulder.
  const k = smooth(0.62, 0.9, y), q = y - rise(x) * k;
  // The doors are hollow along a line that falls towards the rear wheel.
  const line = mix(0.8, 0.44, clamp((x - 0.35) / 1.9)), hollow = 0.011 * hump(y, line, 0.15) * smooth(0.25, 0.9, x) * smooth(2.55, 1.9, x);
  // A soft lip round each wheel
  const r0 = Math.hypot(x, y - 0.325), r1 = Math.hypot(x - BASE, y - 0.325);
  const lip = 0.0075 * (hump(r0, 0.385, 0.045) + hump(r1, 0.395, 0.045)) * smooth(0.2, 0.45, y);
  return flank(x) - lean(q) - hollow + lip - dent(x, y);
}

/** Height along the middle: bonnet, then hidden under the cabin, then the boot lid. */
const ridge = spline([[-0.93, 0.694], [-0.88, 0.721], [-0.8, 0.762], [-0.7, 0.803], [-0.6, 0.84], [-0.5, 0.872], [-0.4, 0.899], [-0.3, 0.9215], [-0.2, 0.941], [-0.1, 0.958], [0, 0.972], [0.1, 0.9825], [0.2, 0.989], [0.3, 0.992], [0.42, 0.992], [0.8, 0.99], [1.3, 0.996], [1.9, 1.028], [2.4, 1.068], [2.8, 1.099], [3.05, 1.112], [3.22, 1.1125], [3.4, 1.092], [3.55, 1.074], [3.66, 1.061]]);
/** Where the bonnet's crease runs, from the pillar to the corner of the grille. */
const crease = spline([[-0.9, 0.425], [-0.7, 0.52], [-0.5, 0.602], [-0.25, 0.678], [0, 0.735], [0.25, 0.772], [0.5, 0.795]]);
function top(x: number, z: number) {
  const ahead = smooth(0.75, 0.35, x), c = crease(x), q = z - c;
  // Bonnet: a flat crown up to the crease, then a step down to the wing.
  const crown = 0.072 * z * z, fall = 0.056 * step(-0.06, 0.115, q) + 0.75 * Math.max(0, z - 0.74) ** 2;
  // Lid: flat, then rolling off to the shoulder. Between the two the cabin stands on it, and the doors reach up to the glass.
  const deck = 0.052 * z * z + Math.max(0, z - 0.5) ** 2 * 1.15 * smooth(2.4, 3.4, x), doors = 0.1 * smooth(0.5, 1, x) * smooth(2.6, 2, x);
  return ridge(x) + doors - mix(deck, crown + fall, ahead);
}

// Nose and tail, seen from above: the distance of the outline from the centre between
// the wheels of that end, by angle (0 = straight ahead, 90° = out to the side).
const RAD = Math.PI / 180;
const turn = (list: Pair[]) => spline(list.map(([a, r]) => [a * RAD, r]));
const noseline = turn([[0, 0.941], [12, 0.954], [20, 0.977], [26, 1.002], [31, 1.022], [35, 1.0315], [39, 1.0335], [43, 1.0335], [47.5, 1.0395], [51.3, 1.0375], [54.5, 1.029], [57.3, 1.0165], [60.1, 1.0005], [65.6, 0.9692], [74.3, 0.923], [84, 0.896]]);
const tailline = turn([[0, 1.0215], [5.6, 1.0225], [11.2, 1.0305], [16.7, 1.0415], [22.2, 1.0565], [27.8, 1.074], [33.4, 1.0915], [39.4, 1.1025], [45, 1.102], [49.9, 1.084], [55.3, 1.0435], [61.3, 0.9995], [67.5, 0.9595], [72.8, 0.9306], [82, 0.8985]]);
/** What each height adds at the front, at the corner and where the corner meets the flank. */
const bow = spline([[0.1, -0.15], [0.18, -0.088], [0.24, -0.052], [0.29, -0.034], [0.34, -0.03], [0.4, -0.037], [0.48, -0.046], [0.55, -0.044], [0.62, -0.028], [0.67, -0.008], [0.7, 0], [0.74, 0.003], [0.8, -0.01]]);
const chin = spline([[0.12, -0.085], [0.2, -0.024], [0.27, -0.002], [0.36, 0], [0.46, -0.01], [0.55, -0.011], [0.606, -0.008], [0.65, -0.03], [0.7, -0.066], [0.73, -0.084], [0.8, -0.12]]);
const cheek = spline([[0.12, -0.07], [0.2, -0.035], [0.3, -0.016], [0.45, -0.004], [0.55, 0], [0.6, -0.004], [0.643, -0.018], [0.7, -0.045], [0.737, -0.063], [0.8, -0.1]]);
/** The bumper, and the boot lid, which lies further in. */
const bumper = spline([[0.12, -0.146], [0.2, -0.086], [0.3, -0.036], [0.4, -0.008], [0.48, 0], [0.56, -0.005], [0.63, -0.008], [0.68, -0.004], [0.72, -0.018], [0.775, -0.046], [0.845, -0.084], [0.92, -0.104], [0.985, -0.1], [1.04, -0.058], [1.1, -0.045]]);
const lid = spline([[0.6, -0.056], [0.7, -0.079], [0.745, -0.085], [0.78, -0.091], [0.82, -0.101], [0.9, -0.109], [0.97, -0.107], [1.05, -0.082], [1.1, -0.07]]);
const haunch = spline([[0.12, -0.12], [0.2, -0.066], [0.3, -0.028], [0.42, -0.006], [0.55, 0], [0.64, -0.002], [0.7, -0.008], [0.78, -0.024], [0.88, -0.062], [0.94, -0.085], [0.98, -0.098], [1.04, -0.104], [1.1, -0.12]]);
/** Below zero within the outline of the lid, seen from behind. */
export const inlid = (y: number, z: number) => over(0.7 - y, (z - 0.505 - 0.39 * (y - 0.7)) * 0.93, 0.12);
function nose(a: number, y: number, flat: number) {
  const k = step(22 * RAD, 43 * RAD, a), q = step(44 * RAD, 59 * RAD, a), e = step(58 * RAD, 72 * RAD, a);
  return noseline(a) + (k < 1 ? bow(y) * (1 - k) : 0) + (k > 0 && q < 1 ? chin(y) * k * (1 - q) : 0) + (q > 0 && e < 1 ? cheek(y) * q * (1 - e) : 0) + flat * e;
}
function tail(a: number, y: number, z: number, flat: number) {
  const k = step(34 * RAD, 48 * RAD, a), e = step(54 * RAD, 69 * RAD, a);
  let f = tailline(a) + (k > 0 && e < 1 ? haunch(y) * k * (1 - e) : 0) + flat * e;
  if (k < 1) { const m = smooth(0, 0.045, inlid(y, z)); f += (1 - k) * (m <= 0 ? lid(y) : m >= 1 ? bumper(y) : mix(lid(y), bumper(y), m)); }
  // The number plate sits in a shallow dent.
  if (y > 0.43 && y < 0.66 && z < 0.45) f -= 0.03 * smooth(0.652, 0.628, y) * smooth(0.446, 0.47, y) * smooth(0.41 - (y - 0.47) * 0.7, 0.365 - (y - 0.47) * 0.7, z);
  return f;
}

export function body(x: number, y: number, z: number) {
  const s = side(x, y);
  let f = z - s, k = mix(0.11, 0.16, smooth(2.2, 3.1, x));
  if (x < -0.25) {
    const t = step(-0.25, -0.45, x), a = Math.atan2(z, -x);
    f = mix(f, Math.hypot(x, z) - nose(a, y, s - flank(x)), t);
    k = mix(k, 0.065, smooth(48 * RAD, 24 * RAD, a) * t);
  } else if (x > 2.95) {
    const t = step(2.95, 3.15, x), a = Math.atan2(z, x - BASE);
    f = mix(f, Math.hypot(x - BASE, z) - tail(a, y, z, s - flank(x)), t);
    k = mix(k, 0.05, smooth(56 * RAD, 34 * RAD, a) * t);
  }
  return over(over(f, y - top(x, z), k), 0.155 - y, 0.05);
}

// ---- cabin --------------------------------------------------------------------
/** Windscreen, roof and rear window along the middle. */
const arch = spline([[0.3, 0.948], [0.385, 0.999], [0.5, 1.0565], [0.6, 1.1085], [0.7, 1.159], [0.8, 1.207], [0.9, 1.2525], [1.0, 1.2945], [1.1, 1.3315], [1.2, 1.365], [1.3, 1.3925], [1.4, 1.413], [1.5, 1.4275], [1.6, 1.437], [1.7, 1.4425], [1.8, 1.4447], [1.9, 1.4445], [2.0, 1.442], [2.1, 1.4365], [2.2, 1.428], [2.3, 1.4155], [2.4, 1.4], [2.5, 1.381], [2.6, 1.3585], [2.7, 1.3315], [2.8, 1.2985], [2.9, 1.2615], [3.0, 1.222], [3.1, 1.1805], [3.2, 1.1385], [3.3, 1.096]]);
function roof(x: number, z: number) {
  // Both screens are bent: their middle lies further out than their sides.
  const k = mix(0.335, 0.14, smooth(0.4, 1.2, x)) * smooth(2.0, 1.2, x) - 0.19 * smooth(2.1, 2.75, x);
  return arch(x - k * z * z) - 0.052 * z * z - 0.16 * z ** 4;
}
/** Half width of the side windows at their lower edge, and how far they lean in. */
const belt = spline([[0.2, 0.735], [0.5, 0.778], [0.8, 0.7945], [1.2, 0.799], [1.6, 0.7965], [2.0, 0.784], [2.3, 0.763], [2.6, 0.7285], [2.9, 0.684], [3.2, 0.632], [3.5, 0.58]]);
const pane = (x: number, y: number) => belt(x) - 0.43 * (y - 1.0) - 0.22 * (y - 1.0) ** 2;
export function cabin(x: number, y: number, z: number) {
  const f = over((z - pane(x, y)) * 0.91, (y - roof(x, z)) * 0.93, mix(0.1, 0.13, smooth(2.2, 2.9, x)));
  // It stands in the body, and ends before the tail.
  return over(f, Math.max(0.93 - y, x - 3.45, 0.2 - x), 0.04);
}
/** Both together: a sharp joint at the doors and under the glass, a wide sweep from the rear pillar into the flank. */
export function hull(x: number, y: number, z: number) {
  return under(body(x, y, z), cabin(x, y, z), mix(0.012, mix(0.025, 0.2, smooth(0.42, 0.66, z)), smooth(2.1, 2.75, x)));
}

// ---- finding the surface ------------------------------------------------------
export type Field = (x: number, y: number, z: number) => number;
/** From `from` along `way` to the first point on the surface. */
export function meet(f: Field, from: Vec3, way: Vec3): Vec3 {
  const at = (t: number) => f(from[0] + way[0] * t, from[1] + way[1] * t, from[2] + way[2] * t);
  // Walk up to it, until the sign changes …
  let t0 = 0, v0 = at(0), t1 = 0, v1 = v0;
  for (let i = 0; i < 160 && v1 > 0 && t1 < 4; i += 1) { t0 = t1; v0 = v1; t1 += Math.max(v1 * 0.8, 0.0003); v1 = at(t1); }
  // … then close in from both sides.
  for (let i = 0, kept = 0; i < 24 && v1 < -1e-7 && v0 > 1e-7; i += 1) {
    const t = t1 - (v1 * (t1 - t0)) / (v1 - v0), v = at(t);
    if (v > 0) { t0 = t; v0 = v; if (kept === 1) v1 /= 2; kept = 1; } else { t1 = t; v1 = v; if (kept === -1) v0 /= 2; kept = -1; }
  }
  const t = v0 < 1e-7 && v0 >= 0 ? t0 : t1;
  return [from[0] + way[0] * t, from[1] + way[1] * t, from[2] + way[2] * t];
}
export function slope(f: Field, [x, y, z]: Vec3): Vec3 {
  const h = 0.0012, zn = Math.max(z, h);
  return normalize([f(x + h, y, zn) - f(x - h, y, zn), f(x, y + h, zn) - f(x, y - h, zn), z < h ? 0 : f(x, y, zn + h) - f(x, y, zn - h)]);
}
