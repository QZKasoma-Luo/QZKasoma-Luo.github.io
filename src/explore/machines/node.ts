// A sensor node for the sea bed: electronics in a glass ball, a yellow shell round it,
// a frame that stands on the bottom, a probe, and the head that talks by sound.
import { TAU, clamp, mix, pose, smooth } from '../../scene/math';
import type { Vec3 } from '../../scene/math';
import { INK, M, Pen, circle } from '../kit/pen';
import type { Point } from '../kit/pen';
import { on, out, write } from './rig';
import type { Exhibit, State } from './rig';

const BLACK = 0x15191d, DARK = 0x2a3138, YELLOW = 0xffd400, WHITE = 0xe3e8ea, ALU = 0xb9c2c8;
/** Middle of the ball and its radius. */
const Y = 0.1, BALL = 1.42;
const FLOOR = -3.1;

/** Half of the shell: ribs and rings with windows between them. `up` is +1 for the cover, −1 for the tray. */
function shell(up: 1 | -1) {
  const d = new Pen(), r = BALL + 0.1, t = 0.13;
  d.at(0, Y, 0, null, () => {
    const band = (a0: number, a1: number, q: number, color: number) => {
      const p: Point[] = [], n = 8;
      for (let i = 0; i <= n; i += 1) { const a = mix(a0, a1, i / n); p.push([Math.cos(a) * q, up * Math.sin(a) * q]); }
      for (let i = n; i >= 0; i -= 1) { const a = mix(a0, a1, i / n); p.push([Math.cos(a) * (q + t), up * Math.sin(a) * (q + t)]); }
      p.push(p[0]);
      d.turn(up > 0 ? p.reverse() : p, color, { n: 72, mat: M.paint, crease: 0.5, edge: false });
    };
    // Flange with its bolts, then ribs up to the crown
    d.turn(([[r, 0.005], [r + 0.4, 0.005], [r + 0.42, 0.03], [r + 0.42, 0.11], [r + 0.39, 0.14], [r + t, 0.14], [r, 0.12], [r, 0.005]] as Point[]).map(([x, y]): Point => [x, y * up]).sort(() => 0), YELLOW, { n: 72, mat: M.paint, crease: 0.5 });
    d.at(0, up * 0.14, 0, up > 0 ? null : { rx: Math.PI }, () => d.bolts(r + 0.27, 0, 12, 0.06, INK.silver, 0.13));
    band(0.06, up > 0 ? 0.2 : 0.62, r, YELLOW);
    band(up > 0 ? 1.0 : 1.12, up > 0 ? 1.2 : 1.36, r, YELLOW);
    const n = 10;
    for (let k = 0; k < n; k += 1) d.at(0, 0, 0, { ry: (k / n) * TAU }, () => {
      const p: Point[] = [], m = 12, a0 = 0.1, a1 = up > 0 ? 1.1 : 1.24;
      for (let i = 0; i <= m; i += 1) { const a = mix(a0, a1, i / m); p.push([Math.cos(a) * r, up * Math.sin(a) * r]); }
      for (let i = m; i >= 0; i -= 1) { const a = mix(a0, a1, i / m), q = r + 0.2; p.push([Math.cos(a) * q, up * Math.sin(a) * q]); }
      d.cut(p, [], -0.06, 0.06, YELLOW, { bevel: 0.02, mat: M.paint, smooth: 0.5, edge: false });
    });
  });
  return d.finish();
}
function ball() {
  const d = new Pen(), p: Point[] = [];
  for (let i = 0; i <= 36; i += 1) { const a = (i / 36 - 0.5) * Math.PI; p.push([Math.cos(a) * BALL, Y + Math.sin(a) * BALL]); }
  d.turn(p, 0xdff1f6, { n: 64, mat: M.glass, crease: 1.4, edge: false });
  return d.finish();
}
function core() {
  const d = new Pen();
  d.at(0, Y, 0, null, () => {
    // Ring of cells at the bottom, two boards above, a rod through all of it
    d.rod([0, -1.1, 0], [0, 1.05, 0], 0.05, ALU, { n: 14, mat: M.brushed });
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * TAU;
      d.turn([[0, -0.78], [0.17, -0.78], [0.18, -0.76], [0.18, 0.02], [0.15, 0.05], [0.07, 0.05], [0.07, 0.08], [0, 0.08]], [DARK, DARK, i % 2 ? YELLOW : WHITE, DARK, DARK, INK.silver, INK.silver], { n: 22, x: Math.sin(a) * 0.66, z: Math.cos(a) * 0.66, mat: M.paint, edge: false });
    }
    for (const y of [-0.82, 0.12]) d.at(0, y, 0, { rx: -Math.PI / 2 }, () => d.cut(circle(0.96, 48), [circle(0.06, 12)], -0.025, 0.025, DARK, { bevel: 0.008, mat: M.paint }));
    for (const [y, r] of [[0.42, 0.9], [0.74, 0.72]]) {
      d.at(0, y, 0, { rx: -Math.PI / 2 }, () => d.cut(circle(r, 44), [circle(0.06, 12)], -0.02, 0.02, 0x1d5c45, { mat: M.paint, edge: true }));
      for (let i = 0; i < 4; i += 1) { const a = (i / 4) * TAU + 0.4; d.rod([Math.sin(a) * (r - 0.1), y - 0.3, Math.cos(a) * (r - 0.1)], [Math.sin(a) * (r - 0.1), y + 0.05, Math.cos(a) * (r - 0.1)], 0.028, 0xd9b24a, { n: 8, mat: M.brass }); }
    }
    d.block(0.34, 0.49, 0.24, 0.36, 0.1, 0.36, 0.02, BLACK, { mat: M.paint, edge: true }).block(-0.4, 0.48, 0.2, 0.24, 0.08, 0.4, 0.02, ALU, { mat: M.metal }).block(0.05, 0.5, -0.5, 0.5, 0.12, 0.2, 0.02, WHITE, { mat: M.paint });
    d.block(0.22, 0.8, 0.22, 0.3, 0.08, 0.3, 0.02, BLACK, { mat: M.paint, edge: true }).block(-0.3, 0.8, -0.1, 0.16, 0.07, 0.16, 0.02, 0x2f6fb5, { mat: M.paint });
    for (let i = 0; i < 3; i += 1) d.block(-0.3 + i * 0.12, 0.775, 0.5, 0.06, 0.04, 0.06, 0.01, i === 1 ? YELLOW : 0x7fe0a0, { mat: M.lamp });
  });
  return d.finish();
}
/** The voice: a rubber-faced sounder on a short mast, in a guard of rods. Its foot is at y = 0. */
function head() {
  const d = new Pen();
  d.turn([[0, 0], [0.44, 0], [0.46, 0.03], [0.46, 0.1], [0.2, 0.14], [0.14, 0.2], [0.14, 0.5], [0.3, 0.54], [0.32, 0.58], [0.32, 0.7], [0.28, 0.72]], [DARK, DARK, DARK, DARK, DARK, ALU, DARK, YELLOW, YELLOW, YELLOW], { n: 44, mats: [M.paint, M.paint, M.paint, M.paint, M.paint, M.brushed, M.paint, M.signal, M.signal, M.signal] });
  const dome: Point[] = [[0.3, 0.72], [0.31, 1.12]];
  for (let i = 0; i <= 10; i += 1) { const a = (i / 10) * (Math.PI / 2); dome.push([Math.cos(a) * 0.31, 1.12 + Math.sin(a) * 0.28]); }
  d.turn(dome, BLACK, { n: 44, mat: M.rubber, crease: 0.9, edge: false });
  for (let k = 0; k < 4; k += 1) d.turn([[0.312, 0.8 + k * 0.1], [0.33, 0.815 + k * 0.1], [0.312, 0.83 + k * 0.1]], BLACK, { n: 44, mat: M.rubber, edge: false });
  for (let i = 0; i < 4; i += 1) { const a = (i / 4) * TAU + 0.4, s = Math.sin(a), c = Math.cos(a); d.pipe([[s * 0.4, 0.06, c * 0.4], [s * 0.52, 0.4, c * 0.52], [s * 0.52, 1.1, c * 0.52], [s * 0.44, 1.45, c * 0.44], [s * 0.2, 1.62, c * 0.2], [0, 1.66, 0]], 0.03, INK.silver, { n: 8, mat: M.chrome }); }
  return d.finish();
}
function frame() {
  const d = new Pen();
  const hoop = (y: number, r: number, q: number, color: number) => d.pipe(Array.from({ length: 64 }, (_, i): Vec3 => [Math.sin((i / 64) * TAU) * r, y, Math.cos((i / 64) * TAU) * r]), q, color, { n: 12, mat: M.paint, closed: true });
  hoop(-0.16, 1.98, 0.075, WHITE);
  hoop(-2.1, 2.5, 0.085, WHITE);
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * TAU + 0.5, at = (r: number, y: number, o = 0): Vec3 => [Math.sin(a + o) * r, y, Math.cos(a + o) * r];
    d.pipe([at(1.98, 0.0), at(2.18, -0.9), at(2.5, -2.1), at(2.82, -2.86)], 0.1, WHITE, { n: 14, mat: M.paint });
    d.pipe([at(1.98, -0.16, 0.36), at(2.5, -2.1, 0.0)], 0.05, WHITE, { n: 10, mat: M.paint }).pipe([at(1.98, -0.16, -0.36), at(2.5, -2.1, 0.0)], 0.05, WHITE, { n: 10, mat: M.paint });
    d.at(...at(2.84, FLOOR), null, () => { d.turn([[0, 0], [0.56, 0], [0.58, 0.04], [0.56, 0.08], [0.2, 0.12], [0.16, 0.26], [0, 0.26]], [DARK], { n: 40, mat: M.paint }); d.bolts(0.4, 0.08, 6, 0.045); });
    // Clamps that hold the shell's flange
    d.at(...at(1.94, 0.1), { ry: a }, () => d.block(0, 0, 0, 0.36, 0.44, 0.26, 0.04, DARK, { mat: M.paint }));
  }
  return d.finish();
}
/** Weights low on the legs keep it down. */
function weight() {
  const d = new Pen();
  d.at(0, -2.56, 0, null, () => { for (const y of [0, 0.2, 0.4]) d.turn([[0.16, y], [0.86, y], [0.9, y + 0.03], [0.9, y + 0.14], [0.86, y + 0.17], [0.16, y + 0.17]], [DARK], { n: 56, mat: M.paint }); });
  for (let i = 0; i < 3; i += 1) { const a = (i / 3) * TAU + 0.5; d.rod([Math.sin(a) * 0.5, -2.2, Math.cos(a) * 0.5], [Math.sin(a) * 2.46, -2.12, Math.cos(a) * 2.46], 0.055, WHITE, { n: 12, mat: M.paint }); }
  d.rod([0, -2.6, 0], [0, -1.86, 0], 0.1, INK.silver, { n: 18, mat: M.chrome }).rod([0, -1.96, 0], [0, -1.86, 0], 0.2, YELLOW, { n: 6, mat: M.signal });
  return d.finish();
}
/** Probe for salt, heat and depth, in a guard. Upright, axis at the origin. */
function probe() {
  const d = new Pen();
  d.turn([[0, -0.9], [0.18, -0.9], [0.2, -0.86], [0.2, 0.5], [0.16, 0.56], [0.1, 0.58], [0.1, 0.72], [0, 0.72]], [DARK, DARK, WHITE, DARK, DARK, YELLOW], { n: 32, mats: [M.paint, M.paint, M.paint, M.paint, M.paint, M.signal] });
  d.tile([[-0.1, -0.5, 0.202], [0.1, -0.5, 0.202], [0.1, 0.3, 0.202], [-0.1, 0.3, 0.202]], 0);
  for (const [x, z] of [[0.08, 0.05], [-0.08, 0.05], [0, -0.09]]) d.turn([[0.035, -1.22], [0.045, -1.2], [0.045, -0.9]], 0xd9b24a, { n: 12, x, z, mat: M.brass, edge: false });
  for (let i = 0; i < 4; i += 1) { const a = (i / 4) * TAU + 0.4; d.pipe([[Math.sin(a) * 0.19, -0.84, Math.cos(a) * 0.19], [Math.sin(a) * 0.24, -1.1, Math.cos(a) * 0.24], [Math.sin(a) * 0.14, -1.36, Math.cos(a) * 0.14], [0, -1.4, 0]], 0.018, INK.silver, { n: 6, mat: M.chrome }); }
  for (const y of [-0.5, 0.3]) d.block(0, y, -0.24, 0.44, 0.12, 0.24, 0.03, DARK, { mat: M.paint });
  return d.finish();
}
/** Leads from the probe and the head into the ball. */
function leads() {
  const d = new Pen(), curve = (p: Vec3[], color: number) => {
    const pts: Vec3[] = [];
    for (let k = 0; k < p.length - 1; k += 1) for (let j = 0; j < 8; j += 1) { const [a, b, c, e] = [p[Math.max(0, k - 1)], p[k], p[k + 1], p[Math.min(p.length - 1, k + 2)]], t = j / 8; pts.push([0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + e[q]) * t ** 3)) as Vec3); }
    d.pipe([...pts, p[p.length - 1]], 0.045, color, { n: 8, mat: M.rubber });
  };
  curve([[1.02, -0.6, 2.1], [0.98, 0.0, 2.2], [0.75, 0.75, 1.7], [0.42, 1.35, 1.0], [0.2, 1.62, 0.42]], BLACK);
  curve([[-0.2, 2.1, 0.1], [-0.75, 2.1, 0.5], [-0.95, 1.72, 0.7], [-0.5, 1.55, 0.6]], YELLOW);
  return d.finish();
}

/** Messages a second on the slider's way from few to a flood. */
export const perSecond = (value: number) => 0.2 * 30 ** value;
export const node: Exhibit = {
  yaw: -0.35, pitch: 0.2, spread: 1.5, centre: [0, -0.36, 0], middle: [0, 1.0, 0], floor: FLOOR, value: 0.32,
  pace: () => 0,
  build: () => ({ cover: shell(1), tray: shell(-1), ball: ball(), core: core(), head: head(), frame: frame(), weight: weight(), probe: probe(), leads: leads() }),
  stand(s: State) {
    const top = out(s, [0, 2.75, 0], 0, 0.85);
    return [
      { part: 'frame', at: out(s, [0, 0, 0]) }, { part: 'weight', at: out(s, [0, 0.1, 0], 0.3, 1) }, { part: 'tray', at: out(s, [0, 0.35, 0], 0.15, 0.95) },
      { part: 'core', at: on(out(s, [-3.5, 0.8, 0.9], 0.12, 1), pose(0, 0, 0, 0.5 * s.apart)) }, { part: 'ball', at: out(s, [0, 1.3, 0], 0.1, 0.9), glass: true }, { part: 'cover', at: top },
      { part: 'head', at: on(out(s, [0, 3.3, 0], 0, 0.8), pose(0, Y + BALL + 0.14, 0)) }, { part: 'leads', at: out(s, [0, 0, 0]), hidden: s.apart > 0.02 },
      { part: 'probe', at: on(out(s, [1.6, 0.2, 1.3], 0.05, 0.9), pose(1.02, -1.1, 2.1, 0.45)) },
    ];
  },
  marks: [['sounder', 'head', [0, 1.66, 0]], ['cover', 'cover', [0.9, 1.4, 0]], ['ball', 'ball', [0.9, 1.1, 0.6]], ['electronics', 'core', [0, 1.1, 0]], ['tray', 'tray', [1.8, 0.0, 0.5]], ['frame', 'frame', [-2.4, -1.6, 0.9]], ['weights', 'weight', [0, -1.86, 0]], ['probe', 'probe', [0, 0.72, 0]]],
  pictures: [{ w: 120, h: 480, draw(g, w, h) { g.fillStyle = '#e3e8ea'; g.fillRect(0, 0, w, h); g.save(); g.translate(88, h - 30); g.rotate(-Math.PI / 2); write(g, 'QZ—05', 0, 0, 82, { color: '#171819', fit: h - 60 }); g.restore(); } }],
  light(s, at, glows, strokes) {
    // Every message leaves as a ring of sound. Too many of them run into one another.
    const rate = perSecond(s.value), speed = 1.5, reach = 4.2, flood = smooth(0.62, 0.9, s.value), o = at('head', [0, 1.1, 0]);
    const first = Math.ceil((s.time - reach / speed) * rate);
    for (let k = first; k <= s.time * rate; k += 1) {
      const r = (s.time - k / rate) * speed, gain = clamp(1 - r / reach) ** 1.4 * smooth(0.1, 0.5, r);
      if (gain < 0.02) continue;
      const color: [number, number, number, number] = [1, mix(0.86, 0.36, flood), mix(0.1, 0.24, flood), gain];
      for (const tilt of [0.0, 0.42]) {
        const h = Math.sin(tilt) * r, q = Math.cos(tilt) * r;
        strokes.add(Array.from({ length: 49 }, (_, i): Vec3 => [o[0] + Math.sin((i / 48) * TAU) * q, o[1] + h, o[2] + Math.cos((i / 48) * TAU) * q]), color, tilt ? 1.2 : 2.2);
      }
    }
    glows.add(o, 1.2, [1, mix(0.8, 0.3, flood), 0.12], 0.16 + 0.3 * flood);
  },
};
