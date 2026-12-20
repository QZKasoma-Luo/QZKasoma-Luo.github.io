// The crossing, drafted from end to end: port, three cable-stayed bridges, two
// islands, the tunnel between them, the hills behind the airport.
import type { Sheet } from '../../scene/draft';
import { clamp, mix, random, smooth } from '../../scene/math';
import type { Vec3 } from '../../scene/math';
import { INK, M, Pen } from '../kit/pen';
import type { Point } from '../kit/pen';
import { END, ISLES, TOWERS, TUBE, cut, deck, ground, isle, lantau } from './plan';

const X0 = -16, X1 = END + 20, FLOOR = -8;
const WIDE = 0.83;
const steps = (a: number, b: number, s: number) => { const n = Math.max(1, Math.round((b - a) / s)); return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n); };
/** The stretches where the road lies open below the ground of an island. */
const ramp = (x: number) => (x > 158 && x < TUBE.from) || (x > TUBE.to && x < 224);
const inTube = (x: number) => x >= TUBE.from && x <= TUBE.to;

/** Square post that narrows from one end to the other. Sizes are along x and z. */
function post(d: Pen, a: Vec3, sa: Point, b: Vec3, sb: Point, color: number = INK.white, mat: number = M.clay) {
  const ring = (p: Vec3, s: Point): Vec3[] => [[p[0] - s[0] / 2, p[1], p[2] - s[1] / 2], [p[0] + s[0] / 2, p[1], p[2] - s[1] / 2], [p[0] + s[0] / 2, p[1], p[2] + s[1] / 2], [p[0] - s[0] / 2, p[1], p[2] + s[1] / 2]];
  const u = ring(a, sa), v = ring(b, sb);
  for (let i = 0; i < 4; i += 1) {
    const j = (i + 1) % 4;
    d.quad(u[j], u[i], v[i], v[j], color, mat);
    d.line(u[i], v[i], INK.ink, 0.5).line(v[i], v[j], INK.ink, 0.45);
  }
  d.quad(v[3], v[2], v[1], v[0], color, mat).quad(u[0], u[1], u[2], u[3], color, mat);
}
const cable = (d: Pen, a: Vec3, b: Vec3) => d.rod(a, b, 0.0105, INK.snow, { n: 3, mat: M.metal });

function terrain(d: Pen) {
  const xs = steps(X0, X1, 0.5), rows = 34;
  const z = (x: number, j: number) => { const c = cut(x); return c - (c + 36) * (j / rows) ** 1.75; };
  const h = (x: number, zz: number) => {
    const g = ground(x, zz);
    // The trench of an open ramp is cut out of the island.
    return ramp(x) && zz > -1.18 ? Math.min(g, deck(x) - 0.04) : g;
  };
  const at = xs.map((x) => Array.from({ length: rows + 1 }, (_, j): Vec3 => { const q = z(x, j); return [x, h(x, q), q]; }));
  const normal = at.map((row, i) => row.map((_, j): Vec3 => {
    const a = at[Math.max(0, i - 1)][j], b = at[Math.min(xs.length - 1, i + 1)][j], c = row[Math.max(0, j - 1)], e = row[Math.min(rows, j + 1)];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - e[0], c[1] - e[1], c[2] - e[2]];
    const n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = Math.hypot(n[0], n[1], n[2]) || 1, s = n[1] < 0 ? -1 : 1;
    return [(s * n[0]) / l, (s * n[1]) / l, (s * n[2]) / l];
  }));
  for (let i = 0; i < xs.length - 1; i += 1) for (let j = 0; j < rows; j += 1) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const, y = (at[i][j][1] + at[i + 1][j + 1][1]) / 2;
    const color = y < -0.05 ? 0xc3cbcb : y < 0.62 ? 0xe9ebe6 : 0xdfe3dd;
    d.soft(q.map(([a, b]) => at[a][b]), q.map(([a, b]) => normal[a][b]), color, M.ground);
  }
  // The cut face, with the road and the tunnel left open
  const face = (a: number, b: number, top: [number, number], low: [number, number]) => {
    if (top[0] <= low[0] && top[1] <= low[1]) return;
    d.quad([a, low[0], cut(a)], [b, low[1], cut(b)], [b, top[1], cut(b)], [a, top[0], cut(a)], INK.silver, M.strata);
  };
  const fine = steps(X0, X1, 0.5);
  for (let i = 0; i < fine.length - 1; i += 1) {
    const a = fine[i], b = fine[i + 1], mid = (a + b) / 2, g: [number, number] = [h(a, cut(a)), h(b, cut(b))];
    if (inTube(mid)) {
      face(a, b, g, [deck(a) + 0.47, deck(b) + 0.47]);
      face(a, b, [deck(a) - 0.1, deck(b) - 0.1], [FLOOR, FLOOR]);
    } else if (ramp(mid)) face(a, b, [deck(a) - 0.1, deck(b) - 0.1], [FLOOR, FLOOR]);
    else face(a, b, g, [FLOOR, FLOOR]);
    const open = ramp(mid);
    d.line([a, open ? deck(a) - 0.1 : g[0], cut(a) + 0.004], [b, open ? deck(b) - 0.1 : g[1], cut(b) + 0.004], INK.ink, 0.9);
  }
}

function hills(d: Pen) {
  const nx = 104, nz = 66, x = (i: number) => 240 + (i / nx) * 44, z = (j: number) => -8.6 - (j / nz) * 27.4;
  const at = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: nz + 1 }, (_, j): Vec3 => [x(i), 0.3 + lantau(x(i), z(j)), z(j)]));
  const e = 0.2, n = at.map((row) => row.map(([a, , b]): Vec3 => { const u = lantau(a - e, b) - lantau(a + e, b), v = lantau(a, b - e) - lantau(a, b + e), l = Math.hypot(u, 2 * e, v); return [u / l, (2 * e) / l, v / l]; }));
  for (let i = 0; i < nx; i += 1) for (let j = 0; j < nz; j += 1) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const;
    if (q.every(([a, b]) => at[a][b][1] < 0.36)) continue;
    d.soft(q.map(([a, b]) => at[a][b]), q.map(([a, b]) => n[a][b]), 0xdfe3dd, M.ground);
  }
}

function carriageway(d: Pen) {
  // On land the road is a strip on the ground.
  for (const [from, to] of [[-16, 13], [153.4, 158.2], [223.8, 228.6]]) for (const a of steps(from, to, 0.6).slice(0, -1)) {
    const b = Math.min(to, a + 0.6 + 1e-6), front = Math.min(WIDE, cut(a) - 0.002), p = (x: number, z: number): Vec3 => [x, deck(x) + 0.006, z];
    d.quad(p(a, front), p(b, Math.min(WIDE, cut(b) - 0.002)), p(b, -WIDE), p(a, -WIDE), 0x59636c, M.road);
    d.line(p(a, -WIDE), p(b, -WIDE), INK.ink, 0.5).line(p(a, front), p(b, front), INK.ink, 0.5);
  }
  const girder = (from: number, to: number) => {
    const xs = steps(from, to, 0.8);
    for (let i = 0; i < xs.length - 1; i += 1) {
      const a = xs[i], b = xs[i + 1], y = deck(a), v = deck(b), s = (z: number, h: number, k: 0 | 1): Vec3 => [k ? b : a, (k ? v : y) + h, z];
      const strip = (z0: number, h0: number, z1: number, h1: number, color: number, mat: number) => d.quad(s(z0, h0, 0), s(z0, h0, 1), s(z1, h1, 1), s(z1, h1, 0), color, mat);
      strip(WIDE, 0, -WIDE, 0, 0x59636c, M.road);
      for (const k of [1, -1]) {
        strip(k * (WIDE + 0.07), 0.07, k * WIDE, 0.07, INK.white, M.clay);
        strip(k * (WIDE + 0.07), -0.03, k * (WIDE + 0.07), 0.07, INK.white, M.clay);
        strip(k * WIDE, 0.07, k * WIDE, 0, INK.white, M.clay);
        strip(k * 0.46, -0.2, k * (WIDE + 0.07), -0.03, INK.fog, M.clay);
        d.line(s(k * (WIDE + 0.07), 0.07, 0), s(k * (WIDE + 0.07), 0.07, 1), INK.ink, 0.75).line(s(k * (WIDE + 0.07), -0.03, 0), s(k * (WIDE + 0.07), -0.03, 1), INK.ink, 0.6).line(s(k * 0.46, -0.2, 0), s(k * 0.46, -0.2, 1), INK.ink, 0.5);
      }
      strip(-0.46, -0.2, 0.46, -0.2, INK.silver, M.clay);
      strip(0.025, 0.05, -0.025, 0.05, INK.fog, M.clay);
      strip(0.025, 0, 0.025, 0.05, INK.fog, M.clay);
    }
  };
  girder(12.6, 154);
  girder(228, X1);
  // Piers, farther apart where a tower carries the deck
  const held = (x: number) => Object.values(TOWERS).some((t) => x > t[0] - 4.6 && x < t[t.length - 1] + 4.6);
  for (let x = 18.4; x < X1; x += 3.4) {
    if ((x > 152 && x < 231) || held(x)) continue;
    const y = deck(x) - 0.2, g = Math.max(-2.6, ground(x, 0) - 0.3), land = ground(x, 0) > 0;
    d.at(x, 0, 0, null, () => {
      post(d, [0, land ? g : 0.06, 0], [0.26, 0.62], [0, y - 0.12, 0], [0.24, 0.56], INK.white);
      post(d, [0, y - 0.13, 0], [0.26, 0.6], [0, y, 0], [0.3, 1.02], INK.white);
      if (land) return;
      d.block(0, 0, 0, 0.72, 0.16, 1.16, 0.05, INK.fog, { edge: true });
      for (const [px, pz] of [[-0.22, -0.4], [0.22, -0.4], [-0.22, 0], [0.22, 0], [-0.22, 0.4], [0.22, 0.4]]) d.rod([px, g, pz], [px, -0.05, pz], 0.06, INK.silver, { n: 6 });
    });
  }
  // Lamps
  for (let x = 17; x < X1; x += 2.2) if (x < 153 || x > 229) for (const k of [1, -1]) {
    const y = deck(x), z = k * (WIDE + 0.035);
    d.rod([x, y + 0.06, z], [x, y + 0.56, z], 0.0085, INK.steel, { n: 4, mat: M.metal }).rod([x, y + 0.56, z], [x, y + 0.585, z - k * 0.2], 0.007, INK.steel, { n: 4, mat: M.metal });
  }
}

function pad(d: Pen, x: number, w: number, deep: number) {
  d.at(x, 0, 0, null, () => {
    d.block(0, 0.02, 0, w, 0.34, deep, 0.1, INK.white, { edge: true });
    d.block(0, 0.05, 0, w + 0.06, 0.07, deep + 0.06, 0.03, INK.yellow, { mat: M.signal });
    const g = ground(x, 0) - 0.5;
    for (let i = 0; i < 4; i += 1) for (let j = 0; j < 6; j += 1) d.rod([(i / 3 - 0.5) * (w - 0.4), g, (j / 5 - 0.5) * (deep - 0.4)], [(i / 3 - 0.5) * (w - 0.4), -0.1, (j / 5 - 0.5) * (deep - 0.4)], 0.08, INK.silver, { n: 6 });
  });
}

/** Qingzhou: two portal towers, 163 m. */
function qingzhou(d: Pen) {
  for (const x of TOWERS.qingzhou) {
    const y = deck(x);
    pad(d, x, 2, 4);
    for (const k of [1, -1]) {
      post(d, [x, 0.15, k * 1.46], [0.56, 0.46], [x, y - 0.3, k * 1.2], [0.5, 0.36], INK.snow);
      post(d, [x, y - 0.3, k * 1.2], [0.5, 0.36], [x, 8.15, k * 0.84], [0.32, 0.26], INK.snow);
      d.rod([x, 8.15, k * 0.84], [x, 8.5, k * 0.84], 0.012, INK.steel, { n: 4, mat: M.metal });
    }
    d.block(x, y - 0.34, 0, 0.42, 0.26, 2.2, 0.04, INK.snow, { edge: true });
    const end = [TOWERS.qingzhou[0] - 9.6, TOWERS.qingzhou[1] + 9.6], mid = 122;
    for (const side of [-1, 1]) for (let i = 0; i < 13; i += 1) {
      const t = i / 12, reach = mix(1.1, side * (x < mid ? 1 : -1) > 0 ? 8.5 : 9.2, t), q = clamp(x + side * reach, end[0], end[1]), top = mix(5.1, 7.85, t ** 0.8);
      for (const k of [1, -1]) cable(d, [x + side * 0.12, top, k * mix(1.2, 0.84, (top - y) / (8.15 - y))], [q, deck(q) + 0.06, k * (WIDE + 0.05)]);
    }
  }
}
/** The knot between the legs: crossing bars woven over and under. */
function knot(d: Pen) {
  for (const x of TOWERS.qingzhou) {
    const bar = (a: Point, b: Point, w = 0.1, lift = 0) => {
      const u = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(u[0], u[1]), n = [(-u[1] / l) * w * 0.5, (u[0] / l) * w * 0.5], t = 0.07;
      const p = (q: Point, s: number, e: number): Vec3 => [x + lift + e * t, q[1] + n[1] * s, q[0] + n[0] * s];
      for (const e of [1, -1]) {
        d.quad(p(a, -1, e), p(b, -1, e), p(b, 1, e), p(a, 1, e), INK.snow, M.clay).quad(p(a, 1, e), p(b, 1, e), p(b, -1, e), p(a, -1, e), INK.snow, M.clay);
        d.line(p(a, 1, e), p(b, 1, e), INK.ink, 0.6).line(p(a, -1, e), p(b, -1, e), INK.ink, 0.6);
      }
      for (const s of [1, -1]) d.quad(p(a, s, -1), p(b, s, -1), p(b, s, 1), p(a, s, 1), INK.snow, M.clay);
    };
    const y0 = 5.95, y1 = 7.55, h = y1 - y0, w = (y: number) => mix(1.2, 0.84, (y - 2.4) / 5.75) - 0.1;
    bar([-w(y0), y0], [w(y0), y0], 0.14);
    bar([-w(y1), y1], [w(y1), y1], 0.14);
    // Three strands each way; they cross into the diamond of a knot.
    for (const k of [0.16, 0.5, 0.84]) {
      const a = y0 + h * k;
      for (const s of [1, -1]) {
        const z = w(a) * s, run = Math.min(h * (1 - k), w(a) * 2), run2 = Math.min(h * k, w(a) * 2);
        bar([z, a], [z - s * run, a + run], 0.075, 0.03 * s);
        bar([z, a], [z - s * run2, a - run2], 0.075, -0.03 * s);
      }
    }
    bar([-0.32, y0 + h / 2], [0, y0 + h / 2 + 0.32], 0.1); bar([0, y0 + h / 2 + 0.32], [0.32, y0 + h / 2], 0.1); bar([0.32, y0 + h / 2], [0, y0 + h / 2 - 0.32], 0.1); bar([0, y0 + h / 2 - 0.32], [-0.32, y0 + h / 2], 0.1);
  }
}

/** Outline of a dolphin standing on its tail, 1 unit tall, back towards +x. */
function dolphin(): Point[] {
  const at = (t: number): { x: number; y: number; r: number } => {
    const r = t < 0.12 ? mix(0.052, 0.05, t / 0.12) : t < 0.6 ? mix(0.05, 0.118, smooth(0.12, 0.6, t)) : t < 0.84 ? mix(0.118, 0.088, smooth(0.6, 0.84, t)) : mix(0.088, 0.02, ((t - 0.84) / 0.16) ** 0.75);
    return { x: 0.27 * Math.sin(Math.PI * Math.min(1, t * 1.06)) - 0.1 * smooth(0.78, 1, t), y: t, r };
  };
  const n = 44, back: Point[] = [], belly: Point[] = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n, a = at(Math.max(0, t - 0.01)), b = at(Math.min(1, t + 0.01)), c = at(t), l = Math.hypot(b.x - a.x, b.y - a.y), nx = (b.y - a.y) / l, ny = -(b.x - a.x) / l;
    // Dorsal fin on the back, a flipper in front
    const fin = t > 0.46 && t < 0.62 ? 0.12 * ((0.62 - t) / 0.16) ** 0.7 * smooth(0.46, 0.485, t) : 0;
    const flip = t > 0.6 && t < 0.72 ? 0.09 * ((0.72 - t) / 0.12) ** 0.8 * smooth(0.6, 0.62, t) : 0;
    back.push([c.x + nx * (c.r + fin), c.y + ny * (c.r + fin) - fin * 0.5]);
    belly.push([c.x - nx * (c.r + flip), c.y - ny * (c.r + flip) - flip * 0.8]);
  }
  return [...back, ...belly.reverse()];
}
const DOLPHIN = dolphin();
/** Jianghai: three towers shaped like dolphins, the middle one 106 m. */
function jianghai(d: Pen) {
  TOWERS.jianghai.forEach((x, i) => {
    const y = deck(x), top = i === 1 ? 5.3 : 5.05;
    pad(d, x, 1.5, 2.9);
    post(d, [x, 0.15, 0], [0.5, 1.3], [x, y - 0.2, 0], [0.44, 0.94], INK.snow);
    for (const side of [-1, 1]) for (let k = 0; k < 7; k += 1) {
      const t = k / 6, q = x + side * mix(1, 4.5, t), h = mix(y + 1.15, top - 0.7, t);
      cable(d, [x + 0.95 * Math.sin(Math.PI * ((h - y) / (top - y))) * 0.9, h, 0], [q, deck(q) + 0.05, 0]);
    }
  });
}
function dolphins(d: Pen) {
  TOWERS.jianghai.forEach((x, i) => {
    const y = deck(x), tall = (i === 1 ? 5.3 : 5.05) - y + 0.1;
    d.at(x, y - 0.1, 0, null, () => {
      d.cut(DOLPHIN.map(([a, b]): Point => [a * tall, b * tall]), [], -0.2, 0.2, INK.snow, { bevel: 0.07, smooth: 0.6, mat: M.paint });
      d.block(0.05, 0.1, 0, 0.62, 0.3, 0.34, 0.06, INK.white, { edge: true });
    });
  });
}

/** Jiuzhou: two masts with a sail each, 120 m. */
function jiuzhou(d: Pen) {
  for (const [i, x] of TOWERS.jiuzhou.entries()) {
    const y = deck(x), out = i ? 1 : -1;
    pad(d, x, 1.5, 2.7);
    post(d, [x, 0.15, 0], [0.6, 1.2], [x, y - 0.2, 0], [0.5, 0.9], INK.snow);
    post(d, [x, y - 0.2, 0], [0.36, 0.3], [x - out * 0.12, 6, 0], [0.2, 0.2], INK.snow);
    for (const side of [-1, 1]) for (let k = 0; k < 8; k += 1) {
      const t = k / 7, q = x + side * mix(1.2, 4.9, t), h = mix(y + 1.2, 5.7, t);
      cable(d, [x - out * 0.12 * ((h - y) / (6 - y)), h, 0], [q, deck(q) + 0.05, 0]);
    }
  }
}
function sails(d: Pen) {
  for (const [i, x] of TOWERS.jiuzhou.entries()) {
    const y = deck(x), out = i ? 1 : -1, top = 6, h = top - y;
    // The leech of the sail is a curved box girder, stiffened by battens.
    const curve = (t: number): Point => [x + out * (1.5 * Math.sin(Math.PI * t ** 0.82) * (1 - 0.18 * t) - 0.12 * t), y + 0.1 + (h - 0.1) * t];
    const n = 26, outer = Array.from({ length: n + 1 }, (_, k) => curve(k / n)), thick = (t: number) => 0.17 * (1 - 0.55 * t) + 0.02;
    const inner = outer.map(([px, py], k): Point => { const t = k / n, a = curve(Math.max(0, t - 0.02)), b = curve(Math.min(1, t + 0.02)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [px - ((b[1] - a[1]) / l) * thick(t) * out, py + ((b[0] - a[0]) / l) * thick(t) * out]; });
    d.at(0, 0, 0, null, () => {
      for (let k = 0; k < n; k += 1) {
        const t = k / n, w0 = mix(0.26, 0.09, t), w1 = mix(0.26, 0.09, (k + 1) / n), q = (p: Point, z: number): Vec3 => [p[0], p[1], z];
        for (const s of [1, -1]) {
          d.quad(q(outer[k], s * w0), q(outer[k + 1], s * w1), q(inner[k + 1], s * w1), q(inner[k], s * w0), INK.snow, M.paint);
          d.line(q(outer[k], s * w0), q(outer[k + 1], s * w1), INK.ink, 0.6).line(q(inner[k], s * w0), q(inner[k + 1], s * w1), INK.ink, 0.5);
        }
        d.quad(q(outer[k], -w0), q(outer[k + 1], -w1), q(outer[k + 1], w1), q(outer[k], w0), INK.snow, M.paint);
        d.quad(q(inner[k], w0), q(inner[k + 1], w1), q(inner[k + 1], -w1), q(inner[k], -w0), INK.white, M.paint);
      }
      for (let k = 2; k < 13; k += 1) {
        const t = k / 13, p = curve(t), m = x - out * 0.12 * t;
        d.box((p[0] + m) / 2, p[1], 0, Math.abs(p[0] - m), 0.035, 0.1, INK.snow, { edge: false });
      }
    });
  }
}

/** Lens outline: two arcs that meet in points, like a shell seen from above. */
const lens = (x: number, z: number, a: number, b: number, n = 22): Point[] => [...Array.from({ length: n }, (_, i): Point => { const t = i / n; return [x - a + 2 * a * t, z - b * Math.sin(Math.PI * t) ** 0.8]; }), ...Array.from({ length: n }, (_, i): Point => { const t = i / n; return [x + a - 2 * a * t, z + b * Math.sin(Math.PI * t) ** 0.8]; })];

function islands(d: Pen) {
  const r = random(11);
  ISLES.forEach((s, side) => {
    // Armour stone along the water line
    for (let k = 0; k < 3400; k += 1) {
      const x = s.x + (r() * 2 - 1) * (s.a + 1.4), z = s.z + (r() * 2 - 1) * (s.b + 1.4), q = isle(x, z);
      if (q > 0.02 || q < -0.72 || z > cut(x) - 0.12) continue;
      const g = ground(x, z), e = 0.1 + r() * 0.13;
      d.at(x, g + e * 0.2, z, { ry: r() * 6, rx: r() * 2, rz: r() * 2 }, () => d.box(0, 0, 0, e, e * 0.8, e, r() < 0.5 ? INK.fog : INK.silver, { edge: r() < 0.4 }));
    }
    // Walls of the ramp, and the portal
    const [from, to] = side ? [TUBE.to, 224] : [158, TUBE.from], xs = steps(from, to, 0.4);
    for (let i = 0; i < xs.length - 1; i += 1) {
      const a = xs[i], b = xs[i + 1], z = -1.02;
      d.quad([a, deck(a) - 0.04, z], [b, deck(b) - 0.04, z], [b, 0.5, z], [a, 0.5, z], INK.white);
      d.quad([a, 0.5, z], [b, 0.5, z], [b, 0.5, z - 0.3], [a, 0.5, z - 0.3], INK.snow);
      d.line([a, 0.5, z], [b, 0.5, z], INK.ink, 0.8);
      if (i % 3 === 0) d.line([a, deck(a), z + 0.004], [a, 0.5, z + 0.004], INK.ink, 0.3);
    }
    const p = side ? TUBE.to : TUBE.from, y = deck(p);
    d.box(p, (y + 0.4 + 0.5) / 2, -0.2, 0.12, 0.5 - y - 0.4, 1.64, INK.white);
    // Light frames: the eye gets used to the dark on the way in.
    for (let i = 0; i < 15; i += 1) {
      const x = side ? mix(TUBE.to + 0.2, 222.6, (i / 14) ** 1.25) : mix(TUBE.from - 0.2, 159.4, (i / 14) ** 1.25), top = mix(1.15, 0.86, i / 14);
      const arc = Array.from({ length: 9 }, (_, k): Vec3 => { const t = k / 8; return [x, 0.5 + (top - 0.02) * Math.sin((Math.PI / 2) * Math.min(1, t * 1.15)) ** 0.7, -1.16 + 1.78 * t]; });
      for (let k = 0; k < 8; k += 1) d.rod(arc[k], arc[k + 1], 0.024, INK.snow, { n: 4 });
    }
    // Terraced building with long curved roofs
    const bx = side ? 221 : 162, bz = -2.95, long = side ? 5.6 : 4.4, floors = side ? 5 : 4;
    for (let k = 0; k < floors; k += 1) {
      const t = k / floors, y0 = 0.46 + k * 0.3, a = long * (1 - t * 0.58), b = 1.18 * (1 - t * 0.42), shift = (side ? -1 : 1) * t * 1.1;
      d.raise(lens(bx + shift, bz, a * 0.94, b * 0.86), [], y0, y0 + 0.2, 0xdfe6ea, { mat: M.facade, ink: 0.3 });
      d.raise(lens(bx + shift, bz, a, b), [], y0 + 0.2, y0 + 0.3, INK.snow, { ink: 0.6 });
    }
    d.rod([bx + (side ? -1 : 1) * 0.9, 0.46 + floors * 0.3, bz], [bx + (side ? -1 : 1) * 0.9, 2.7 + side * 0.5, bz], 0.02, INK.steel, { mat: M.metal, n: 5 });
    for (let k = 0; k < 70; k += 1) {
      const x = s.x + (r() * 2 - 1) * s.a, z = s.z - r() * s.b, q = isle(x, z);
      if (q < 0.35 || Math.abs(x - bx) < long + 0.2 && Math.abs(z - bz) < 1.4 || z > -1.5) continue;
      tree(d, x, 0.46, z, 0.3 + r() * 0.2, r);
    }
  });
}
function tree(d: Pen, x: number, y: number, z: number, s: number, r: () => number) {
  d.at(x, y, z, { ry: r() * 6, s }, () => {
    d.rod([0, 0, 0], [0, 0.4, 0], 0.04, INK.grey, { n: 4, mat: M.leaf });
    d.turn([[0.06, 0.3], [0.3, 0.44], [0.36, 0.66], [0.24, 0.9], [0, 1]], [0xc3cac4, 0xb8c1bd, 0xcfd5cd][Math.floor(r() * 3)], { n: 6, mat: M.leaf, edge: false, crease: 2 });
  });
}

/** The immersed tube, with its front wall taken away. */
function tube(d: Pen) {
  const xs = steps(TUBE.from, TUBE.to, 0.5);
  for (let i = 0; i < xs.length - 1; i += 1) {
    const a = xs[i], b = xs[i + 1], p = (k: 0 | 1, h: number, z: number): Vec3 => [k ? b : a, deck(k ? b : a) + h, z], front = 0.62;
    const wall = (z: number, h0: number, h1: number, color: number, mat: number) => d.quad(p(0, h0, z), p(1, h0, z), p(1, h1, z), p(0, h1, z), color, mat);
    d.quad(p(0, 0, front), p(1, 0, front), p(1, 0, 0), p(0, 0, 0), 0x59636c, M.road);
    d.quad(p(0, 0, -0.12), p(1, 0, -0.12), p(1, 0, -0.9), p(0, 0, -0.9), 0x59636c, M.road);
    wall(0, 0, 0.4, 0xf4f5f2, M.board);
    wall(-0.9, 0, 0.4, 0xe3e6e4, M.board);
    d.quad(p(0, 0.4, 0), p(1, 0.4, 0), p(1, 0.4, front), p(0, 0.4, front), 0x9aa5ac, M.clay);
    d.quad(p(0, 0.4, -0.9), p(1, 0.4, -0.9), p(1, 0.4, -0.12), p(0, 0.4, -0.12), 0x9aa5ac, M.clay);
    // Concrete cut by the section plane is drawn solid.
    wall(front + 0.003, 0.4, 0.47, INK.graphite, M.clay);
    wall(front + 0.003, -0.1, 0, INK.graphite, M.clay);
    d.line(p(0, 0.47, front + 0.006), p(1, 0.47, front + 0.006), INK.ink, 0.9).line(p(0, -0.1, front + 0.006), p(1, -0.1, front + 0.006), INK.ink, 0.9).line(p(0, 0.4, 0.006), p(1, 0.4, 0.006), INK.ink, 0.6).line(p(0, 0, 0.006), p(1, 0, 0.006), INK.ink, 0.7);
  }
  for (let x = TUBE.from + 1.2; x < TUBE.to; x += 4.5) {
    // A joint between two elements, a door to the gallery, a pair of fans
    const y = deck(x);
    d.box(x, y + 0.435, 0.31, 0.05, 0.09, 0.64, INK.yellow, { mat: M.signal, edge: false }).box(x, y - 0.05, 0.31, 0.05, 0.11, 0.64, INK.yellow, { mat: M.signal, edge: false });
    d.line([x, y, 0.008], [x, y + 0.4, 0.008], INK.ink, 0.8);
    const q = x + 1.7, w = deck(q);
    d.box(q, w + 0.1, 0.008, 0.07, 0.17, 0.016, INK.graphite, { edge: true }).box(q, w + 0.215, 0.01, 0.07, 0.025, 0.02, 0x9fe0b8, { mat: M.lamp, edge: false });
    const f = x + 3.2, v = deck(f);
    for (const z of [0.2, 0.42]) d.at(f, v + 0.345, z, { rz: Math.PI / 2 }, () => d.turn([[0, -0.16], [0.035, -0.16], [0.04, -0.13], [0.04, 0.13], [0.035, 0.16], [0, 0.16]], INK.silver, { n: 10, mat: M.brushed, edge: false }));
  }
}

function port(d: Pen) {
  const r = random(5);
  // The crossing hall: one wide roof that rises and falls
  const rows = Array.from({ length: 13 }, (_, i) => Array.from({ length: 25 }, (_, j): Vec3 => {
    const u = j / 24, v = i / 12, x = -5 + 15 * u, z = -1.9 - 5.4 * v;
    return [x, 1.46 + 0.22 * Math.sin(u * Math.PI * 3) * (0.5 + 0.5 * Math.cos(v * Math.PI)) + 0.34 * Math.sin(Math.PI * v) - 0.3 * Math.abs(u * 2 - 1) ** 4, z];
  }));
  d.net(rows, INK.snow);
  d.net(rows.map((row) => row.map(([x, y, z]): Vec3 => [x, y - 0.07, z])).reverse(), INK.fog);
  for (let j = 0; j < 24; j += 1) d.line(rows[0][j], rows[0][j + 1], INK.ink, 0.9).line(rows[12][j], rows[12][j + 1], INK.ink, 0.5);
  d.raise([[-4.4, -2.3], [9.4, -2.3], [9.4, -6.9], [-4.4, -6.9]], [], 0.46, 1.22, 0xdfe6ea, { mat: M.facade, ink: 0.3 });
  for (let i = 0; i < 12; i += 1) { const u = i / 11; d.rod([-4.7 + 14.4 * u, 0.46, -2.04], [-4.7 + 14.4 * u, 1.42 + 0.2 * Math.sin(u * Math.PI * 3), -2.04], 0.035, INK.white, { n: 6 }); }
  // The city behind
  for (let k = 0; k < 130; k += 1) {
    const x = -16 + r() * 36, z = -9.4 - r() * 19, w = 0.7 + r() * 0.8, e = 0.7 + r() * 0.7, h = (1.4 + r() ** 2 * 6.4) * smooth(21, 10, x);
    if (ground(x, z) < 0.3 || ground(x + w, z) < 0.3 || h < 0.8) continue;
    d.raise([[x, z], [x + w, z], [x + w, z - e], [x, z - e]], [], 0.4, 0.4 + h, INK.snow, { mat: M.facade, ink: 0.45 });
    if (h > 3) d.box(x + w / 2, 0.46 + h + 0.08, z - e / 2, w * 0.5, 0.16, e * 0.5, INK.white, { edge: true });
  }
  for (let k = 0; k < 60; k += 1) { const x = -15 + r() * 29, z = -1.5 - r() * 7.6; if (ground(x, z) > 0.4 && (z < -7.4 || x > 10.2 || x < -5.4)) tree(d, x, 0.46, z, 0.3 + r() * 0.24, r); }
}

function airliner(d: Pen, color: number = INK.snow) {
  // Nose towards +x
  d.at(0, 0, 0, { rz: -Math.PI / 2 }, () => d.turn([[0, 0.92], [0.06, 0.88], [0.1, 0.74], [0.11, 0.5], [0.11, -0.4], [0.07, -0.74], [0.02, -0.92], [0, -0.93]], color, { n: 12, mat: M.paint, edge: false, crease: 1.4 }));
  for (const k of [1, -1]) {
    d.poly([[0.3, -0.03, k * 0.08], [0.04, -0.03, k * 0.08], [-0.4, 0.03, k * 1], [-0.26, 0.03, k * 1]], color, M.paint).poly([[-0.26, 0.032, k * 1], [-0.4, 0.032, k * 1], [0.04, -0.028, k * 0.08], [0.3, -0.028, k * 0.08]], color, M.paint);
    d.line([0.3, -0.03, k * 0.08], [-0.26, 0.03, k * 1], INK.ink, 0.7).line([-0.4, 0.03, k * 1], [0.04, -0.03, k * 0.08], INK.ink, 0.7);
    d.poly([[-0.66, 0.03, k * 0.04], [-0.8, 0.03, k * 0.04], [-0.96, 0.05, k * 0.36], [-0.88, 0.05, k * 0.36]], color, M.paint);
    d.at(0.1, -0.09, k * 0.36, { rz: -Math.PI / 2 }, () => d.turn([[0, 0.14], [0.045, 0.14], [0.05, 0.06], [0.035, -0.12], [0, -0.12]], INK.silver, { n: 8, edge: false, mat: M.brushed }));
  }
  d.poly([[-0.6, 0.08, 0.008], [-0.84, 0.46, 0.008], [-0.98, 0.46, 0.008], [-0.9, 0.06, 0.008]], INK.yellow, M.signal).poly([[-0.9, 0.06, -0.008], [-0.98, 0.46, -0.008], [-0.84, 0.46, -0.008], [-0.6, 0.08, -0.008]], INK.yellow, M.signal);
}
function airport(d: Pen) {
  const r = random(9);
  d.flat([[242, -4.1], [282, -4.1], [282, -4.9], [242, -4.9]], [], 0.425, 0x7d8890, { mat: M.road });
  const rows = Array.from({ length: 7 }, (_, i) => Array.from({ length: 21 }, (_, j): Vec3 => { const u = j / 20, v = i / 6; return [247 + 13 * u, 0.95 + 0.5 * Math.sin(Math.PI * v) * (0.8 + 0.2 * Math.cos(u * Math.PI * 8)), -5.7 - 1.7 * v]; }));
  d.net(rows, INK.snow);
  for (let j = 0; j < 20; j += 1) d.line(rows[0][j], rows[0][j + 1], INK.ink, 0.8);
  d.raise([[247.3, -5.9], [259.7, -5.9], [259.7, -7.2], [247.3, -7.2]], [], 0.4, 0.98, 0xdfe6ea, { mat: M.facade, ink: 0.3 });
  for (let i = 0; i < 6; i += 1) d.at(248.4 + i * 2.2, 0.62, -5.25, { ry: -Math.PI / 2 + 0.5, s: 0.62 }, () => airliner(d));
  for (let k = 0; k < 46; k += 1) {
    const x = 262 + r() * 18, z = -6.4 - r() * 4, h = 2.4 + r() * 3.4, w = 0.6 + r() * 0.3, g = ground(x, z);
    if (g < 0.3 || g > 2) continue;
    d.raise([[x, z], [x + w, z], [x + w, z - w], [x, z - w]], [], g - 0.2, g + h, INK.snow, { mat: M.facade, ink: 0.4 });
  }
}

// ---- things that move -------------------------------------------------------
function coach(d: Pen) {
  // 12 m long, nose towards +x
  d.block(0, 0.1, 0, 0.6, 0.145, 0.13, 0.026, INK.yellow, { mat: M.signal, edge: true, k: 2 });
  d.box(0.01, 0.125, 0, 0.555, 0.05, 0.1325, 0x14222c, { mat: M.glass, edge: false });
  d.box(0.298, 0.115, 0, 0.012, 0.075, 0.11, 0x14222c, { mat: M.glass, edge: false });
  d.box(-0.04, 0.18, 0, 0.34, 0.014, 0.09, INK.graphite, { edge: false });
  for (const x of [-0.19, 0.2]) for (const z of [-0.06, 0.06]) d.at(x, 0.032, z, { rx: Math.PI / 2 }, () => d.turn([[0, -0.012], [0.032, -0.012], [0.032, 0.012], [0, 0.012]], INK.ink, { n: 10, mat: M.rubber, edge: false }));
}
function car(d: Pen) {
  d.block(0, 0.035, 0, 0.22, 0.045, 0.092, 0.016, INK.white, { mat: M.paint });
  d.block(-0.01, 0.065, 0, 0.12, 0.04, 0.08, 0.016, 0x1c2b36, { mat: M.glass });
}
function lorry(d: Pen) {
  d.box(-0.06, 0.12, 0, 0.5, 0.17, 0.126, INK.white, { edge: true });
  d.block(0.245, 0.1, 0, 0.1, 0.14, 0.12, 0.018, INK.graphite, { mat: M.paint, edge: true });
  d.box(0, 0.026, 0, 0.56, 0.02, 0.1, INK.ink, { edge: false });
}
function ship(d: Pen) {
  const r = random(21), hull = (w: number, l: number): Point[] => [[-l, -w], [l * 0.72, -w], [l * 0.9, -w * 0.6], [l, 0], [l * 0.9, w * 0.6], [l * 0.72, w], [-l, w], [-l * 1.02, 0]];
  d.raise(hull(0.62, 4.4), [], -0.5, 0.06, 0x7f8a92, { ink: 0.5 }).raise(hull(0.66, 4.5), [], 0.06, 0.5, INK.graphite, { ink: 0.7, roof: INK.silver });
  d.raise(hull(0.67, 4.52), [], 0.02, 0.07, INK.yellow, { mat: M.signal, edge: false });
  const tones = [INK.white, INK.white, INK.silver, INK.fog, INK.grey, INK.yellow, INK.coral, INK.steel];
  for (let i = 0; i < 17; i += 1) {
    if (i === 3 || i === 4) continue;
    const high = 2 + Math.floor(r() * 3);
    for (let j = 0; j < 5; j += 1) for (let k = 0; k < high - (j % 4 === 0 ? 1 : 0); k += 1) d.box(-3.9 + i * 0.44, 0.58 + k * 0.15, (j - 2) * 0.235, 0.41, 0.142, 0.222, tones[Math.floor(r() * tones.length)], { edge: j === 4 || k === high - 1 });
  }
  d.box(-2.4, 0.98, 0, 0.5, 0.98, 1.2, INK.snow).box(-2.36, 1.36, 0, 0.5, 0.1, 1.22, 0x1c2b36, { mat: M.glass, edge: false }).box(-2.4, 1.6, 0, 0.16, 0.24, 0.2, INK.yellow, { mat: M.signal });
  d.rod([-2.2, 1.46, 0], [-2.2, 2, 0], 0.014, INK.steel, { n: 4, mat: M.metal });
}
function boat(d: Pen) {
  d.raise([[-0.34, -0.1], [0.2, -0.11], [0.42, 0], [0.2, 0.11], [-0.34, 0.1]], [], -0.05, 0.1, INK.white, { ink: 0.7 });
  d.box(-0.12, 0.18, 0, 0.24, 0.16, 0.14, INK.snow).box(-0.08, 0.2, 0, 0.22, 0.05, 0.145, 0x1c2b36, { mat: M.glass, edge: false });
  d.rod([0.08, 0.1, 0], [0.08, 0.5, 0], 0.008, INK.steel, { n: 4, mat: M.metal }).rod([0.08, 0.46, 0], [-0.2, 0.28, 0], 0.005, INK.steel, { n: 3, mat: M.metal });
}
function swimmer(d: Pen) {
  // The dolphin of the towers, lying down and full round
  d.at(-0.42, 0, 0, { rz: -Math.PI / 2 }, () => d.cut(DOLPHIN.map(([a, b]): Point => [-a * 0.84 + 0.1, b * 0.84]), [], -0.06, 0.06, 0xf2e9e6, { bevel: 0.05, smooth: 0.8, mat: M.paint, edge: false }));
}

export interface Model {
  land: Sheet; road: Sheet; towers: Sheet; sail: Sheet; fish: Sheet; knot: Sheet; islands: Sheet; tube: Sheet; ends: Sheet;
  coach: Sheet; car: Sheet; lorry: Sheet; ship: Sheet; boat: Sheet; swimmer: Sheet; plane: Sheet;
}
const draw = (fn: (d: Pen) => void) => { const d = new Pen(); fn(d); return d.finish(); };
export function build(): Model {
  return {
    land: draw((d) => { terrain(d); hills(d); }), road: draw(carriageway), towers: draw((d) => { jiuzhou(d); jianghai(d); qingzhou(d); }), sail: draw(sails), fish: draw(dolphins), knot: draw(knot),
    islands: draw(islands), tube: draw(tube), ends: draw((d) => { port(d); airport(d); }),
    coach: draw(coach), car: draw(car), lorry: draw(lorry), ship: draw(ship), boat: draw(boat), swimmer: draw(swimmer), plane: draw((d) => airliner(d)),
  };
}
export const buffers = (model: Model) => Object.values(model).flatMap((s: Sheet) => [s.position.buffer, s.normal.buffer, s.color.buffer, s.linePosition.buffer, s.lineColor.buffer]) as ArrayBuffer[];
export const FRONT = steps(X0, X1, 0.5).map((x): [number, number, number] => [x, cut(x), ground(x, cut(x))]);
