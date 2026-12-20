// Everything that stands on the headland: lighthouse, field lab, pier, trees.
import { Draft, INK, MAT } from '../draft';
import { TAU, noise, random } from '../math';
import type { Vec3 } from '../math';
import { coast, height } from '../terrain';

export const LIGHT = { x: 6.55, y: 3.55, z: -1.15, lamp: 2.96 };
export const LAB = { x: 4.86, y: 1.32, z: 1.12 };
export const PIER = { y: 0.62, z: 0.95, x0: 3.42, x1: -1.1 };

export function lighthouse(d: Draft) {
  d.at(LIGHT.x, LIGHT.y, LIGHT.z, { ry: 0.18 }, () => {
    // Footing and tower
    d.lathe([[0.78, -0.3], [0.78, 0.07], [0.7, 0.1], [0.62, 0.1], [0.62, 0.2], [0.53, 0.25]], [INK.silver, INK.white, INK.white, INK.white, INK.fog], { n: 8, phase: TAU / 16 });
    d.lathe([[0.52, 0.25], [0.345, 2.36]], INK.snow, { n: 8, phase: TAU / 16 });
    for (let i = 0; i < 8; i += 1) {
      const a = TAU / 16 + (TAU * i) / 8;
      d.line([Math.sin(a) * 0.52, 0.25, Math.cos(a) * 0.52], [Math.sin(a) * 0.345, 2.36, Math.cos(a) * 0.345], INK.ink, 0.5);
    }
    d.lathe([[0.462, 1.02], [0.45, 1.16]], INK.yellow, { n: 8, phase: TAU / 16 });
    d.lathe([[0.44, 1.2], [0.437, 1.235]], INK.graphite, { n: 8, phase: TAU / 16, edge: false });
    // Windows climb the tower on alternating faces
    for (const [face, y] of [[0, 0.78], [1, 1.5], [0, 1.94], [7, 1.36], [2, 0.82]]) {
      const a = (TAU * face) / 8, r = (0.52 - ((y - 0.25) / 2.11) * 0.175) * Math.cos(TAU / 16);
      d.at(Math.sin(a) * r, y, Math.cos(a) * r, { ry: a, rx: -0.083 }, () => {
        d.box(0, 0, 0.004, 0.13, 0.22, 0.03, INK.white).box(0, 0, 0.014, 0.085, 0.17, 0.02, INK.glass, { mat: MAT.glass, edge: false });
        d.box(0, 0.125, 0.022, 0.17, 0.022, 0.05, INK.silver);
      });
    }
    d.at(0, 0.1, 0.5, null, () => {
      d.box(0, 0.22, 0, 0.27, 0.46, 0.14, INK.white).box(0, 0.2, 0.065, 0.17, 0.37, 0.03, INK.graphite, { mat: MAT.metal });
      d.box(0, 0.46, 0.06, 0.34, 0.035, 0.26, INK.graphite, { mat: MAT.metal });
      for (let i = 0; i < 3; i += 1) d.box(0, -0.02 - i * 0.035, 0.12 + i * 0.07, 0.36, 0.04, 0.09, INK.fog);
    });
    // Gallery on corbels
    d.lathe([[0.345, 2.36], [0.39, 2.44], [0.5, 2.52], [0.56, 2.54], [0.56, 2.61], [0, 2.61]], [INK.fog, INK.white, INK.white, INK.graphite, INK.fog], { n: 24 });
    for (let i = 0; i < 12; i += 1) {
      const a = (TAU * i) / 12;
      d.rod([Math.sin(a) * 0.36, 2.34, Math.cos(a) * 0.36], [Math.sin(a) * 0.52, 2.53, Math.cos(a) * 0.52], 0.014, INK.silver, { n: 4 });
    }
    const ring: Vec3[] = Array.from({ length: 25 }, (_, i) => [Math.sin((TAU * i) / 24) * 0.53, 2.61, Math.cos((TAU * i) / 24) * 0.53]);
    d.rail(ring, 0.19, 0.14);
    // Lantern room
    d.lathe([[0.3, 2.61], [0.3, 2.74], [0.28, 2.76]], [INK.graphite, INK.graphite], { n: 12, mat: MAT.metal });
    d.lathe([[0.262, 2.76], [0.262, 3.16]], INK.glass, { n: 12, mat: MAT.glass, edge: false });
    for (let i = 0; i < 12; i += 1) {
      const a = (TAU * i) / 12;
      d.rod([Math.sin(a) * 0.268, 2.75, Math.cos(a) * 0.268], [Math.sin(a) * 0.268, 3.17, Math.cos(a) * 0.268], 0.011, INK.graphite, { n: 4, mat: MAT.metal });
    }
    d.torus(0, 2.96, 0, 0.268, 0.009, INK.graphite, { n: 24, k: 4, mat: MAT.metal });
    d.lathe([[0.35, 3.16], [0.35, 3.2], [0.27, 3.29], [0.13, 3.4], [0.06, 3.43], [0.06, 3.5], [0.085, 3.53], [0.06, 3.59], [0, 3.61]], [INK.graphite, INK.steel, INK.steel, INK.graphite, INK.graphite, INK.yellow, INK.yellow, INK.yellow], { n: 16, mat: MAT.metal });
    d.rod([0, 3.6, 0], [0, 4.02, 0], 0.009, INK.graphite, { n: 4, mat: MAT.metal });
  });
  // Keeper's house
  d.at(LIGHT.x - 1.02, LIGHT.y, LIGHT.z + 0.42, { ry: 0.18 }, () => {
    d.box(0, 0.26, 0, 0.98, 0.56, 0.66, INK.white);
    d.at(0, 0.54, 0, { ry: Math.PI / 2 }, () => {
      d.prism([[-0.41, 0], [0, 0.35], [0.41, 0], [0.37, -0.03], [0, 0.29], [-0.37, -0.03]], -0.55, 0.55, INK.steel);
      d.prism([[-0.33, 0], [0, 0.28], [0.33, 0]], -0.485, 0.485, INK.white, { edge: false });
    });
    d.box(0.3, 0.86, -0.1, 0.14, 0.36, 0.14, INK.fog).box(0.3, 1.05, -0.1, 0.18, 0.03, 0.18, INK.graphite);
    for (const x of [-0.3, 0.28]) d.box(x, 0.3, 0.335, 0.2, 0.22, 0.02, INK.glass, { mat: MAT.glass }).box(x, 0.17, 0.35, 0.25, 0.022, 0.05, INK.silver);
    d.box(0, 0.21, 0.335, 0.17, 0.38, 0.025, INK.yellow, { mat: MAT.signal });
    d.box(-0.5, 0.3, 0.05, 0.02, 0.22, 0.26, INK.glass, { mat: MAT.glass });
  });
  const y = LIGHT.y + 0.005;
  d.rail([[5.0, y, -0.05], [5.65, y, 0.16], [6.55, y, 0.12], [7.45, y, -0.18]], 0.17, 0.2, INK.silver);
}

export function lab(d: Draft) {
  d.at(LAB.x, LAB.y, LAB.z, null, () => {
    d.box(0.02, -0.06, 0.02, 2.5, 0.16, 1.74, INK.fog);
    // Ground floor, with a continuous window to the sea
    d.box(0.1, 0.34, -0.02, 1.86, 0.64, 1.02, INK.snow);
    d.box(0.02, 0.36, 0.5, 1.5, 0.27, 0.03, INK.glass, { mat: MAT.glass });
    for (let i = 0; i <= 8; i += 1) d.box(-0.73 + i * 0.1875, 0.36, 0.515, 0.018, 0.29, 0.03, INK.white, { edge: false });
    d.box(0.1, 0.675, 0, 1.98, 0.05, 1.14, INK.graphite, { mat: MAT.metal });
    d.box(0.1, 0.62, 0.553, 1.98, 0.045, 0.012, INK.yellow, { mat: MAT.signal, edge: false });
    d.box(-0.83, 0.36, 0.1, 0.02, 0.27, 0.6, INK.glass, { mat: MAT.glass });
    // Upper volume
    d.box(0.42, 0.93, -0.06, 1.0, 0.46, 0.74, INK.white);
    d.box(0.32, 0.95, 0.315, 0.72, 0.2, 0.025, INK.glass, { mat: MAT.glass });
    for (let i = 0; i <= 5; i += 1) d.box(-0.04 + i * 0.144, 0.95, 0.33, 0.014, 0.21, 0.02, INK.white, { edge: false });
    d.box(0.42, 1.18, -0.02, 1.14, 0.045, 0.94, INK.graphite, { mat: MAT.metal });
    d.box(0.42, 1.135, 0.445, 1.14, 0.03, 0.01, INK.yellow, { mat: MAT.signal, edge: false });
    // Roof plant
    d.box(0.16, 1.28, -0.2, 0.26, 0.16, 0.22, INK.silver).box(0.5, 1.25, -0.24, 0.2, 0.1, 0.16, INK.fog);
    for (let i = 0; i < 4; i += 1) d.box(0.16, 1.24 + i * 0.03, -0.085, 0.2, 0.01, 0.01, INK.steel, { edge: false });
    for (let i = 0; i < 2; i += 1) {
      d.at(-0.56 + i * 0.36, 0.78, 0.18, { rx: -0.46 }, () => {
        d.box(0, 0.03, 0, 0.32, 0.016, 0.4, INK.glass, { mat: MAT.solar });
        for (let k = 1; k < 4; k += 1) d.line([-0.16 + k * 0.08, 0.041, -0.2], [-0.16 + k * 0.08, 0.041, 0.2], INK.silver, 0.5);
        for (let k = 1; k < 4; k += 1) d.line([-0.16, 0.041, -0.2 + k * 0.1], [0.16, 0.041, -0.2 + k * 0.1], INK.silver, 0.5);
      });
    }
    // Lattice mast
    d.at(-0.62, 0.7, -0.3, null, () => {
      const H = 2.1, r = (t: number) => 0.13 * (1 - t) + 0.035 * t;
      const leg = (i: number, t: number): Vec3 => [Math.sin((TAU * i) / 3) * r(t), t * H, Math.cos((TAU * i) / 3) * r(t)];
      for (let i = 0; i < 3; i += 1) d.rod(leg(i, 0), leg(i, 1), 0.011, INK.graphite, { n: 4, mat: MAT.metal });
      for (let k = 0; k < 12; k += 1) for (let i = 0; i < 3; i += 1) {
        d.rod(leg(i, k / 12), leg(i + 1, (k + 1) / 12), 0.006, INK.steel, { n: 3, mat: MAT.metal });
        d.rod(leg(i, k / 12), leg(i + 1, k / 12), 0.006, INK.steel, { n: 3, mat: MAT.metal });
      }
      d.rod([0, H, 0], [0, H + 0.5, 0], 0.009, INK.graphite, { n: 4, mat: MAT.metal });
      for (const y of [0.1, 0.2, 0.3]) d.rod([-0.1, H + y, 0], [0.1, H + y, 0], 0.006, INK.graphite, { n: 4, mat: MAT.metal });
      d.box(0.075, 1.72, 0.02, 0.07, 0.2, 0.05, INK.yellow, { mat: MAT.signal });
      d.box(-0.06, 1.46, 0.06, 0.06, 0.18, 0.05, INK.white);
      for (const [x, z] of [[-0.5, 0.2], [0.35, 0.5], [0.2, -0.45]]) d.line([0, H * 0.82, 0], [x, 0, z], INK.ink, 0.45);
    });
    // Dish
    d.at(0.96, 0.7, 0.16, { ry: -0.95 }, () => {
      d.lathe([[0.1, 0], [0.085, 0.05], [0.05, 0.06], [0.045, 0.26]], INK.graphite, { n: 10, mat: MAT.metal });
      d.at(0, 0.34, 0.02, { rx: Math.PI / 2 - 0.62 }, () => {
        const bowl: [number, number][] = [];
        for (let i = 0; i <= 7; i += 1) bowl.push([0.33 * (i / 7), 0.12 * (i / 7) ** 2]);
        d.lathe(bowl, INK.snow, { n: 28, rings: [3, 5, 7] });
        for (let i = 0; i < 12; i += 1) {
          const a = (TAU * i) / 12;
          d.line([0, 0.003, 0], [Math.sin(a) * 0.33, 0.122, Math.cos(a) * 0.33], INK.ink, 0.32);
        }
        for (let i = 0; i < 3; i += 1) {
          const a = (TAU * i) / 3 + 0.4;
          d.rod([Math.sin(a) * 0.29, 0.1, Math.cos(a) * 0.29], [0, 0.34, 0], 0.006, INK.graphite, { n: 4, mat: MAT.metal });
        }
        d.lathe([[0.0, 0.3], [0.035, 0.31], [0.035, 0.37], [0, 0.38]], INK.yellow, { n: 8, mat: MAT.signal, edge: false });
      });
    });
    // Yard: cable drum, container, crates, steps
    d.at(-1.0, 0.2, 0.46, { ry: 0.4, rz: Math.PI / 2 }, () => {
      for (const y of [-0.13, 0.13]) d.lathe([[0, y - 0.013], [0.2, y - 0.013], [0.2, y + 0.013], [0, y + 0.013]], INK.white, { n: 22, rings: [1, 2] });
      d.lathe([[0.145, -0.115], [0.145, 0.115]], INK.yellow, { n: 18, mat: MAT.signal, edge: false });
      for (let i = -4; i <= 4; i += 1) d.lathe([[0.149, i * 0.025], [0.149, i * 0.025 + 0.002]], INK.graphite, { n: 18, edge: false });
    });
    d.box(1.12, 0.15, 0.62, 0.44, 0.26, 0.24, INK.silver);
    for (let i = 0; i < 7; i += 1) d.box(0.94 + i * 0.06, 0.15, 0.744, 0.016, 0.22, 0.01, INK.grey, { edge: false });
    d.box(0.78, 0.09, 0.64, 0.15, 0.13, 0.15, INK.white).box(0.8, 0.2, 0.65, 0.11, 0.09, 0.11, INK.yellow, { mat: MAT.signal });
    d.rail([[-1.2, 0.02, 0.86], [0.35, 0.02, 0.86]], 0.16, 0.19);
    d.rail([[0.72, 0.02, 0.86], [1.24, 0.02, 0.86]], 0.16, 0.19);
  });
  // Stair tower from the yard up to the light
  d.at(6.42, LAB.y, 0.28, { ry: 0.06 }, () => {
    const flights = 4, rise = (LIGHT.y - LAB.y) / flights, w = 0.36, post = 0.46;
    for (const x of [-post, post]) for (const z of [-0.17, 0.17]) d.rod([x, -0.05, z], [x, flights * rise + 0.2, z], 0.013, INK.graphite, { n: 4, mat: MAT.metal });
    for (let f = 0; f < flights; f += 1) {
      const s = f % 2 ? -1 : 1, z = f % 2 ? -0.085 : 0.085, y = f * rise;
      for (let i = 0; i < 8; i += 1) d.box(-s * w + s * ((i + 0.5) / 8) * 2 * w, y + ((i + 0.7) / 8) * rise, z, 0.085, 0.014, 0.14, INK.white, { edge: false });
      for (const e of [-0.075, 0.075]) {
        d.rod([-s * w, y, z + e], [s * w, y + rise, z + e], 0.011, INK.yellow, { n: 4, mat: MAT.signal });
        d.rod([-s * w, y + 0.16, z + e], [s * w, y + rise + 0.16, z + e], 0.006, INK.graphite, { n: 4, mat: MAT.metal });
      }
      d.box(s * (w + 0.05), y + rise, 0, 0.13, 0.018, 0.36, INK.silver);
      d.rod([-post, y + rise, 0.17], [post, y, 0.17], 0.006, INK.steel, { n: 3, mat: MAT.metal });
    }
    d.box(-w + 0.02, flights * rise, -0.42, 0.2, 0.02, 0.62, INK.silver);
  });
}

export function pier(d: Draft) {
  const { y, z, x0, x1 } = PIER, half = 0.27;
  const long = x0 - x1, mid = (x0 + x1) / 2;
  d.box(mid, y - 0.035, z, long, 0.05, half * 2, INK.white);
  for (let x = x1; x < x0; x += 0.092) d.line([x, y - 0.0095, z - half], [x, y - 0.0095, z + half], INK.ink, 0.24);
  for (const s of [-1, 1]) {
    d.box(mid, y - 0.1, z + s * 0.24, long, 0.085, 0.05, INK.silver);
    d.box(mid, y + 0.004, z + s * (half - 0.012), long, 0.02, 0.024, INK.yellow, { mat: MAT.signal, edge: false });
  }
  // Trestles go down to wherever the seabed is
  const n = 8;
  for (let i = 0; i <= n; i += 1) {
    const x = x1 + 0.16 + ((long - 0.9) * i) / n;
    const feet: [Vec3, Vec3][] = [-1, 1].map((s) => [[x, y - 0.12, z + s * 0.2], [x, Math.min(height(x, z + s * 0.24), y - 0.12) - 0.08, z + s * 0.24]]);
    for (const [a, b] of feet) {
      d.rod(a, b, 0.036, INK.fog, { n: 8 });
      d.rod([b[0], 0.07, b[2]], [b[0], 0.0, b[2]], 0.043, INK.yellow, { n: 8, mat: MAT.signal });
    }
    d.box(x, y - 0.15, z, 0.07, 0.06, 0.56, INK.silver);
    const low = Math.max(feet[0][1][1], -1.35);
    if (low < 0.1) {
      d.rod([x, y - 0.2, z - 0.2], [x, low + 0.1, z + 0.22], 0.011, INK.steel, { n: 4, mat: MAT.metal });
      d.rod([x, y - 0.2, z + 0.2], [x, low + 0.1, z - 0.22], 0.011, INK.steel, { n: 4, mat: MAT.metal });
    }
    if (i % 2 === 1) {
      d.rod([x, y, z - half + 0.03], [x, y + 0.56, z - half + 0.03], 0.011, INK.graphite, { n: 5, mat: MAT.metal });
      d.box(x - 0.05, y + 0.56, z - half + 0.05, 0.13, 0.022, 0.05, INK.graphite, { mat: MAT.metal });
      d.box(x - 0.07, y + 0.545, z - half + 0.05, 0.07, 0.012, 0.035, INK.yellow, { mat: MAT.signal, edge: false });
    }
  }
  d.rail([[x1 + 0.5, y, z - half + 0.02], [x0 - 0.2, y, z - half + 0.02]], 0.17, 0.21);
  d.rail([[x1 + 1.5, y, z + half - 0.02], [x0 - 0.2, y, z + half - 0.02]], 0.17, 0.21);
  // Pier head and A-frame for launching the vehicle
  d.box(x1 - 0.18, y - 0.04, z, 0.98, 0.09, 0.98, INK.snow);
  d.box(x1 - 0.18, y - 0.005, z + 0.478, 0.98, 0.03, 0.028, INK.yellow, { mat: MAT.signal, edge: false });
  d.box(x1 - 0.655, y - 0.005, z, 0.028, 0.03, 0.98, INK.yellow, { mat: MAT.signal, edge: false });
  for (const sx of [-0.4, 0.4]) for (const sz of [-0.4, 0.4]) {
    const X = x1 - 0.18 + sx, Z = z + sz;
    d.rod([X, y - 0.06, Z], [X, height(X, Z) - 0.08, Z], 0.045, INK.fog, { n: 10 });
    d.rod([X, 0.08, Z], [X, 0, Z], 0.053, INK.yellow, { n: 10, mat: MAT.signal });
  }
  const top: Vec3 = [x1 - 0.95, y + 0.98, 0];
  for (const s of [-0.3, 0.3]) {
    d.rod([x1 - 0.42, y, z + s], [top[0], top[1], z + s], 0.031, INK.yellow, { n: 8, mat: MAT.signal });
    d.rod([x1 + 0.12, y, z + s], [x1 - 0.72, y + 0.6, z + s], 0.014, INK.graphite, { n: 6, mat: MAT.metal });
    d.box(x1 - 0.42, y + 0.03, z + s, 0.13, 0.07, 0.11, INK.graphite, { mat: MAT.metal });
  }
  d.rod([top[0], top[1], z - 0.36], [top[0], top[1], z + 0.36], 0.034, INK.yellow, { n: 8, mat: MAT.signal });
  d.lathe([[0, 0], [0.001, 0]], INK.ink, { n: 3, edge: false });
  d.at(top[0], top[1] - 0.07, z, { rx: Math.PI / 2 }, () => d.lathe([[0, -0.03], [0.055, -0.03], [0.055, 0.03], [0, 0.03]], INK.graphite, { n: 14, mat: MAT.metal, rings: [1, 2] }));
  d.at(x1 + 0.1, y + 0.13, z, { rx: Math.PI / 2 }, () => {
    d.lathe([[0, -0.17], [0.13, -0.17], [0.13, -0.145], [0.08, -0.145], [0.08, 0.145], [0.13, 0.145], [0.13, 0.17], [0, 0.17]], [INK.graphite, INK.graphite, INK.graphite, INK.yellow, INK.graphite, INK.graphite, INK.graphite], { n: 16, mat: MAT.metal, rings: [1, 6] });
  });
  d.box(x1 - 0.1, y + 0.1, z - 0.34, 0.26, 0.2, 0.16, INK.white).box(x1 - 0.1, y + 0.14, z - 0.255, 0.16, 0.07, 0.01, INK.glass, { mat: MAT.glass });
  // Ramp up to the yard
  for (let i = 0; i < 12; i += 1) {
    const t = (i + 0.5) / 12;
    d.box(x0 - 0.2 + t * 0.42, y + t * (LAB.y - y) - 0.02, z, 0.052, 0.05, 0.44, INK.white, { edge: i % 2 === 0 });
  }
}

/** Architect's-model firs: a stick and a few stacked cones. */
export function trees(d: Draft) {
  const r = random(4871);
  let placed = 0;
  for (let i = 0; i < 2200 && placed < 92; i += 1) {
    const x = 3.6 + r() * 10.5, z = -8.4 + r() * 11.2, from = x - coast(z);
    if (from < 1.1 || Math.hypot(x - LIGHT.x, z - LIGHT.z) < 1.75 || Math.hypot(x - LAB.x, z - LAB.z) < 1.75) continue;
    if ((z > -0.2 && x < 6.5) || z > 2.6 || noise(x * 0.72 + 8, z * 0.72) < 0.44) continue;
    const y = height(x, z), slope = Math.hypot(height(x + 0.1, z) - y, height(x, z + 0.1) - y) / 0.1;
    if (slope > 1.05) continue;
    const s = 0.42 + r() * 0.5, tint = r() > 0.82 ? INK.silver : INK.fog;
    d.rod([x, y - 0.05, z], [x, y + s * 0.3, z], 0.017, INK.steel, { n: 4 });
    d.at(x, y, z, { ry: r() * 3 }, () => {
      for (let k = 0; k < 4; k += 1) {
        const b = s * (0.2 + k * 0.21), q = s * 0.27 * (1 - k * 0.21);
        d.lathe([[q, b], [0, b + s * 0.34]], tint, { n: 7, rings: k === 0 ? [0] : [] });
      }
    });
    placed += 1;
  }
}

/** Boulders along the surf and scattered over the seabed. */
export function rocks(d: Draft) {
  const r = random(90210);
  const t = (1 + Math.sqrt(5)) / 2;
  const V: Vec3[] = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
  const F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const stone = (x: number, z: number, s: number, tint: number) => {
    const y = height(x, z), a = r() * TAU, flat = 0.45 + r() * 0.4;
    const pts = V.map((v): Vec3 => {
      const k = (s / 1.9) * (0.72 + r() * 0.56);
      const px = v[0] * Math.cos(a) - v[2] * Math.sin(a), pz = v[0] * Math.sin(a) + v[2] * Math.cos(a);
      return [x + px * k, y + v[1] * k * flat + s * 0.12, z + pz * k];
    });
    for (const [i, j, k] of F) d.tri(pts[i], pts[j], pts[k], tint, MAT.clay);
  };
  for (let i = 0; i < 150; i += 1) {
    const z = -6 + r() * 9, x = coast(z) + (r() - 0.62) * 0.95;
    if (Math.abs(z - PIER.z) < 0.34 && x < 4) continue;
    stone(x, Math.min(z, 3.02), 0.06 + r() ** 3 * 0.26, r() > 0.5 ? INK.silver : INK.fog);
  }
  for (let i = 0; i < 110; i += 1) stone(-11 + r() * 12, -5 + r() * 8.05, 0.05 + r() ** 3.4 * 0.3, r() > 0.45 ? INK.silver : INK.grey);
}

/** Bull kelp, rooted on the shelf and floating at the surface. */
export function kelp(d: Draft) {
  const r = random(331);
  for (let i = 0; i < 34; i += 1) {
    const z = -2.4 + r() * 5.3, x = coast(z) - 0.9 - r() * 1.9, y = height(x, z);
    if (y > -0.9 || Math.abs(z - PIER.z) < 0.5) continue;
    const topY = -0.06 - r() * 0.22, n = 9, lean = (r() - 0.5) * 0.3, tint = r() > 0.5 ? INK.steel : INK.grey;
    const at = (t: number): Vec3 => [x + lean * t * t + Math.sin(t * 5 + i) * 0.035, y + (topY - y) * t, z + Math.sin(t * 4 + i * 2) * 0.03];
    for (let k = 0; k < n; k += 1) {
      const a = at(k / n), b = at((k + 1) / n), w = 0.0085;
      const A = k / n, B = (k + 1) / n;
      for (const [dx, dz] of [[w, 0], [0, w]]) {
        const q: [Vec3, number][] = [[[a[0] - dx, a[1], a[2] - dz], A], [[a[0] + dx, a[1], a[2] + dz], A], [[b[0] + dx, b[1], b[2] + dz], B], [[b[0] - dx, b[1], b[2] - dz], B]];
        for (const j of [0, 1, 2, 0, 2, 3]) d.raw(q[j][0], [0, 0.5, 0.86], tint, MAT.kelp, q[j][1]);
      }
    }
    const tip = at(1);
    for (let k = 0; k < 7; k += 1) {
      const a = r() * TAU, l = 0.16 + r() * 0.26, w = 0.016;
      const e: Vec3 = [tip[0] + Math.cos(a) * l, tip[1] - 0.05 - r() * 0.14, tip[2] + Math.sin(a) * l];
      const s: Vec3 = [-Math.sin(a) * w, 0, Math.cos(a) * w];
      for (const p of [[tip[0] - s[0], tip[1], tip[2] - s[2]], [tip[0] + s[0], tip[1], tip[2] + s[2]], e] as Vec3[]) d.raw(p, [0, 0.9, 0.4], tint, MAT.kelp, 1);
    }
    for (let k = 0; k < 8; k += 1) {
      const a = (TAU * k) / 8, b = (TAU * (k + 1)) / 8, q = 0.03;
      const up: Vec3 = [tip[0], tip[1] + q, tip[2]], dn: Vec3 = [tip[0], tip[1] - q * 1.3, tip[2]];
      const A: Vec3 = [tip[0] + Math.cos(a) * q, tip[1], tip[2] + Math.sin(a) * q], B: Vec3 = [tip[0] + Math.cos(b) * q, tip[1], tip[2] + Math.sin(b) * q];
      for (const p of [A, up, B]) d.raw(p, [Math.cos(a), 0.6, Math.sin(a)], INK.yellow, MAT.kelp, 1);
      for (const p of [A, B, dn]) d.raw(p, [Math.cos(a), -0.6, Math.sin(a)], INK.yellow, MAT.kelp, 1);
    }
  }
}
