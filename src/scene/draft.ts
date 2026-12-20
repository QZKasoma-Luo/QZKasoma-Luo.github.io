// Geometry pen. Every part of the model is drafted here into flat arrays:
// triangles with a normal, a colour and a material id, plus thin ink lines
// along the edges that a drafter would draw by hand.
import { TAU, apply, cross, identity, length, multiply, normalize, pose, sub } from './math';
import type { Mat4, Vec3 } from './math';

/** Material ids are read by the fragment shader (see shaders.ts). */
export const MAT = { clay: 0, ground: 1, metal: 2, signal: 3, glass: 4, wall: 5, kelp: 6, alert: 7, solar: 8 } as const;
/** One of the ids above, or one a page adds for its own shader. */
export type Material = number;

export const INK = {
  snow: 0xfbfbf7,
  white: 0xf1f1ec,
  fog: 0xd6dad9,
  silver: 0xb1babf,
  grey: 0x87929a,
  steel: 0x56626c,
  graphite: 0x2d343b,
  ink: 0x151a1f,
  yellow: 0xffd800,
  glass: 0x1b2f3d,
  coral: 0xff5a3c,
} as const;

interface Opt {
  mat?: Material;
  /** Draw edge lines. `false` for parts too small to outline. */
  edge?: boolean;
  n?: number;
}

export interface Sheet {
  /** x y z, per vertex */
  position: Float32Array;
  /** normal, as normalised bytes or, for polished parts, words; w carries a sway weight for kelp */
  normal: Int8Array | Int16Array;
  /** r g b + material id */
  color: Uint8Array;
  linePosition: Float32Array;
  lineColor: Uint8Array;
  /** Corners of the triangles, when vertices are shared between them. */
  index?: Uint32Array;
}

export class Draft {
  protected p: number[] = [];
  protected nn: number[] = [];
  protected c: number[] = [];
  protected lp: number[] = [];
  protected lc: number[] = [];
  protected m: Mat4 = identity();

  /** Draft inside a moved and turned local frame. */
  at(x: number, y: number, z: number, turn: { ry?: number; rx?: number; rz?: number; s?: number } | null, fn: () => void) {
    const outer = this.m;
    this.m = multiply(outer, pose(x, y, z, turn?.ry ?? 0, turn?.rx ?? 0, turn?.rz ?? 0, turn?.s ?? 1));
    fn();
    this.m = outer;
    return this;
  }

  protected vertex(p: Vec3, n: Vec3, color: number, mat: number, sway = 0) {
    this.p.push(p[0], p[1], p[2]);
    this.nn.push(Math.round(n[0] * 127), Math.round(n[1] * 127), Math.round(n[2] * 127), Math.round(sway * 127));
    this.c.push((color >> 16) & 255, (color >> 8) & 255, color & 255, mat);
  }

  tri(a: Vec3, b: Vec3, c: Vec3, color: number, mat: number = MAT.clay) {
    const A = apply(this.m, a), B = apply(this.m, b), C = apply(this.m, c);
    const n = normalize(cross(sub(B, A), sub(C, A)));
    this.vertex(A, n, color, mat);
    this.vertex(B, n, color, mat);
    this.vertex(C, n, color, mat);
    return this;
  }

  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, color: number, mat: number = MAT.clay) {
    return this.tri(a, b, c, color, mat).tri(a, c, d, color, mat);
  }

  poly(points: Vec3[], color: number, mat: number = MAT.clay) {
    for (let i = 1; i < points.length - 1; i += 1) this.tri(points[0], points[i], points[i + 1], color, mat);
    return this;
  }

  /** Vertex with its own normal and sway weight, already in world space. */
  raw(p: Vec3, n: Vec3, color: number, mat: number, sway = 0) {
    this.vertex(p, n, color, mat, sway);
    return this;
  }

  line(a: Vec3, b: Vec3, color: number = INK.ink, alpha = 1) {
    const A = apply(this.m, a), B = apply(this.m, b);
    this.lp.push(A[0], A[1], A[2], B[0], B[1], B[2]);
    const r = (color >> 16) & 255, g = (color >> 8) & 255, bl = color & 255, al = Math.round(alpha * 255);
    this.lc.push(r, g, bl, al, r, g, bl, al);
    return this;
  }

  /** Curved surface through a grid of points, rows by columns. `round` joins the last column to the first. */
  net(rows: Vec3[][], color: number, opt: Opt & { round?: boolean } = {}) {
    const n = rows.length, w = rows[0].length, mat = opt.mat ?? MAT.clay;
    const side = (i: number, j: number) => {
      const a = opt.round ? (j - 1 + w) % w : Math.max(j - 1, 0), b = opt.round ? (j + 1) % w : Math.min(j + 1, w - 1);
      return sub(rows[i][b], rows[i][a]);
    };
    const normals = rows.map((row, i) => row.map((_, j) => {
      const rise = sub(rows[Math.min(i + 1, n - 1)][j], rows[Math.max(i - 1, 0)][j]);
      // A row may shrink to one point. Its neighbour knows which way the surface runs.
      let across = side(i, j);
      if (length(across) < 1e-5) across = side(i > 0 ? i - 1 : 1, j);
      const k = cross(across, rise), m = this.m;
      return normalize([m[0] * k[0] + m[4] * k[1] + m[8] * k[2], m[1] * k[0] + m[5] * k[1] + m[9] * k[2], m[2] * k[0] + m[6] * k[1] + m[10] * k[2]]);
    }));
    const placed = rows.map((row) => row.map((p) => apply(this.m, p)));
    for (let i = 0; i < n - 1; i += 1) for (let j = 0; j < (opt.round ? w : w - 1); j += 1) {
      const q = (j + 1) % w;
      for (const [a, b] of [[i, j], [i, q], [i + 1, q], [i, j], [i + 1, q], [i + 1, j]]) this.vertex(placed[a][b], normals[a][b], color, mat);
    }
    return this;
  }

  /** Flat plate from an outline in the local XZ plane. The outline must be visible from its centre. */
  slab(shape: [number, number][], y0: number, y1: number, color: number, opt: Opt & { side?: number; sideMat?: Material } = {}) {
    const n = shape.length, mat = opt.mat ?? MAT.clay;
    const c = shape.reduce((m, p) => [m[0] + p[0] / n, m[1] + p[1] / n], [0, 0]);
    for (let i = 0; i < n; i += 1) {
      const a = shape[i], b = shape[(i + 1) % n];
      this.tri([c[0], y1, c[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], color, mat);
      this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], opt.side ?? color, opt.sideMat ?? mat);
      if (opt.edge !== false) this.line([a[0], y1, a[1]], [b[0], y1, b[1]], INK.ink, 0.5).line([a[0], y0, a[1]], [b[0], y0, b[1]], INK.ink, 0.35);
    }
    return this;
  }

  path(points: Vec3[], color: number = INK.ink, alpha = 1, closed = false) {
    for (let i = 1; i < points.length; i += 1) this.line(points[i - 1], points[i], color, alpha);
    if (closed) this.line(points[points.length - 1], points[0], color, alpha);
    return this;
  }

  /** Box by centre and size. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number = INK.white, opt: Opt = {}) {
    const X = w / 2, Y = h / 2, Z = d / 2;
    const v: Vec3[] = [
      [x - X, y - Y, z - Z], [x + X, y - Y, z - Z], [x + X, y + Y, z - Z], [x - X, y + Y, z - Z],
      [x - X, y - Y, z + Z], [x + X, y - Y, z + Z], [x + X, y + Y, z + Z], [x - X, y + Y, z + Z],
    ];
    const mat = opt.mat ?? MAT.clay;
    for (const [a, b, c, e] of [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [7, 6, 2, 3], [0, 1, 5, 4]]) {
      this.quad(v[a], v[b], v[c], v[e], color, mat);
    }
    if (opt.edge !== false) {
      for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]) {
        this.line(v[a], v[b], INK.ink, 0.62);
      }
    }
    return this;
  }

  /** Solid of revolution around the local Y axis, from [radius, height] pairs. */
  lathe(profile: [number, number][], color: number | number[], opt: Opt & { x?: number; z?: number; arc?: number; phase?: number; rings?: number[] } = {}) {
    const n = opt.n ?? 20, mat = opt.mat ?? MAT.clay, arc = opt.arc ?? TAU, phase = opt.phase ?? 0;
    const ox = opt.x ?? 0, oz = opt.z ?? 0;
    const at = (r: number, y: number, i: number): Vec3 => {
      const a = phase + (arc * i) / n;
      return [ox + Math.sin(a) * r, y, oz + Math.cos(a) * r];
    };
    for (let k = 1; k < profile.length; k += 1) {
      const [r0, y0] = profile[k - 1], [r1, y1] = profile[k];
      const tint = Array.isArray(color) ? color[k - 1] ?? color[color.length - 1] : color;
      for (let i = 0; i < n; i += 1) {
        const a = at(r0, y0, i), b = at(r0, y0, i + 1), c = at(r1, y1, i + 1), d = at(r1, y1, i);
        if (r0 > 1e-5) this.tri(a, b, c, tint, mat);
        if (r1 > 1e-5) this.tri(a, c, d, tint, mat);
      }
    }
    const rings = opt.edge === false ? [] : opt.rings ?? profile.map((_, i) => i);
    for (const k of rings) {
      const [r, y] = profile[k];
      if (r < 0.012) continue;
      for (let i = 0; i < n; i += 1) this.line(at(r, y, i), at(r, y, i + 1), INK.ink, 0.5);
    }
    return this;
  }

  /** Straight rod between two points. */
  rod(a: Vec3, b: Vec3, r: number, color: number = INK.white, opt: Opt = {}) {
    const n = opt.n ?? 6, mat = opt.mat ?? MAT.clay;
    const d = normalize(sub(b, a));
    const side = normalize(cross(d, Math.abs(d[1]) > 0.94 ? [1, 0, 0] : [0, 1, 0]));
    const up = cross(side, d);
    const ring = (p: Vec3, i: number): Vec3 => {
      const t = (TAU * i) / n, c = Math.cos(t) * r, s = Math.sin(t) * r;
      return [p[0] + side[0] * c + up[0] * s, p[1] + side[1] * c + up[1] * s, p[2] + side[2] * c + up[2] * s];
    };
    for (let i = 0; i < n; i += 1) this.quad(ring(a, i), ring(a, i + 1), ring(b, i + 1), ring(b, i), color, mat);
    this.poly(Array.from({ length: n }, (_, i) => ring(b, i)), color, mat);
    this.poly(Array.from({ length: n }, (_, i) => ring(a, n - i)), color, mat);
    return this;
  }

  /** Pipe through a list of points. */
  tube(points: Vec3[], r: number, color: number, opt: Opt = {}) {
    for (let i = 1; i < points.length; i += 1) this.rod(points[i - 1], points[i], r, color, { n: 5, ...opt });
    return this;
  }

  /** Torus lying in the local XZ plane. */
  torus(x: number, y: number, z: number, R: number, r: number, color: number, opt: Opt & { k?: number } = {}) {
    const n = opt.n ?? 28, k = opt.k ?? 8, mat = opt.mat ?? MAT.clay;
    const at = (i: number, j: number): Vec3 => {
      const a = (TAU * i) / n, b = (TAU * j) / k, q = R + r * Math.cos(b);
      return [x + Math.sin(a) * q, y + Math.sin(b) * r, z + Math.cos(a) * q];
    };
    for (let i = 0; i < n; i += 1) for (let j = 0; j < k; j += 1) this.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), color, mat);
    return this;
  }

  /** Prism from a polygon in the local XY plane, extruded along Z. */
  prism(shape: [number, number][], z0: number, z1: number, color: number, opt: Opt = {}) {
    const mat = opt.mat ?? MAT.clay;
    const front = shape.map(([x, y]): Vec3 => [x, y, z1]);
    const back = shape.map(([x, y]): Vec3 => [x, y, z0]);
    this.poly(front, color, mat);
    this.poly([...back].reverse(), color, mat);
    for (let i = 0; i < shape.length; i += 1) {
      const j = (i + 1) % shape.length;
      this.quad(back[i], back[j], front[j], front[i], color, mat);
      if (opt.edge !== false) {
        this.line(front[i], front[j], INK.ink, 0.62).line(back[i], back[j], INK.ink, 0.62).line(back[i], front[i], INK.ink, 0.62);
      }
    }
    return this;
  }

  /** Post-and-rail fence that follows a list of points. */
  rail(points: Vec3[], height = 0.16, gap = 0.2, color: number = INK.steel) {
    for (let i = 1; i < points.length; i += 1) {
      const a = points[i - 1], b = points[i];
      const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / gap));
      for (let j = 0; j <= n; j += 1) {
        const t = j / n;
        const p: Vec3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
        this.rod(p, [p[0], p[1] + height, p[2]], 0.0065, color, { n: 4, mat: MAT.metal });
      }
      for (const h of [0.5, 1]) {
        this.rod([a[0], a[1] + height * h, a[2]], [b[0], b[1] + height * h, b[2]], 0.006, color, { n: 4, mat: MAT.metal });
      }
    }
    return this;
  }

  finish(): Sheet {
    return {
      position: new Float32Array(this.p),
      normal: new Int8Array(this.nn),
      color: new Uint8Array(this.c),
      linePosition: new Float32Array(this.lp),
      lineColor: new Uint8Array(this.lc),
    };
  }
}
