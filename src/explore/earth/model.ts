// The earth and what stands on it: a ball whose shore and grid the shader draws, a marker
// for every place, and the routes as thin tubes that carry data in their colour.
import type { Sheet } from '../../scene/draft';
import { TAU, cross, normalize, sub } from '../../scene/math';
import type { Vec3 } from '../../scene/math';
import { INK, M, Pen } from '../kit/pen';
import { MAST, R, WAYS } from './globe';

/** Material ids for the scene's shader: the ground of the earth, a route. */
export const BALL = 24, WAY = 26;

/** A ball of 256 faces round and 128 from pole to pole, its corners shared. */
function ball(): Sheet {
  const X = 256, Y = 128, n = (X + 1) * (Y + 1), position = new Float32Array(n * 3), normal = new Int8Array(n * 4), color = new Uint8Array(n * 4), index = new Uint32Array(X * Y * 6);
  for (let j = 0; j <= Y; j += 1) for (let i = 0; i <= X; i += 1) {
    const lat = Math.PI / 2 - (j / Y) * Math.PI, lon = (i / X) * TAU - Math.PI, k = j * (X + 1) + i;
    const p = [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
    position.set(p.map((v) => v * R), k * 3);
    normal.set([...p.map((v) => Math.round(v * 127)), 0], k * 4);
    color.set([0, 0, 0, BALL], k * 4);
  }
  for (let j = 0, o = 0; j < Y; j += 1) for (let i = 0; i < X; i += 1, o += 6) {
    const a = j * (X + 1) + i, c = a + X + 1;
    index.set([a, c, a + 1, a + 1, c, c + 1], o);
  }
  return { position, normal, color, index, linePosition: new Float32Array(0), lineColor: new Uint8Array(0) };
}

/** Every route as a thin tube. Red: how far along, 0–255. Green: which route, in steps of 16. */
function routes(d: Pen) {
  const k = 7, rad = 0.024;
  WAYS.forEach((w, n) => {
    const pts = w.line, dir = pts.map((_, i) => normalize(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)])));
    let side = normalize(cross(dir[0], normalize(pts[0])));
    const rings = pts.map((p, i) => {
      side = normalize(sub(side, dir[i].map((v) => v * (side[0] * dir[i][0] + side[1] * dir[i][1] + side[2] * dir[i][2])) as Vec3));
      const up = cross(side, dir[i]);
      return Array.from({ length: k }, (_, j): [Vec3, Vec3] => {
        const a = (TAU * j) / k, o: Vec3 = [side[0] * Math.cos(a) + up[0] * Math.sin(a), side[1] * Math.cos(a) + up[1] * Math.sin(a), side[2] * Math.cos(a) + up[2] * Math.sin(a)];
        return [[p[0] + o[0] * rad, p[1] + o[1] * rad, p[2] + o[2] * rad], o];
      });
    });
    const tint = (i: number) => (Math.round((i / (pts.length - 1)) * 255) << 16) | ((n * 16 + 8) << 8);
    for (let i = 0; i < pts.length - 1; i += 1) for (let j = 0; j < k; j += 1) {
      const a = rings[i], b = rings[i + 1], q = (j + 1) % k, ca = tint(i), cb = tint(i + 1);
      d.raw(a[j][0], a[j][1], ca, WAY).raw(b[j][0], b[j][1], cb, WAY).raw(b[q][0], b[q][1], cb, WAY);
      d.raw(a[j][0], a[j][1], ca, WAY).raw(b[q][0], b[q][1], cb, WAY).raw(a[q][0], a[q][1], ca, WAY);
    }
  });
}

/** The foot of a marker, upright in its own frame: a yellow ring on the ground and a thin mast. */
function post(d: Pen) {
  d.arc(0.05, 0.085, 0, 0.012, 0, TAU, INK.yellow, { mat: M.signal, edge: false, n: 24 });
  d.rod([0, 0, 0], [0, MAST - 0.04, 0], 0.011, INK.steel, { n: 6, mat: M.metal, edge: false });
}
/** Its head, which turns: a diamond, where the routes begin. */
function head(d: Pen) {
  const r = 0.05, t: Vec3 = [0, r * 1.5, 0], b: Vec3 = [0, -r * 1.5, 0], q: Vec3[] = [[r, 0, 0], [0, 0, r], [-r, 0, 0], [0, 0, -r]];
  for (let i = 0; i < 4; i += 1) {
    const u = q[i], v = q[(i + 1) % 4];
    d.tri(t, v, u, INK.yellow, M.signal).tri(b, u, v, INK.yellow, M.signal).line(u, v, INK.ink, 0.7).line(t, u, INK.ink, 0.6);
  }
}

export interface Model { ball: Sheet; routes: Sheet; post: Sheet; head: Sheet }
const draw = (fn: (d: Pen) => void) => {
  const d = new Pen();
  fn(d);
  return d.finish();
};
export const build = (): Model => ({ ball: ball(), routes: draw(routes), post: draw(post), head: draw(head) });
