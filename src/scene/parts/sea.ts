// The network itself: a gateway buoy, a tethered vehicle, and sensor frames.
import { Draft, INK, MAT } from '../draft';
import { TAU, random } from '../math';
import type { Vec3 } from '../math';
import { height } from '../terrain';

export const BUOY = { x: -4.9, z: 0.5, s: 1.16 };
export const ROV = { x: -2.55, y: -2.35, z: 1.95, s: 1.5 };

const seat = (x: number, z: number, s: number): { at: Vec3; s: number } => ({ at: [x, height(x, z), z], s });
/** Sensor frames, nearest to shore first. `top` is the transducer. */
export const NODES = [
  seat(0.35, 2.2, 0.95),
  seat(-3.95, 1.75, 1.34),
  seat(-6.75, 1.95, 1.26),
  seat(-5.6, -1.2, 1.1),
  seat(-2.75, -0.75, 1.05),
  seat(-8.9, -0.1, 1.1),
].map((n) => ({ ...n, top: [n.at[0], n.at[1] + 1.0 * n.s, n.at[2]] as Vec3 }));

/** Acoustic links between frames and up to the gateway (-1). */
export const LINKS: [number, number][] = [[0, 1], [4, 1], [1, -1], [3, -1], [2, 3], [5, 2]];

export function sensor(d: Draft, at: Vec3, s: number, turn: number) {
  d.at(at[0], at[1], at[2], { ry: turn, s }, () => {
    const foot = (i: number, r: number, y: number): Vec3 => [Math.sin((TAU * i) / 3) * r, y, Math.cos((TAU * i) / 3) * r];
    for (let i = 0; i < 3; i += 1) {
      d.rod(foot(i, 0.1, 0.66), foot(i, 0.5, 0.02), 0.02, INK.white, { n: 6 });
      d.rod(foot(i, 0.36, 0.22), foot(i + 1, 0.36, 0.22), 0.013, INK.silver, { n: 5 });
      d.rod(foot(i, 0.36, 0.22), [0, 0.2, 0], 0.011, INK.silver, { n: 5 });
      const f = foot(i, 0.5, 0);
      d.lathe([[0, -0.1], [0.085, -0.1], [0.085, 0.02], [0.05, 0.045], [0, 0.045]], INK.graphite, { n: 10, mat: MAT.metal, x: f[0], z: f[2], rings: [2] });
    }
    // Pressure housing
    d.lathe([[0, 0.13], [0.1, 0.13], [0.135, 0.17], [0.135, 0.62], [0.1, 0.67], [0.06, 0.67], [0.06, 0.72]], [INK.graphite, INK.graphite, INK.snow, INK.graphite, INK.graphite, INK.graphite], { n: 18, rings: [2, 3] });
    d.lathe([[0.139, 0.46], [0.139, 0.52]], INK.yellow, { n: 18, mat: MAT.signal, edge: false });
    d.lathe([[0.139, 0.25], [0.139, 0.262]], INK.graphite, { n: 18, edge: false });
    // Transducer
    d.lathe([[0.06, 0.72], [0.1, 0.75], [0.112, 0.83], [0.1, 0.9], [0.06, 0.96], [0, 0.985]], INK.yellow, { n: 16, mat: MAT.signal, rings: [2] });
    d.lathe([[0.128, 0.705], [0.128, 0.725]], INK.graphite, { n: 16, mat: MAT.metal, edge: false });
    for (let i = 0; i < 3; i += 1) {
      const a = (TAU * i) / 3 + 0.5, p: Vec3[] = [];
      for (let k = 0; k <= 6; k += 1) {
        const t = k / 6;
        p.push([Math.sin(a) * (0.13 + Math.sin(t * Math.PI * 0.5) * 0.06 * (1 - t) * 2.4) * (1 - t * 0.86), 0.7 + t * 0.36, Math.cos(a) * (0.13 + Math.sin(t * Math.PI * 0.5) * 0.06 * (1 - t) * 2.4) * (1 - t * 0.86)]);
      }
      d.tube(p, 0.0075, INK.graphite, { n: 4, mat: MAT.metal });
    }
    // Battery canisters and a connector
    for (const x of [-0.2, 0.2]) {
      d.at(x, 0.26, 0.02, { rx: Math.PI / 2 }, () => d.lathe([[0, -0.19], [0.048, -0.19], [0.055, -0.17], [0.055, 0.17], [0.048, 0.19], [0, 0.19]], [INK.graphite, INK.graphite, INK.silver, INK.graphite, INK.graphite], { n: 12, rings: [2, 3] }));
    }
    d.box(0, 0.36, 0.145, 0.1, 0.13, 0.025, INK.graphite, { mat: MAT.metal });
    d.box(0, 0.385, 0.16, 0.06, 0.03, 0.006, INK.yellow, { mat: MAT.signal, edge: false });
  });
}

/** Drafted around the waterline so it can bob. */
export function buoy(d: Draft) {
  d.lathe([[0, -0.3], [0.4, -0.3], [0.63, -0.12], [0.69, 0.02], [0.66, 0.14], [0.46, 0.2], [0, 0.2]], [INK.graphite, INK.graphite, INK.yellow, INK.yellow, INK.yellow, INK.fog], { n: 32, mat: MAT.signal, rings: [2, 4, 5] });
  d.torus(0, 0.06, 0, 0.695, 0.032, INK.graphite, { n: 36, k: 6, mat: MAT.metal });
  for (let i = 0; i < 4; i += 1) {
    const a = (TAU * i) / 4 + 0.4;
    d.torus(Math.sin(a) * 0.5, 0.22, Math.cos(a) * 0.5, 0.045, 0.012, INK.graphite, { n: 10, k: 5, mat: MAT.metal });
  }
  d.lathe([[0.3, 0.2], [0.3, 0.3], [0, 0.3]], INK.white, { n: 20, rings: [1] });
  const H = 1.32, r = (t: number) => 0.31 * (1 - t) + 0.12 * t;
  const leg = (i: number, t: number): Vec3 => [Math.sin((TAU * i) / 4 + 0.78) * r(t), 0.2 + t * H, Math.cos((TAU * i) / 4 + 0.78) * r(t)];
  for (let i = 0; i < 4; i += 1) {
    d.rod(leg(i, 0), leg(i, 1), 0.02, INK.white, { n: 6 });
    for (let k = 0; k < 4; k += 1) {
      d.rod(leg(i, k / 4), leg(i + 1, (k + 1) / 4), 0.009, INK.steel, { n: 4, mat: MAT.metal });
      if (k) d.rod(leg(i, k / 4), leg(i + 1, k / 4), 0.01, INK.silver, { n: 4 });
    }
  }
  // Solar panels between the legs
  for (let i = 0; i < 4; i += 1) {
    d.at(0, 0.62, 0, { ry: (TAU * i) / 4 }, () => d.at(0, 0, 0.275, { rx: -0.24 }, () => {
      d.box(0, 0, 0, 0.4, 0.4, 0.02, INK.white).box(0, 0, 0.0125, 0.37, 0.37, 0.006, INK.glass, { mat: MAT.solar, edge: false });
      for (let k = 1; k < 4; k += 1) {
        const q = -0.185 + k * 0.0925;
        d.line([q, -0.185, 0.0165], [q, 0.185, 0.0165], INK.silver, 0.65).line([-0.185, q, 0.0165], [0.185, q, 0.0165], INK.silver, 0.65);
      }
    }));
  }
  // Head: deck, lamp, radar reflector, whips
  d.lathe([[0, 1.5], [0.2, 1.5], [0.2, 1.54], [0, 1.54]], INK.graphite, { n: 16, mat: MAT.metal, rings: [1, 2] });
  d.lathe([[0.065, 1.54], [0.065, 1.6], [0.052, 1.62], [0.052, 1.7], [0.065, 1.71], [0.045, 1.76], [0, 1.775]], [INK.graphite, INK.graphite, INK.yellow, INK.yellow, INK.graphite, INK.graphite], { n: 14, mat: MAT.signal, rings: [1, 3] });
  for (const [x, z, h] of [[0.14, 0.05, 0.78], [-0.13, -0.07, 0.56]]) {
    d.rod([x, 1.54, z], [x, 1.54 + h, z], 0.0085, INK.graphite, { n: 4, mat: MAT.metal });
    d.rod([x, 1.54, z], [x, 1.64, z], 0.017, INK.white, { n: 6 });
  }
  const c: Vec3 = [-0.02, 1.96, -0.12], q = 0.1;
  for (const s of [-1, 1]) for (let i = 0; i < 4; i += 1) {
    const a = (TAU * i) / 4, b = (TAU * (i + 1)) / 4;
    d.tri([c[0] + Math.cos(a) * q, c[1], c[2] + Math.sin(a) * q], [c[0] + Math.cos(b) * q, c[1], c[2] + Math.sin(b) * q], [c[0], c[1] + s * q, c[2]], INK.silver, MAT.metal);
  }
  d.rod([c[0], 1.54, c[2]], [c[0], 1.87, c[2]], 0.009, INK.graphite, { n: 4, mat: MAT.metal });
  // Below the waterline: counterweight and the acoustic modem
  d.rod([0, -0.3, 0], [0, -1.05, 0], 0.03, INK.silver, { n: 8 });
  for (let i = 0; i < 3; i += 1) d.rod([Math.sin((TAU * i) / 3) * 0.33, -0.3, Math.cos((TAU * i) / 3) * 0.33], [0, -0.82, 0], 0.011, INK.steel, { n: 4, mat: MAT.metal });
  d.lathe([[0, -1.05], [0.12, -1.05], [0.14, -1.0], [0.14, -0.86], [0.1, -0.82], [0, -0.82]], INK.graphite, { n: 16, mat: MAT.metal, rings: [2, 3] });
  d.lathe([[0.07, -1.05], [0.085, -1.1], [0.085, -1.2], [0.05, -1.27], [0, -1.29]], INK.yellow, { n: 14, mat: MAT.signal, rings: [2] });
}

/** Chain, floats and anchor under the buoy. Static; the sway is too small to see. */
export function mooring(d: Draft) {
  const y = height(BUOY.x - 0.5, BUOY.z - 0.5), end: Vec3 = [BUOY.x - 0.5, y, BUOY.z - 0.5];
  const start: Vec3 = [BUOY.x, -0.95 * BUOY.s, BUOY.z], pts: Vec3[] = [];
  for (let i = 0; i <= 14; i += 1) {
    const t = i / 14, sag = Math.sin(t * Math.PI) * 0.16;
    pts.push([start[0] + (end[0] - start[0]) * t ** 1.5 - sag, start[1] + (end[1] - start[1]) * t, start[2] + (end[2] - start[2]) * t ** 1.5]);
  }
  d.tube(pts, 0.0125, INK.graphite, { n: 5, mat: MAT.metal });
  for (const i of [4, 5]) d.at(pts[i][0], pts[i][1], pts[i][2], null, () => d.lathe([[0, -0.085], [0.06, -0.06], [0.085, 0], [0.06, 0.06], [0, 0.085]], INK.yellow, { n: 14, mat: MAT.signal, rings: [2] }));
  d.at(pts[8][0], pts[8][1], pts[8][2], null, () => d.lathe([[0, -0.2], [0.045, -0.2], [0.055, -0.18], [0.055, 0.18], [0.045, 0.2], [0, 0.2]], INK.white, { n: 12, rings: [2, 3] }));
  d.at(end[0], end[1], end[2], { ry: 0.4 }, () => d.box(0, 0.06, 0, 0.5, 0.22, 0.42, INK.silver).box(0, 0.19, 0, 0.16, 0.05, 0.16, INK.graphite, { mat: MAT.metal }));
}

/** Trunk cable from the pier down the shelf and past the frames. */
export function cable(d: Draft) {
  const way: [number, number][] = [[2.5, 1.5], [1.6, 1.75], [0.6, 1.9], [-0.5, 1.75], [-1.5, 1.35], [-2.6, 1.15], [-3.9, 1.35], [-5.0, 1.6], [-5.9, 1.35], [-6.75, 1.55], [-7.9, 0.9], [-8.9, 0.2]];
  const pts: Vec3[] = [];
  for (let i = 1; i < way.length; i += 1) {
    const [x0, z0] = way[i - 1], [x1, z1] = way[i], n = 7;
    for (let k = 0; k < n; k += 1) {
      const t = k / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t + Math.sin((i + t) * 2.4) * 0.05;
      pts.push([x, height(x, z) + 0.018, z]);
    }
  }
  d.tube(pts, 0.02, INK.graphite, { n: 5, mat: MAT.metal });
  for (let i = 5; i < pts.length; i += 9) d.tube([pts[i], pts[i + 1] ?? pts[i]], 0.025, INK.yellow, { n: 6, mat: MAT.signal });
}

/** Open-frame vehicle, nose towards -x. Drafted around its centre. */
export function vehicle(d: Draft) {
  for (const s of [-1, 1]) {
    // Buoyancy
    d.prism([[-0.4, 0.1], [0.36, 0.1], [0.4, 0.14], [0.4, 0.23], [0.34, 0.27], [-0.3, 0.27], [-0.43, 0.19]], s * 0.17 - 0.1, s * 0.17 + 0.1, INK.yellow, { mat: MAT.signal });
    // Side plates with openings
    const z = s * 0.285;
    d.box(0, 0.075, z, 0.8, 0.055, 0.018, INK.graphite, { mat: MAT.metal }).box(0, -0.235, z, 0.86, 0.05, 0.018, INK.graphite, { mat: MAT.metal });
    for (const x of [-0.36, -0.02, 0.35]) d.box(x, -0.08, z, 0.07, 0.28, 0.018, INK.graphite, { mat: MAT.metal });
    d.rod([-0.45, -0.28, s * 0.25], [0.45, -0.28, s * 0.25], 0.016, INK.silver, { n: 6 });
    for (const x of [-0.3, 0.3]) d.rod([x, -0.26, s * 0.25], [x, -0.21, s * 0.27], 0.013, INK.silver, { n: 5 });
    // Lamps
    d.at(-0.4, -0.03, s * 0.2, { rz: Math.PI / 2 }, () => d.lathe([[0, -0.05], [0.034, -0.05], [0.034, 0.05], [0.028, 0.056], [0, 0.056]], [INK.graphite, INK.graphite, INK.yellow, INK.yellow], { n: 12, mat: MAT.signal, rings: [2] }));
  }
  d.box(0, 0.1, 0, 0.6, 0.02, 0.5, INK.graphite, { mat: MAT.metal });
  for (const x of [-0.26, 0.26]) d.box(x, -0.19, 0, 0.05, 0.02, 0.56, INK.graphite, { mat: MAT.metal });
  // Electronics and battery enclosures
  d.at(-0.02, -0.02, 0, { rz: Math.PI / 2 }, () => {
    d.lathe([[0, -0.34], [0.09, -0.34], [0.105, -0.32], [0.105, 0.27], [0.112, 0.27], [0.112, 0.31]], [INK.graphite, INK.graphite, INK.snow, INK.graphite, INK.graphite], { n: 20, rings: [2, 3, 5] });
    d.lathe([[0.1, 0.31], [0.09, 0.36], [0.06, 0.4], [0, 0.415]], INK.glass, { n: 20, mat: MAT.solar, rings: [0] });
  });
  d.at(0.02, -0.17, 0, { rz: Math.PI / 2 }, () => d.lathe([[0, -0.26], [0.065, -0.26], [0.065, 0.26], [0, 0.26]], [INK.graphite, INK.silver, INK.graphite], { n: 16, rings: [1, 2] }));
  // Ducted thrusters: four vectored, two vertical
  for (const [x, z, a] of [[-0.31, 0.2, 0.78], [-0.31, -0.2, -0.78], [0.31, 0.2, -0.78], [0.31, -0.2, 0.78]]) {
    d.at(x, -0.1, z, { ry: a }, () => d.at(0, 0, 0, { rz: Math.PI / 2 }, () => duct(d)));
  }
  for (const z of [-0.17, 0.17]) d.at(0.02, 0.2, z * 1.02, null, () => duct(d, 1.15));
  // Tether clamp
  d.box(0.36, 0.14, 0, 0.09, 0.07, 0.07, INK.graphite, { mat: MAT.metal });
}

function duct(d: Draft, s = 1) {
  d.lathe([[0.078 * s, -0.042], [0.092 * s, -0.042], [0.088 * s, 0.042], [0.074 * s, 0.042], [0.078 * s, -0.042]], INK.graphite, { n: 18, mat: MAT.metal, rings: [1, 2] });
  d.lathe([[0, -0.05], [0.022, -0.05], [0.026, 0.02], [0, 0.04]], INK.white, { n: 10, edge: false });
  for (let i = 0; i < 3; i += 1) {
    const a = (TAU * i) / 3, b = a + 0.62;
    d.tri([0, 0.012, 0], [Math.sin(a) * 0.07 * s, -0.012, Math.cos(a) * 0.07 * s], [Math.sin(b) * 0.07 * s, 0.02, Math.cos(b) * 0.07 * s], INK.yellow, MAT.signal);
  }
}

/** A loose school, mid-water. */
export function fish(d: Draft) {
  const r = random(77);
  for (let i = 0; i < 26; i += 1) {
    const a = r() * TAU, q = 0.25 + r() * 0.95;
    d.at(Math.cos(a) * q * 1.5, (r() - 0.5) * 0.62, Math.sin(a) * q * 0.7, { ry: 0.2 + (r() - 0.5) * 0.5, s: 0.75 + r() * 0.45 }, () => {
      const nose: Vec3 = [-0.1, 0, 0], tail: Vec3 = [0.06, 0, 0], up: Vec3 = [-0.015, 0.034, 0], dn: Vec3 = [-0.015, -0.034, 0], l: Vec3 = [-0.015, 0, 0.015], rr: Vec3 = [-0.015, 0, -0.015];
      for (const q2 of [l, rr]) d.tri(nose, up, q2, INK.steel, MAT.metal).tri(nose, q2, dn, INK.silver, MAT.metal).tri(up, tail, q2, INK.steel, MAT.metal).tri(q2, tail, dn, INK.silver, MAT.metal);
      d.tri(tail, [0.11, 0.034, 0], [0.09, 0, 0], INK.steel, MAT.metal).tri(tail, [0.09, 0, 0], [0.11, -0.034, 0], INK.steel, MAT.metal);
    });
  }
}

/** Small research boat, far out, for scale. */
export function boat(d: Draft) {
  const deck: [number, number][] = [[-0.95, 0], [-0.62, 0.2], [0.62, 0.23], [0.72, 0], [0.62, -0.23], [-0.62, -0.2]];
  const hull = (k: number, y: number): Vec3[] => deck.map(([x, z]) => [x * k, y, z * k]);
  const a = hull(0.86, -0.1), b = hull(1, 0.18);
  for (let i = 0; i < 6; i += 1) {
    const j = (i + 1) % 6;
    d.quad(a[i], a[j], b[j], b[i], INK.graphite, MAT.metal);
    d.line(b[i], b[j], INK.ink, 0.7);
  }
  const c = hull(1.004, 0.1), e = hull(1.012, 0.14);
  for (let i = 0; i < 6; i += 1) d.quad(c[i], c[(i + 1) % 6], e[(i + 1) % 6], e[i], INK.yellow, MAT.signal);
  d.poly(b, INK.fog);
  d.box(0.02, 0.32, 0, 0.62, 0.28, 0.3, INK.snow).box(-0.06, 0.55, 0, 0.36, 0.2, 0.26, INK.white);
  d.box(-0.245, 0.565, 0, 0.012, 0.1, 0.22, INK.glass, { mat: MAT.glass }).box(-0.06, 0.565, 0.133, 0.3, 0.09, 0.01, INK.glass, { mat: MAT.glass }).box(-0.06, 0.565, -0.133, 0.3, 0.09, 0.01, INK.glass, { mat: MAT.glass });
  d.box(-0.04, 0.665, 0, 0.44, 0.025, 0.32, INK.graphite, { mat: MAT.metal });
  d.rod([0, 0.66, 0], [0, 1.15, 0], 0.012, INK.graphite, { n: 5, mat: MAT.metal });
  d.box(0, 0.92, 0, 0.05, 0.03, 0.26, INK.white).rod([0.6, 0.18, 0.12], [0.74, 0.56, 0.0], 0.016, INK.yellow, { n: 5, mat: MAT.signal }).rod([0.6, 0.18, -0.12], [0.74, 0.56, 0.0], 0.016, INK.yellow, { n: 5, mat: MAT.signal });
}
