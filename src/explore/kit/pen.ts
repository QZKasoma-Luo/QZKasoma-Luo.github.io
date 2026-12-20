// A richer drafting pen for the Explore models. It adds what the hero never
// needed: outlines with courtyards, roads that follow a line, bevelled solids
// that catch the light, smooth turned parts and gears.
import { Draft, INK, MAT } from '../../scene/draft';
import { TAU, add, apply, cross, dot, length, normalize, scale, sub } from '../../scene/math';
import type { Vec3 } from '../../scene/math';

export { INK };
export type Point = [number, number];

/** The hero's materials, and the ones only these pages use. Read by kit/shaders.ts. */
export const M = {
  ...MAT,
  rubber: 9, brushed: 10, chrome: 11, paint: 12, screen: 13, brass: 14, lamp: 15, facade: 16, leaf: 17, road: 18, pool: 19, strata: 20, board: 21, lawn: 22,
} as const;

export interface Look {
  mat?: number;
  edge?: boolean;
  n?: number;
}

/** Ear clipping. Returns corner indices into the outline followed by its holes. */
export function triangulate(outline: Point[], holes: Point[][] = []): { points: Point[]; index: number[] } {
  const points = [...outline, ...holes.flat()];
  const turn = (p: number[]) => p.reduce((s, a, i) => { const A = points[a], B = points[p[(i + 1) % p.length]]; return s + A[0] * B[1] - B[0] * A[1]; }, 0);
  let ring = outline.map((_, i) => i);
  if (turn(ring) < 0) ring.reverse();
  // Join each hole to the outline by a double cut, farthest to the right first.
  let from = outline.length;
  const rest = holes.map((h) => {
    const r = h.map((_, i) => from + i);
    from += h.length;
    if (turn(r) > 0) r.reverse();
    return r;
  }).sort((a, b) => Math.max(...b.map((i) => points[i][0])) - Math.max(...a.map((i) => points[i][0])));
  const crosses = (a: Point, b: Point, c: Point, d: Point) => {
    const s = (p: Point, q: Point, r: Point) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    return s(a, b, c) * s(a, b, d) < -1e-12 && s(c, d, a) * s(c, d, b) < -1e-12;
  };
  for (const hole of rest) {
    let best: [number, number, number] | null = null;
    for (let i = 0; i < ring.length; i += 1) for (let j = 0; j < hole.length; j += 1) {
      const a = points[ring[i]], b = points[hole[j]], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (best && d >= best[0]) continue;
      const blocked = [ring, ...rest].some((r) => r.some((k, n) => crosses(a, b, points[k], points[r[(n + 1) % r.length]])));
      if (!blocked) best = [d, i, j];
    }
    if (!best) continue;
    const [, i, j] = best;
    ring = [...ring.slice(0, i + 1), ...hole.slice(j), ...hole.slice(0, j + 1), ...ring.slice(i)];
  }
  const index: number[] = [];
  const side = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let guard = ring.length * 3;
  while (ring.length > 3 && guard > 0) {
    guard -= 1;
    let cut = -1, widest = -Infinity;
    for (let i = 0; i < ring.length; i += 1) {
      const A = points[ring[(i + ring.length - 1) % ring.length]], B = points[ring[i]], C = points[ring[(i + 1) % ring.length]];
      const s = side(A, B, C);
      if (s <= 1e-9) { if (Math.abs(s) <= 1e-9) { cut = i; widest = Infinity; break; } continue; }
      const hit = ring.some((k) => {
        const P = points[k];
        if ((P[0] === A[0] && P[1] === A[1]) || (P[0] === B[0] && P[1] === B[1]) || (P[0] === C[0] && P[1] === C[1])) return false;
        return side(A, B, P) >= 0 && side(B, C, P) >= 0 && side(C, A, P) >= 0;
      });
      if (hit) continue;
      // Prefer well-shaped ears, so flat faces do not turn into slivers.
      const q = s / (Math.hypot(A[0] - B[0], A[1] - B[1]) ** 2 + Math.hypot(B[0] - C[0], B[1] - C[1]) ** 2 + Math.hypot(C[0] - A[0], C[1] - A[1]) ** 2);
      if (q > widest) { widest = q; cut = i; }
    }
    if (cut < 0) cut = 0;
    const a = ring[(cut + ring.length - 1) % ring.length], b = ring[cut], c = ring[(cut + 1) % ring.length];
    if (widest !== Infinity) index.push(a, b, c);
    ring.splice(cut, 1);
  }
  if (ring.length === 3) index.push(...ring);
  return { points, index };
}

export class Pen extends Draft {
  /** A vertex in the local frame, with a local normal. */
  private v(p: Vec3, n: Vec3, color: number, mat: number) {
    const m = this.m;
    this.vertex(apply(m, p), normalize([m[0] * n[0] + m[4] * n[1] + m[8] * n[2], m[1] * n[0] + m[5] * n[1] + m[9] * n[2], m[2] * n[0] + m[6] * n[1] + m[10] * n[2]]), color, mat);
  }

  /** Four corners with their own normals. */
  soft(p: Vec3[], n: Vec3[], color: number, mat: number = MAT.clay) {
    for (const i of [0, 1, 2, 0, 2, 3]) this.v(p[i], n[i], color, mat);
    return this;
  }

  /**
   * Four corners, counter-clockwise from the lower left, that show picture `n` of the
   * scene's own sheet. Red and green carry the place in the picture, blue its number.
   */
  tile(p: [Vec3, Vec3, Vec3, Vec3], n: number, mat: number = M.board) {
    const face = normalize(cross(sub(p[1], p[0]), sub(p[3], p[0]))), uv = [n, 0xff0000 + n, 0xffff00 + n, 0x00ff00 + n];
    for (const i of [0, 1, 2, 0, 2, 3]) this.v(p[i], face, uv[i], mat);
    return this;
  }

  /** Flat shape in the XZ plane, courtyards left open. */
  flat(outline: Point[], holes: Point[][], y: number, color: number, look: Look = {}) {
    const { points, index } = triangulate(outline, holes), mat = look.mat ?? MAT.clay, up: Vec3 = [0, 1, 0];
    for (const i of index) this.v([points[i][0], y, points[i][1]], up, color, mat);
    if (look.edge) for (const ring of [outline, ...holes]) ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; this.line([a[0], y, a[1]], [b[0], y, b[1]], INK.ink, 0.5); });
    return this;
  }

  /** Walls and roof raised from an outline. */
  raise(outline: Point[], holes: Point[][], y0: number, y1: number, color: number, look: Look & { roof?: number; roofMat?: number; ink?: number } = {}) {
    const mat = look.mat ?? MAT.clay, ink = look.ink ?? 0.55;
    for (const ring of [outline, ...holes]) ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-4) return;
      this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], color, mat);
      if (look.edge === false) return;
      this.line([a[0], y1, a[1]], [b[0], y1, b[1]], INK.ink, ink).line([a[0], y0, a[1]], [a[0], y1, a[1]], INK.ink, ink * 0.8);
    });
    return this.flat(outline, holes, y1, look.roof ?? color, { mat: look.roofMat ?? MAT.clay });
  }

  /** A strip along a line, with mitred corners. `lift` gives the height at a point. */
  ribbon(line: Point[], width: number, y: number | ((p: Point) => number), color: number, look: Look & { closed?: boolean } = {}) {
    const n = line.length, mat = look.mat ?? MAT.clay, up: Vec3 = [0, 1, 0], w = width / 2;
    const at = typeof y === 'number' ? () => y : y;
    const edge = line.map((p, i) => {
      const a = look.closed ? line[(i + n - 1) % n] : line[Math.max(0, i - 1)], b = look.closed ? line[(i + 1) % n] : line[Math.min(n - 1, i + 1)];
      const d1 = [p[0] - a[0], p[1] - a[1]], d2 = [b[0] - p[0], b[1] - p[1]];
      const l1 = Math.hypot(d1[0], d1[1]) || 1, l2 = Math.hypot(d2[0], d2[1]) || 1;
      const u = l1 === 1 && !d1[0] && !d1[1] ? [d2[0] / l2, d2[1] / l2] : [d1[0] / l1, d1[1] / l1], v = !d2[0] && !d2[1] ? u : [d2[0] / l2, d2[1] / l2];
      let m = [-(u[1] + v[1]), u[0] + v[0]];
      const l = Math.hypot(m[0], m[1]) || 1;
      m = [m[0] / l, m[1] / l];
      const k = Math.min(1.8, 1 / Math.max(0.3, m[0] * -u[1] + m[1] * u[0]));
      return [[p[0] + m[0] * w * k, p[1] + m[1] * w * k], [p[0] - m[0] * w * k, p[1] - m[1] * w * k]] as Point[];
    });
    for (let i = 0; i < (look.closed ? n : n - 1); i += 1) {
      const j = (i + 1) % n, h = at(line[i]), g = at(line[j]);
      this.soft([[edge[i][0][0], h, edge[i][0][1]], [edge[j][0][0], g, edge[j][0][1]], [edge[j][1][0], g, edge[j][1][1]], [edge[i][1][0], h, edge[i][1][1]]], [up, up, up, up], color, mat);
    }
    return this;
  }

  /** Sector of a flat ring: a road round a circle, a bezel, a scale. */
  arc(r0: number, r1: number, y0: number, y1: number, a0: number, a1: number, color: number, look: Look & { sides?: boolean; side?: number; sideMat?: number; rim?: number } = {}) {
    const n = look.n ?? Math.max(2, Math.ceil(Math.abs(a1 - a0) / 0.045)), mat = look.mat ?? MAT.clay, full = Math.abs(a1 - a0) > TAU - 1e-4;
    const p = (r: number, y: number, i: number): Vec3 => { const a = a0 + ((a1 - a0) * i) / n; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
    const o = (i: number, s: number): Vec3 => { const a = a0 + ((a1 - a0) * i) / n; return [Math.sin(a) * s, 0, Math.cos(a) * s]; };
    const up: Vec3 = [0, 1, 0];
    for (let i = 0; i < n; i += 1) {
      this.soft([p(r0, y1, i), p(r1, y1, i), p(r1, y1, i + 1), p(r0, y1, i + 1)], [up, up, up, up], color, mat);
      if (look.sides === false) continue;
      const side = look.side ?? color, sm = look.sideMat ?? mat;
      this.soft([p(r1, y0, i), p(r1, y0, i + 1), p(r1, y1, i + 1), p(r1, y1, i)], [o(i, 1), o(i + 1, 1), o(i + 1, 1), o(i, 1)], side, sm);
      if (r0 > 1e-4) this.soft([p(r0, y0, i + 1), p(r0, y0, i), p(r0, y1, i), p(r0, y1, i + 1)], [o(i + 1, -1), o(i, -1), o(i, -1), o(i + 1, -1)], side, sm);
    }
    if (look.sides !== false && !full) for (const i of [0, n]) this.quad(p(r0, y0, i), p(r1, y0, i), p(r1, y1, i), p(r0, y1, i), look.side ?? color, look.sideMat ?? mat);
    if (look.edge !== false) for (let i = 0; i < n; i += 1) {
      const k = look.rim ?? 0.5;
      this.line(p(r1, y1, i), p(r1, y1, i + 1), INK.ink, k);
      if (r0 > 1e-4) this.line(p(r0, y1, i), p(r0, y1, i + 1), INK.ink, k);
      if (look.sides !== false) this.line(p(r1, y0, i), p(r1, y0, i + 1), INK.ink, k * 0.8);
    }
    return this;
  }

  /** Box with bevelled edges, by centre and size. `r` is the bevel. */
  block(x: number, y: number, z: number, w: number, h: number, d: number, r: number, color: number = INK.white, look: Look & { k?: number } = {}) {
    const mat = look.mat ?? MAT.clay, k = look.k ?? 2, X = w / 2, Y = h / 2, Z = d / 2;
    const q = Math.min(r, X * 0.98, Y * 0.98, Z * 0.98);
    // A subdivided cube whose points slide onto the rounded solid.
    const lanes = (half: number) => {
      const out: number[] = [];
      for (let i = 0; i <= k; i += 1) out.push(-half + q * (1 - Math.cos((i / k) * Math.PI * 0.5)) * 1);
      for (let i = k; i >= 0; i -= 1) out.push(half - q * (1 - Math.cos((i / k) * Math.PI * 0.5)) * 1);
      return out;
    };
    const L = [lanes(X), lanes(Y), lanes(Z)], half = [X, Y, Z], mid = [x, y, z];
    const place = (p: Vec3): [Vec3, Vec3] => {
      const core = p.map((v, i) => Math.max(-half[i] + q, Math.min(half[i] - q, v))) as Vec3, off = sub(p, core);
      const l = length(off), n = l > 1e-9 ? scale(off, 1 / l) : ([0, 1, 0] as Vec3);
      const s = add(core, scale(n, q));
      return [[mid[0] + s[0], mid[1] + s[1], mid[2] + s[2]], n];
    };
    for (const [a, b, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const s of [-1, 1]) {
      const A = L[a], B = L[b];
      for (let i = 0; i < A.length - 1; i += 1) for (let j = 0; j < B.length - 1; j += 1) {
        const at = (u: number, v: number): [Vec3, Vec3] => { const p: Vec3 = [0, 0, 0]; p[a] = A[u]; p[b] = B[v]; p[c] = half[c] * s; return place(p); };
        const c4 = s > 0 ? [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)] : [at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j)];
        this.soft(c4.map((e) => e[0]), c4.map((e) => e[1]), color, mat);
      }
    }
    if (look.edge) {
      const e = [X - q * 0.3, Y - q * 0.3, Z - q * 0.3];
      for (const [a, b, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const s of [-1, 1]) for (const t of [-1, 1]) {
        const p: Vec3 = [...mid] as Vec3, o: Vec3 = [...mid] as Vec3;
        p[a] -= half[a] - q; o[a] += half[a] - q; p[b] += e[b] * s; o[b] += e[b] * s; p[c] += e[c] * t; o[c] += e[c] * t;
        this.line(p, o, INK.ink, 0.5);
      }
    }
    return this;
  }

  /** Solid of revolution round Y with smooth shading; corners sharper than 35° stay sharp. */
  turn(profile: Point[], color: number | number[], look: Look & { x?: number; z?: number; arc?: number; phase?: number; rings?: number[]; crease?: number; mats?: number[] } = {}) {
    const n = look.n ?? 40, span = look.arc ?? TAU, phase = look.phase ?? 0, ox = look.x ?? 0, oz = look.z ?? 0, crease = Math.cos(look.crease ?? 0.61);
    const normal = profile.slice(1).map((b, i) => { const a = profile[i], d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(d[0], d[1]) || 1; return [d[1] / l, -d[0] / l]; });
    const blend = (i: number, j: number) => {
      // Normal of segment i at its end j, averaged with the neighbour when the bend is gentle.
      const o = normal[j ? i + 1 : i - 1], s = normal[i];
      if (!o || s[0] * o[0] + s[1] * o[1] < crease) return s;
      const m = [s[0] + o[0], s[1] + o[1]], l = Math.hypot(m[0], m[1]) || 1;
      return [m[0] / l, m[1] / l];
    };
    for (let k = 0; k < normal.length; k += 1) {
      const [r0, y0] = profile[k], [r1, y1] = profile[k + 1];
      if (r0 === r1 && y0 === y1) continue;
      const tint = Array.isArray(color) ? color[k] ?? color[color.length - 1] : color, mat = look.mats?.[k] ?? look.mat ?? MAT.clay;
      const n0 = blend(k, 0), n1 = blend(k, 1);
      for (let i = 0; i < n; i += 1) {
        const a = phase + (span * i) / n, b = phase + (span * (i + 1)) / n, sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b);
        this.soft(
          [[ox + sa * r0, y0, oz + ca * r0], [ox + sb * r0, y0, oz + cb * r0], [ox + sb * r1, y1, oz + cb * r1], [ox + sa * r1, y1, oz + ca * r1]],
          [[sa * n0[0], n0[1], ca * n0[0]], [sb * n0[0], n0[1], cb * n0[0]], [sb * n1[0], n1[1], cb * n1[0]], [sa * n1[0], n1[1], ca * n1[0]]], tint, mat,
        );
      }
    }
    const rings = look.edge === false ? [] : look.rings ?? profile.map((_, i) => i).filter((i) => i && i < profile.length - 1 && normal[i - 1][0] * normal[i][0] + normal[i - 1][1] * normal[i][1] < crease);
    for (const k of rings) {
      const [r, y] = profile[k];
      if (r < 0.01) continue;
      for (let i = 0; i < n; i += 1) {
        const a = phase + (span * i) / n, b = phase + (span * (i + 1)) / n;
        this.line([ox + Math.sin(a) * r, y, oz + Math.cos(a) * r], [ox + Math.sin(b) * r, y, oz + Math.cos(b) * r], INK.ink, 0.45);
      }
    }
    return this;
  }

  /** Smooth pipe along a line; the cross-section does not twist. */
  pipe(points: Vec3[], r: number | ((t: number) => number), color: number, look: Look & { closed?: boolean; caps?: boolean } = {}) {
    const k = look.n ?? 10, mat = look.mat ?? MAT.clay, n = points.length, radius = typeof r === 'number' ? () => r : r;
    const dir = points.map((_, i) => {
      const a = look.closed ? points[(i + n - 1) % n] : points[Math.max(0, i - 1)], b = look.closed ? points[(i + 1) % n] : points[Math.min(n - 1, i + 1)];
      return normalize(sub(b, a));
    });
    let side = normalize(cross(dir[0], Math.abs(dir[0][1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const ring = points.map((p, i) => {
      side = normalize(sub(side, scale(dir[i], dot(side, dir[i]))));
      const up = cross(side, dir[i]), q = radius(n > 1 ? i / (n - 1) : 0);
      return Array.from({ length: k }, (_, j): [Vec3, Vec3] => {
        const a = (TAU * j) / k, o: Vec3 = [side[0] * Math.cos(a) + up[0] * Math.sin(a), side[1] * Math.cos(a) + up[1] * Math.sin(a), side[2] * Math.cos(a) + up[2] * Math.sin(a)];
        return [add(p, scale(o, q)), o];
      });
    });
    for (let i = 0; i < (look.closed ? n : n - 1); i += 1) for (let j = 0; j < k; j += 1) {
      const a = ring[i], b = ring[(i + 1) % n], q = (j + 1) % k;
      this.soft([a[j][0], a[q][0], b[q][0], b[j][0]], [a[j][1], a[q][1], b[q][1], b[j][1]], color, mat);
    }
    if (!look.closed && look.caps !== false) for (const i of [0, n - 1]) {
      const out = scale(dir[i], i ? 1 : -1);
      for (let j = 0; j < k; j += 1) for (const p of [points[i], ring[i][j][0], ring[i][(j + 1) % k][0]]) this.v(p, out, color, mat);
    }
    return this;
  }

  /** Plate in the XY plane from an outline with holes, extruded along Z with a small bevel. */
  cut(outline: Point[], holes: Point[][], z0: number, z1: number, color: number, look: Look & { bevel?: number; side?: number; sideMat?: number; smooth?: number } = {}) {
    const mat = look.mat ?? MAT.clay, b = look.bevel ?? 0, sideColor = look.side ?? color, sm = look.sideMat ?? mat, soft = Math.cos(look.smooth ?? 0.5);
    const ccw = (r: Point[]) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) > 0;
    const rings = [ccw(outline) ? outline : [...outline].reverse(), ...holes.map((h) => (ccw(h) ? [...h].reverse() : h))];
    const inset = (r: Point[]) => r.map((p, i): Point => {
      const a = r[(i + r.length - 1) % r.length], c = r[(i + 1) % r.length];
      const u = [p[0] - a[0], p[1] - a[1]], v = [c[0] - p[0], c[1] - p[1]], lu = Math.hypot(u[0], u[1]) || 1, lv = Math.hypot(v[0], v[1]) || 1;
      const m = [-(u[1] / lu + v[1] / lv), u[0] / lu + v[0] / lv], l = Math.hypot(m[0], m[1]) || 1, k = b / Math.max(0.35, (m[0] * -u[1] + m[1] * u[0]) / (lu * l));
      return [p[0] + (m[0] / l) * k, p[1] + (m[1] / l) * k];
    });
    const faces = b ? rings.map(inset) : rings;
    const { points, index } = triangulate(faces[0], faces.slice(1));
    for (let i = 0; i < index.length; i += 3) {
      for (const j of [0, 1, 2]) this.v([points[index[i + j]][0], points[index[i + j]][1], z1], [0, 0, 1], color, mat);
      for (const j of [0, 2, 1]) this.v([points[index[i + j]][0], points[index[i + j]][1], z0], [0, 0, -1], color, mat);
    }
    rings.forEach((r, ri) => {
      const face = faces[ri], n = r.length;
      const out = r.map((p, i) => { const q = r[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; });
      const at = (i: number, e: number): Vec3 => {
        // Shared normal where two sides meet gently, own normal at a corner.
        const s = out[i], o = out[e ? (i + 1) % n : (i + n - 1) % n];
        if (s[0] * o[0] + s[1] * o[1] < soft) return [s[0], s[1], 0];
        return normalize([s[0] + o[0], s[1] + o[1], 0]);
      };
      for (let i = 0; i < n; i += 1) {
        const j = (i + 1) % n, p = r[i], q = r[j], a = at(i, 0), c = at(i, 1);
        this.soft([[p[0], p[1], z0 + b], [q[0], q[1], z0 + b], [q[0], q[1], z1 - b], [p[0], p[1], z1 - b]], [a, c, c, a], sideColor, sm);
        if (b) for (const [z, f, s] of [[z1 - b, z1, 1], [z0 + b, z0, -1]]) {
          const g = face[i], h = face[j], na = normalize([a[0], a[1], s]), nc = normalize([c[0], c[1], s]);
          this.soft([[p[0], p[1], z], [q[0], q[1], z], [h[0], h[1], f], [g[0], g[1], f]], [na, nc, nc, na], sideColor, sm);
        }
        if (look.edge !== false) this.line([face[i][0], face[i][1], z1], [face[j][0], face[j][1], z1], INK.ink, 0.5).line([face[i][0], face[i][1], z0], [face[j][0], face[j][1], z0], INK.ink, 0.5);
      }
    });
    return this;
  }

  /** Bolt heads round a circle in the local XZ plane. */
  bolts(r: number, y: number, n: number, size: number, color: number = INK.steel, phase = 0) {
    for (let i = 0; i < n; i += 1) {
      const a = phase + (TAU * i) / n;
      this.turn([[0, y + size * 0.7], [size * 0.8, y + size * 0.7], [size, y + size * 0.5], [size, y]], color, { n: 6, mat: M.chrome, x: Math.sin(a) * r, z: Math.cos(a) * r, edge: false, crease: 0.2 });
    }
    return this;
  }
}

/** Outline helpers in two dimensions. */
export const circle = (r: number, n = 48, x = 0, y = 0): Point[] => Array.from({ length: n }, (_, i) => [x + Math.cos((TAU * i) / n) * r, y + Math.sin((TAU * i) / n) * r]);
export const rounded = (w: number, h: number, r: number, k = 5, x = 0, y = 0): Point[] => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], q) => Array.from({ length: k + 1 }, (_, i): Point => {
  const a = (q + i / k) * (Math.PI / 2);
  return [x + sx * (w / 2 - r) + Math.cos(a) * r, y + sy * (h / 2 - r) + Math.sin(a) * r];
}));
/** The same outline with every corner rounded off. */
export function corners(shape: Point[], r: number, k = 4): Point[] {
  return shape.flatMap((p, i) => {
    const a = shape[(i + shape.length - 1) % shape.length], b = shape[(i + 1) % shape.length];
    const u = [a[0] - p[0], a[1] - p[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(u[0], u[1]), lv = Math.hypot(v[0], v[1]), q = Math.min(r, lu / 2.2, lv / 2.2);
    const s: Point = [p[0] + (u[0] / lu) * q, p[1] + (u[1] / lu) * q], e: Point = [p[0] + (v[0] / lv) * q, p[1] + (v[1] / lv) * q];
    return Array.from({ length: k + 1 }, (_, j): Point => { const t = j / k, m = 1 - t; return [m * m * s[0] + 2 * m * t * p[0] + t * t * e[0], m * m * s[1] + 2 * m * t * p[1] + t * t * e[1]]; });
  });
}
/** Teeth with flat tips, good enough to mesh at a glance. */
export const gear = (teeth: number, r: number, depth: number): Point[] => Array.from({ length: teeth }, (_, i) => {
  const step = TAU / teeth, a = i * step, p = (t: number, q: number): Point => [Math.cos(a + t * step) * q, Math.sin(a + t * step) * q];
  return [p(-0.27, r - depth), p(-0.14, r), p(0.14, r), p(0.27, r - depth)];
}).flat();
