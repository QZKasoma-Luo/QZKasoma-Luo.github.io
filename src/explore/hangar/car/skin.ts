// The body shop: cuts panels out of a smooth surface along drawn lines, the way a
// car is made of pressed sheets. Every panel gets a rounded edge, a small gap to
// its neighbour and triangles that are finer where the surface bends more.
import type { Sheet } from '../../../scene/draft';
import { add, cross, dot, length, normalize, scale, sub } from '../../../scene/math';
import type { Vec3 } from '../../../scene/math';
import { meet, slope } from './form';
import type { Field } from './form';

export type Point = [number, number];
/** A flat map of a part of the surface. */
export interface Chart {
  to(p: Vec3): Point;
  from(q: Point): Vec3;
}

// ---- maps -----------------------------------------------------------------------
/** Straight views: from the side, from above, from the front and from behind. */
export const views = (f: Field) => ({
  side: { to: (p: Vec3): Point => [p[0], p[1]], from: ([x, y]: Point) => meet(f, [x, y, 1.25], [0, 0, -1]) },
  above: { to: (p: Vec3): Point => [p[0], p[2]], from: ([x, z]: Point) => meet(f, [x, 1.75, z], [0, -1, 0]) },
  front: { to: (p: Vec3): Point => [p[2], p[1]], from: ([z, y]: Point) => meet(f, [-1.35, y, z], [1, 0, 0]) },
  rear: { to: (p: Vec3): Point => [p[2], p[1]], from: ([z, y]: Point) => meet(f, [4.2, y, z], [-1, 0, 0]) },
}) satisfies Record<string, Chart>;

/** Seen from a line along the car at height y and z: for parts that reach from the flank onto the top. */
export const roll = (f: Field, y: number, z: number, r: number): Chart => ({
  to: (p) => [p[0], Math.atan2(p[1] - y, p[2] - z) * r],
  from: ([x, v]) => { const a = v / r, c = Math.cos(a), s = Math.sin(a); return meet(f, [x, y + s * 1.6, z + c * 1.6], [0, -s, -c]); },
});
/** Seen from an upright line on the centre plane: for bumpers. `way` is −1 at the nose and 1 at the tail. */
export const wrap = (f: Field, x: number, way: number, r: number): Chart => ({
  to: (p) => [Math.atan2(p[2], (p[0] - x) * way) * r, p[1]],
  from: ([u, y]) => { const a = u / r, c = Math.cos(a) * way, s = Math.sin(a); return meet(f, [x + c * 1.7, y, s * 1.7], [-c, 0, -s]); },
});
/** Seen from a line across the car: for the boot lid, which bends from the deck to the tail. */
export const fold = (f: Field, x: number, y: number, r: number): Chart => ({
  to: (p) => [p[2], Math.atan2(p[1] - y, p[0] - x) * r],
  from: ([z, v]) => { const a = v / r, c = Math.cos(a), s = Math.sin(a); return meet(f, [x + c * 1.2, y + s * 1.2, z], [-c, -s, 0]); },
});
/** Seen from a point, flattened along `axis`: for corners that bend every way. */
export function ball(f: Field, centre: Vec3, axis: Vec3, r: number): Chart {
  const w = normalize(axis), u = normalize(cross([0, 1, 0], w)), v = cross(w, u);
  return {
    to(p) {
      const d = normalize(sub(p, centre)), a = Math.acos(Math.min(1, Math.max(-1, dot(d, w)))), s = Math.hypot(dot(d, u), dot(d, v)) || 1;
      return [(dot(d, u) / s) * a * r, (dot(d, v) / s) * a * r];
    },
    from([x, y]) {
      const a = Math.hypot(x, y) / r, s = Math.hypot(x, y) || 1, d = add(scale(w, Math.cos(a)), add(scale(u, (Math.sin(a) * x) / s), scale(v, (Math.sin(a) * y) / s)));
      return meet(f, add(centre, scale(d, 1.5)), scale(d, -1));
    },
  };
}

// ---- lines ----------------------------------------------------------------------
/** Smooth line through points of any dimension, cut into short pieces. */
export function trace(points: number[][], step = 0.004): number[][] {
  const n = points.length, out: number[][] = [];
  if (n < 2) return points;
  const away = (a: number[], b: number[]) => a.map((v, i) => 2 * v - b[i]);
  for (let i = 0; i < n - 1; i += 1) {
    const p1 = points[i], p2 = points[i + 1], p0 = points[i - 1] ?? away(p1, p2), p3 = points[i + 2] ?? away(p2, p1);
    const gap = (a: number[], b: number[]) => Math.sqrt(Math.hypot(...a.map((v, k) => v - b[k]))) || 1e-4, a = gap(p0, p1), b = gap(p1, p2), c = gap(p2, p3);
    const m1 = p1.map((v, k) => v - p0[k]).map((v, k) => b * (v / a - (p2[k] - p0[k]) / (a + b) + (p2[k] - p1[k]) / b));
    const m2 = p2.map((v, k) => b * ((v - p1[k]) / b - (p3[k] - p1[k]) / (b + c) + (p3[k] - v) / c));
    const k = Math.max(1, Math.ceil((b * b) / step));
    for (let j = 0; j < k; j += 1) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      out.push(p1.map((v, q) => (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * m1[q] + (3 * t2 - 2 * t3) * p2[q] + (t3 - t2) * m2[q]));
    }
  }
  out.push(points[n - 1]);
  return out;
}
/** The same line with points about every `step`, ends kept. */
export function even(line: Vec3[], step: number): Vec3[] {
  const s = [0];
  for (let i = 1; i < line.length; i += 1) s.push(s[i - 1] + length(sub(line[i], line[i - 1])));
  const all = s[s.length - 1], n = Math.max(1, Math.round(all / step));
  let j = 0;
  return Array.from({ length: n + 1 }, (_, i) => {
    const d = (all * i) / n;
    while (j < s.length - 2 && s[j + 1] < d) j += 1;
    const t = s[j + 1] > s[j] ? Math.min(1, (d - s[j]) / (s[j + 1] - s[j])) : 0;
    return add(line[j], scale(sub(line[j + 1], line[j]), t));
  });
}
/** A line drawn in one of the views, laid onto the surface. */
export const lay = (chart: Chart, points: Point[], step = 0.012): Vec3[] => even((trace(points) as Point[]).map((p) => chart.from(p)), step);
/** A line through points that were found in different views. */
export const through = (chart: Chart, points: Vec3[], step = 0.012): Vec3[] => even((trace(points) as Vec3[]).map((p) => chart.from(chart.to(p))), step);
/** The part of a line before or after the point nearest to p. */
const nearest = (line: Vec3[], p: Vec3) => line.reduce((m, q, i) => { const d = length(sub(q, p)); return d < m[0] ? [d, i] : m; }, [9, 0])[1];
export const upto = (line: Vec3[], p: Vec3): Vec3[] => [...line.slice(0, Math.max(1, nearest(line, p))), p];
export const onward = (line: Vec3[], p: Vec3): Vec3[] => [p, ...line.slice(Math.min(line.length - 1, nearest(line, p) + 1))];
/** Several lines end to end, as one closed outline. */
export function loop(...lines: Vec3[][]): Vec3[] {
  const out: Vec3[] = [];
  for (const p of lines.flat()) if (!out.length || length(sub(p, out[out.length - 1])) > 0.0025) out.push(p);
  while (out.length > 3 && length(sub(out[0], out[out.length - 1])) <= 0.0025) out.pop();
  return out;
}

// ---- triangles --------------------------------------------------------------------
/** Delaunay triangles of points that are added one by one. */
class Net {
  x: number[] = [];
  y: number[] = [];
  /** Three corners per triangle, counter-clockwise; −1 marks a removed one. */
  v: number[] = [];
  private n: number[] = [];
  private free: number[] = [];
  private last = 0;
  constructor(x0: number, y0: number, x1: number, y1: number) {
    const s = Math.max(x1 - x0, y1 - y0) * 24, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    this.x.push(cx - s, cx + s, cx);
    this.y.push(cy - s, cy - s, cy + s);
    this.v.push(0, 1, 2);
    this.n.push(-1, -1, -1);
  }
  private turn(a: number, b: number, px: number, py: number) {
    return (this.x[b] - this.x[a]) * (py - this.y[a]) - (this.y[b] - this.y[a]) * (px - this.x[a]);
  }
  /** Whether a triangle's circle holds a point. */
  private holds(t: number, px: number, py: number) {
    const [a, b, c] = [this.v[t * 3], this.v[t * 3 + 1], this.v[t * 3 + 2]];
    const ax = this.x[a] - px, ay = this.y[a] - py, bx = this.x[b] - px, by = this.y[b] - py, cx = this.x[c] - px, cy = this.y[c] - py;
    return (ax * ax + ay * ay) * (bx * cy - cx * by) - (bx * bx + by * by) * (ax * cy - cx * ay) + (cx * cx + cy * cy) * (ax * by - bx * ay) > 0;
  }
  add(px: number, py: number): number {
    let t = this.last;
    for (let guard = 0; guard < 4000; guard += 1) {
      let next = -1;
      for (let i = 0; i < 3 && next < 0; i += 1) if (this.turn(this.v[t * 3 + ((i + 1) % 3)], this.v[t * 3 + ((i + 2) % 3)], px, py) < -1e-16) next = this.n[t * 3 + i];
      if (next < 0) break;
      t = next;
    }
    for (let i = 0; i < 3; i += 1) { const k = this.v[t * 3 + i]; if (Math.hypot(this.x[k] - px, this.y[k] - py) < 1e-7) return k; }
    const p = this.x.length, bad = [t], seen = new Set(bad), rim: [number, number, number, number][] = [];
    this.x.push(px);
    this.y.push(py);
    for (let q = 0; q < bad.length; q += 1) for (let i = 0; i < 3; i += 1) {
      const k = bad[q], o = this.n[k * 3 + i];
      if (o >= 0 && seen.has(o)) continue;
      if (o >= 0 && this.holds(o, px, py)) { seen.add(o); bad.push(o); } else rim.push([this.v[k * 3 + ((i + 1) % 3)], this.v[k * 3 + ((i + 2) % 3)], o, k]);
    }
    const starts = new Map<number, number>(), ends = new Map<number, number>();
    for (const k of bad) { this.v[k * 3] = -1; this.free.push(k); }
    const made = rim.map(([a, b, o, k]) => {
      const m = this.free.pop() ?? this.v.length / 3;
      this.v[m * 3] = a; this.v[m * 3 + 1] = b; this.v[m * 3 + 2] = p;
      starts.set(a, m);
      ends.set(b, m);
      return [m, o, k];
    });
    made.forEach(([m, o], i) => {
      const [a, b, , k] = rim[i];
      this.n[m * 3] = starts.get(b) ?? -1;
      this.n[m * 3 + 1] = ends.get(a) ?? -1;
      this.n[m * 3 + 2] = o;
      if (o >= 0) for (let j = 0; j < 3; j += 1) if (this.n[o * 3 + j] === k && this.v[o * 3 + ((j + 1) % 3)] === b && this.v[o * 3 + ((j + 2) % 3)] === a) this.n[o * 3 + j] = m;
      this.last = m;
    });
    return p;
  }
}
const within = (loops: Point[][], x: number, y: number) => {
  let odd = false;
  for (const r of loops) for (let i = 0, j = r.length - 1; i < r.length; j = i, i += 1) {
    const a = r[i], b = r[j];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd;
  }
  return odd;
};

// ---- panels -----------------------------------------------------------------------
export interface Cut {
  color: number;
  mat: number;
  /** Space to the neighbour. */
  gap?: number;
  /** Width of the rounded edge. */
  round?: number;
  /** How deep the edge is folded in. */
  hem?: number;
  hemColor?: number;
  hemMat?: number;
  /** Longest and shortest side of a triangle, and the bend one may span (radians). */
  size?: number;
  fine?: number;
  bend?: number;
  holes?: Vec3[][];
  /** Edges that join the next piece without a gap. */
  blind?: (a: Vec3, b: Vec3) => boolean;
  /** Moves the finished panel out along its normal. */
  lift?: number;
}

/** Triangles with fine normals: a mirror-like coat shows every step of a coarse one. */
export class Shell {
  private p: number[] = [];
  private n: number[] = [];
  private c: number[] = [];
  private i: number[] = [];
  private lp: number[] = [];
  private lc: number[] = [];
  /** Triangles so far. */
  get count() {
    return this.i.length / 3;
  }
  /** Vertices so far: where what comes next begins. */
  get mark() {
    return this.p.length / 3;
  }
  /** Turns every vertex from `from` on to face the other way: the underside of a skin, seen from below. */
  turnOver(from: number) {
    for (let i = from * 4; i < this.n.length; i += 4) for (let k = 0; k < 3; k += 1) this.n[i + k] = -this.n[i + k];
    return this;
  }
  /** Takes in what a pen drew, so a piece that moves is one mesh. */
  take(sheet: Sheet) {
    const base = this.p.length / 3, n = sheet.position.length / 3, k = sheet.normal instanceof Int8Array ? 32767 / 127 : 1;
    for (let i = 0; i < n * 3; i += 1) this.p.push(sheet.position[i]);
    for (let i = 0; i < n * 4; i += 1) this.n.push(i % 4 === 3 ? 0 : Math.round(sheet.normal[i] * k));
    for (let i = 0; i < n * 4; i += 1) this.c.push(sheet.color[i]);
    if (sheet.index) for (const i of sheet.index) this.i.push(base + i);
    else for (let i = 0; i < n; i += 1) this.i.push(base + i);
    for (const v of sheet.linePosition) this.lp.push(v);
    for (const v of sheet.lineColor) this.lc.push(v);
    return this;
  }
  vertex(p: Vec3, n: Vec3, color: number, mat: number) {
    this.p.push(p[0], p[1], p[2]);
    this.n.push(Math.round(n[0] * 32767), Math.round(n[1] * 32767), Math.round(n[2] * 32767), 0);
    this.c.push((color >> 16) & 255, (color >> 8) & 255, color & 255, mat);
    return this.p.length / 3 - 1;
  }
  quad(p: Vec3[], n: Vec3[], color: number, mat: number) {
    const [a, b, c, d] = p.map((v, i) => this.vertex(v, n[i], color, mat));
    this.i.push(a, b, c, a, c, d);
    return this;
  }
  line(points: Vec3[], alpha: number, color = 0x0b0e11) {
    for (let i = 1; i < points.length; i += 1) for (const p of [points[i - 1], points[i]]) {
      this.lp.push(p[0], p[1], p[2]);
      this.lc.push((color >> 16) & 255, (color >> 8) & 255, color & 255, Math.round(alpha * 255));
    }
    return this;
  }
  /** Surface between two lines, point by point. `up` gives the normal at a point. */
  strip(a: Vec3[], b: Vec3[], up: (p: Vec3) => Vec3, color: number, mat: number) {
    return this.grid([a, b], [a.map(up), b.map(up)], color, mat);
  }
  private grid(rows: Vec3[][], normals: Vec3[][], color: number, mat: number, round = false) {
    const w = Math.min(...rows.map((r) => r.length)), id = rows.map((r, i) => r.map((p, j) => this.vertex(p, normals[i][j], color, mat)));
    for (let i = 0; i < rows.length - 1; i += 1) for (let j = 0; j < (round ? w : w - 1); j += 1) {
      const q = (j + 1) % w;
      this.i.push(id[i][j], id[i][q], id[i + 1][q], id[i][j], id[i + 1][q], id[i + 1][j]);
    }
    return this;
  }
  /** Smooth skin over a grid of points. `round` joins the last column to the first. `back` turns it inside out. */
  sheet(rows: Vec3[][], color: number, mat: number, round = false, back = false) {
    const n = rows.length, w = rows[0].length, at = (i: number, j: number) => rows[Math.max(0, Math.min(n - 1, i))][round ? (j + w) % w : Math.max(0, Math.min(w - 1, j))];
    const normals = rows.map((r, i) => r.map((_, j) => {
      let across = sub(at(i, j + 1), at(i, j - 1));
      const along = sub(at(i + 1, j), at(i - 1, j));
      if (length(across) < 1e-6) across = sub(at(i ? i - 1 : 1, j + 1), at(i ? i - 1 : 1, j - 1));
      return normalize(back ? cross(along, across) : cross(across, along));
    }));
    return this.grid(rows, normals, color, mat, round);
  }

  /** One pressed sheet: the part of the surface inside an outline. */
  panel(f: Field, chart: Chart, outline: Vec3[], cut: Cut) {
    const gap = (cut.gap ?? 0.004) / 2, round = cut.round ?? 0.004, hem = cut.hem ?? 0.008, size = cut.size ?? 0.05, fine = cut.fine ?? 0.012, bend = Math.cos(cut.bend ?? 0.12), lift = cut.lift ?? 0;
    const up = (p: Vec3) => slope(f, p), centre = (a: Vec3, b: Vec3) => Math.abs(a[2]) < 1e-5 && Math.abs(b[2]) < 1e-5, blind = (a: Vec3, b: Vec3) => centre(a, b) || !!cut.blind?.(a, b);
    // Which way round the map shows the surface
    const c0 = chart.to(outline[0]), o = chart.from(c0), hand = Math.sign(dot(cross(sub(chart.from([c0[0] + 1e-3, c0[1]]), o), sub(chart.from([c0[0], c0[1] + 1e-3]), o)), up(o))) || 1;
    const area = (r: Vec3[]) => { const q = r.map(chart.to); return q.reduce((s, a, i) => { const b = q[(i + 1) % q.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) * hand; };
    const loops = [area(outline) > 0 ? outline : [...outline].reverse(), ...(cut.holes ?? []).map((h) => (area(h) < 0 ? h : [...h].reverse()))];
    const rise = (p: Vec3, n: Vec3, d: number): Vec3 => [p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d];
    const inner: Vec3[][] = loops.map((ring) => {
      const k = ring.length, normals = ring.map(up);
      const edge = ring.map((p, i) => cross(normals[i], normalize(sub(ring[(i + 1) % k], p))));
      const open = ring.map((p, i) => (blind(p, ring[(i + 1) % k]) ? 0 : 1));
      const move = (d: number) => ring.map((p, i): Vec3 => {
        const h = (i + k - 1) % k, s1 = edge[h], s2 = edge[i], d1 = d * open[h], d2 = d * open[i], c = Math.max(-0.8, dot(s1, s2));
        if (!d1 && !d2) return p;
        const q = c > 0.995 ? add(p, scale(add(s1, s2), (d1 + d2) / 4)) : add(p, add(scale(s1, (d1 - c * d2) / (1 - c * c)), scale(s2, (d2 - c * d1) / (1 - c * c))));
        if (Math.abs(p[2]) < 1e-5 && (!d1 || !d2)) q[2] = 0;
        return chart.from(chart.to(q));
      });
      const r0 = move(gap), r1 = move(gap + round), n0 = r0.map(up), n1 = r1.map(up);
      for (let i = 0; i < k; i += 1) {
        const j = (i + 1) % k;
        if (!open[i]) continue;
        const side = (a: number): Vec3 => normalize(sub(scale(n0[a], 0.72), scale(edge[i], 0.7))), low = (a: number, d: number) => rise(r0[a], n0[a], lift - d), drop = round * 0.3, out = scale(edge[i], -1);
        this.quad([low(i, drop), low(j, drop), rise(r1[j], n1[j], lift), rise(r1[i], n1[i], lift)], [side(i), side(j), n1[j], n1[i]], cut.color, cut.mat);
        if (!hem) continue;
        this.quad([low(i, drop), low(j, drop), low(j, hem), low(i, hem)], [out, out, out, out], cut.hemColor ?? cut.color, cut.hemMat ?? cut.mat);
        // Black under the gap
        if (gap) this.quad([low(i, hem), low(j, hem), add(low(j, hem), scale(out, gap * 2.4)), add(low(i, hem), scale(out, gap * 2.4))], [n0[i], n0[j], n0[j], n0[i]], 0x050607, 1);
      }
      return r1;
    });

    const flat = inner.map((r) => r.map(chart.to)), xs = flat[0].map((p) => p[0]), ys = flat[0].map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const net = new Net(x0, y0, x1, y1), P: Vec3[] = [], N: Vec3[] = [], put = (q: Point, p: Vec3 = chart.from(q)) => { const i = net.add(q[0], q[1]); if (!P[i]) { P[i] = p; N[i] = up(p); } return i; };
    const rims = new Set<string>(), key = (a: number, b: number) => (a < b ? `${a}_${b}` : `${b}_${a}`);
    const ids = flat.map((r, q) => r.map((p, i) => put(p, inner[q][i])));
    const corners = flat.flat();
    const clear = (q: Point, d: number) => corners.every((c) => Math.abs(c[0] - q[0]) > d || Math.abs(c[1] - q[1]) > d || Math.hypot(c[0] - q[0], c[1] - q[1]) > d);
    // An even field of points inside, then more where they are needed.
    let row = 0;
    for (let y = y0 + size * 0.4; y < y1; y += size * 0.87, row += 1) for (let x = x0 + (row % 2 ? 0.5 : 0.1) * size; x < x1; x += size) {
      const q: Point = [x + Math.sin(row * 7.1 + x * 90) * size * 0.012, y + Math.cos(row * 3.7 + x * 70) * size * 0.012];
      if (within(flat, q[0], q[1]) && clear(q, size * 0.5)) put(q);
    }
    const inside = () => {
      const out: number[] = [];
      for (let t = 0; t < net.v.length; t += 3) {
        const a = net.v[t], b = net.v[t + 1], c = net.v[t + 2];
        if (a < 3 || b < 3 || c < 3) continue;
        if (within(flat, (net.x[a] + net.x[b] + net.x[c]) / 3, (net.y[a] + net.y[b] + net.y[c]) / 3)) out.push(t);
      }
      return out;
    };
    for (let turn = 0; turn < 7; turn += 1) {
      const live = inside(), edges = new Set<string>(), want: Point[] = [];
      for (const t of live) for (let i = 0; i < 3; i += 1) edges.add(key(net.v[t + i], net.v[t + ((i + 1) % 3)]));
      // The outline itself must be there.
      ids.forEach((r) => r.forEach((a, i) => { const b = r[(i + 1) % r.length]; if (a === b) return; rims.add(key(a, b)); if (!edges.has(key(a, b)) && turn < 3 && length(sub(P[a], P[b])) > 0.003) want.push([(net.x[a] + net.x[b]) / 2, (net.y[a] + net.y[b]) / 2]); }));
      for (const e of edges) {
        if (rims.has(e)) continue;
        const [a, b] = e.split('_').map(Number), l = length(sub(P[a], P[b]));
        if (l < fine || (l < size * 1.5 && dot(N[a], N[b]) > bend)) continue;
        const q: Point = [(net.x[a] + net.x[b]) / 2, (net.y[a] + net.y[b]) / 2];
        if (within(flat, q[0], q[1]) && clear(q, Math.hypot(net.x[a] - net.x[b], net.y[a] - net.y[b]) * 0.22)) want.push(q);
      }
      if (!want.length) break;
      for (const q of want) put(q);
    }
    const id = new Map<number, number>(), corner = (k: number) => { let v = id.get(k); if (v === undefined) id.set(k, (v = this.vertex(lift ? rise(P[k], N[k], lift) : P[k], N[k], cut.color, cut.mat))); return v; };
    for (const t of inside()) for (const i of hand > 0 ? [0, 1, 2] : [0, 2, 1]) this.i.push(corner(net.v[t + i]));
    return this;
  }

  finish(): Sheet {
    return { position: new Float32Array(this.p), normal: new Int16Array(this.n), color: new Uint8Array(this.c), linePosition: new Float32Array(this.lp), lineColor: new Uint8Array(this.lc), index: new Uint32Array(this.i) };
  }
}
