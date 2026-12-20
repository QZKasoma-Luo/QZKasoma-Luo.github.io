// A phone, taken apart layer by layer. Screen towards +z. The app on it is drawn here
// for the model; it is not a screenshot of pigy.
import { TAU, pose, smooth } from '../../scene/math';
import type { Vec3 } from '../../scene/math';
import { INK, M, Pen, circle, rounded } from '../kit/pen';
import type { Point } from '../kit/pen';
import { on, out, write } from './rig';
import type { Exhibit, State } from './rig';

const BLACK = 0x15191d, DARK = 0x2a3138, YELLOW = 0xffd400, WHITE = 0xe3e8ea, PINK = 0xf0b7ab, COPPER = 0xd08a55;
const W = 3.4, H = 7.0, R = 0.6;
/** Camera island, in front view. */
const CX = 0.82, CY = 2.42;

function frame() {
  const d = new Pen();
  d.cut(rounded(W, H, R, 9), [rounded(W - 0.2, H - 0.2, R - 0.1, 9)], -0.17, 0.17, 0xc6ced3, { bevel: 0.045, mat: M.brushed, smooth: 0.6, edge: false });
  // Keys on the right edge, seams of the aerials, socket and sound holes
  d.block(W / 2 + 0.02, 1.0, 0, 0.06, 0.72, 0.13, 0.025, YELLOW, { mat: M.signal });
  d.block(W / 2 + 0.02, 2.2, 0, 0.06, 1.2, 0.13, 0.025, 0xc6ced3, { mat: M.brushed });
  for (const [x, y] of [[-1, 2.7], [1, 2.95], [-1, -2.7], [1, -2.7]]) d.block(x * (W / 2 - 0.012), y, 0, 0.028, 0.05, 0.25, 0.002, 0x7f8b93, { mat: M.rubber });
  d.at(0, -H / 2 - 0.002, 0, null, () => { d.block(0, 0, 0, 0.5, 0.012, 0.15, 0.005, BLACK, { mat: M.clay }); for (let i = 0; i < 5; i += 1) for (const s of [-1, 1]) d.block(s * (0.52 + i * 0.12), 0, 0, 0.06, 0.012, 0.06, 0.005, BLACK, { mat: M.clay }); });
  return d.finish();
}
function panel() {
  const d = new Pen(), w = W - 0.24, h = H - 0.24;
  d.cut(rounded(w, h, R - 0.12, 9), [], 0.07, 0.135, BLACK, { bevel: 0.015, mat: M.paint, smooth: 0.6 });
  d.tile([[-w / 2, -h / 2, 0.137], [w / 2, -h / 2, 0.137], [w / 2, h / 2, 0.137], [-w / 2, h / 2, 0.137]], 0, M.screen);
  // Ribbon to the board
  d.pipe([[0.3, -h / 2 + 0.3, 0.06], [0.3, -h / 2 + 0.3, -0.02], [0.3, -h / 2 + 0.8, -0.04]], 0.03, COPPER, { n: 6, mat: M.brass });
  return d.finish();
}
function glass() {
  const d = new Pen();
  d.cut(rounded(W - 0.08, H - 0.08, R - 0.04, 9), [], 0.15, 0.2, 0xdff1f6, { bevel: 0.025, mat: M.glass, smooth: 0.6 });
  return d.finish();
}
function middle() {
  const d = new Pen();
  d.cut(rounded(W - 0.22, H - 0.22, R - 0.11, 9), [rounded(2.1, 3.7, 0.12, 4, -0.2, -0.85), rounded(1.36, 1.36, 0.3, 6, CX, CY)], -0.02, 0.04, 0x59656f, { bevel: 0.012, mat: M.metal, smooth: 0.6 });
  for (const [x, y] of [[-1.42, 3.1], [1.42, 3.1], [-1.42, 1.1], [1.42, 1.1], [-1.42, -3.1], [1.42, -3.1], [1.2, -0.8]]) d.at(x, y, 0.04, { rx: Math.PI / 2 }, () => d.bolts(0, 0, 1, 0.05, INK.silver));
  // Graphite sheet that spreads the heat
  d.block(0, -2.2, 0.046, 2.3, 1.0, 0.012, 0.004, 0x1b2127, { mat: M.rubber });
  return d.finish();
}
function battery() {
  const d = new Pen();
  d.block(-0.2, -0.85, -0.035, 1.98, 3.56, 0.15, 0.05, 0x20272e, { mat: M.paint });
  d.tile([[0.7, -2.5, -0.112], [-1.1, -2.5, -0.112], [-1.1, 0.8, -0.112], [0.7, 0.8, -0.112]], 2);
  d.tile([[-1.1, -2.5, 0.042], [0.7, -2.5, 0.042], [0.7, 0.8, 0.042], [-1.1, 0.8, 0.042]], 2);
  d.block(-0.2, 0.96, -0.035, 1.5, 0.14, 0.08, 0.02, 0x12392f, { mat: M.paint });
  d.block(-0.9, -2.72, 0.0, 0.3, 0.3, 0.02, 0.008, YELLOW, { mat: M.signal });
  return d.finish();
}
function board() {
  const d = new Pen();
  const shape: Point[] = [[-1.46, 1.12], [1.46, 1.12], [1.46, 1.62], [0.02, 1.62], [0.02, 3.18], [-1.46, 3.18]];
  d.cut(shape, [circle(0.07, 12, -1.32, 3.04), circle(0.07, 12, 1.32, 1.26)], -0.06, -0.02, 0x12392f, { mat: 23, edge: true });
  d.cut(rounded(2.9, 0.44, 0.06, 3, 0, -3.08), [], -0.06, -0.02, 0x12392f, { mat: 23, edge: true });
  for (const z of [1, -1]) {
    const at = (x: number, y: number, w: number, h: number, t: number, c: number, mat: number) => d.block(x, y, z > 0 ? -0.02 + t / 2 : -0.06 - t / 2, w, h, t, 0.012, c, { mat, edge: true });
    at(-0.98, 2.62, 0.78, 0.86, 0.07, 0xc3cbd0, M.metal);
    at(-0.26, 2.72, 0.46, 0.66, 0.06, BLACK, M.paint);
    at(-0.74, 1.72, 1.24, 0.6, 0.07, 0xc3cbd0, M.metal);
    at(0.5, 1.38, 0.7, 0.3, 0.05, BLACK, M.paint);
    at(1.14, 1.4, 0.36, 0.26, 0.05, 0xb5a58a, M.paint);
    at(-0.9, -3.08, 0.5, 0.26, 0.06, 0xc3cbd0, M.metal);
    at(0.8, -3.08, 0.7, 0.28, 0.07, DARK, M.paint);
    for (let i = 0; i < 12; i += 1) at(-0.5 + (i % 6) * 0.16, 2.2 + Math.floor(i / 6) * 0.1, 0.08, 0.05, 0.03, i % 3 ? 0xb5a58a : BLACK, M.paint);
  }
  return d.finish();
}
function cameras() {
  const d = new Pen();
  for (const [x, y, r] of [[CX - 0.32, CY + 0.32, 0.27], [CX - 0.32, CY - 0.34, 0.27], [CX + 0.36, CY, 0.22]]) {
    d.block(x, y, -0.06, r * 2 + 0.08, r * 2 + 0.08, 0.16, 0.04, DARK, { mat: M.paint, edge: true });
    d.at(x, y, -0.14, { rx: -Math.PI / 2 }, () => d.turn([[r, 0], [r, 0.12], [r - 0.04, 0.15], [r - 0.07, 0.15], [r - 0.09, 0.08], [0.06, 0.04], [0, 0.04]], [0x59656f, 0x59656f, YELLOW, BLACK, 0x1a3346, 0x0a1a26], { n: 36, mats: [M.metal, M.metal, M.signal, M.paint, M.glass, M.glass] }));
  }
  d.at(CX + 0.36, CY + 0.46, -0.14, { rx: -Math.PI / 2 }, () => d.turn([[0.09, 0], [0.09, 0.1], [0, 0.1]], 0xfff2cf, { n: 20, mat: M.lamp, edge: false }));
  return d.finish();
}
function coil() {
  const d = new Pen(), z = -0.13;
  for (let i = 0; i < 9; i += 1) { const r = 0.46 + i * 0.058; d.pipe(Array.from({ length: 48 }, (_, k): Vec3 => [-0.1 + Math.cos((k / 48) * TAU) * r, -0.7 + Math.sin((k / 48) * TAU) * r, z]), 0.024, COPPER, { n: 6, mat: M.brass, closed: true }); }
  d.cut(circle(0.4, 36, -0.1, -0.7), [], z - 0.012, z + 0.012, 0x1b2127, { mat: M.rubber });
  for (let i = 0; i < 18; i += 1) { const a = (i / 18) * TAU; d.at(-0.1 + Math.cos(a) * 1.14, -0.7 + Math.sin(a) * 1.14, z, { rz: a }, () => d.block(0, 0, 0, 0.14, 0.33, 0.04, 0.012, 0xc3cbd0, { mat: M.metal })); }
  return d.finish();
}
function back() {
  const d = new Pen();
  d.cut(rounded(W - 0.08, H - 0.08, R - 0.04, 9), [rounded(1.4, 1.4, 0.34, 7, CX, CY)], -0.2, -0.145, PINK, { bevel: 0.03, mat: M.paint, smooth: 0.6, edge: false });
  d.cut(rounded(1.52, 1.52, 0.4, 7, CX, CY), [circle(0.29, 32, CX - 0.32, CY + 0.32), circle(0.29, 32, CX - 0.32, CY - 0.34), circle(0.24, 28, CX + 0.36, CY), circle(0.1, 16, CX + 0.36, CY + 0.46)], -0.27, -0.19, DARK, { bevel: 0.03, mat: M.paint, smooth: 0.6 });
  d.tile([[0.95, -1.34, -0.203], [-0.95, -1.34, -0.203], [-0.95, -0.62, -0.203], [0.95, -0.62, -0.203]], 3);
  return d.finish();
}
function stand() {
  const d = new Pen();
  for (const x of [-0.95, 0.95]) d.at(x, -3.72, 0, { ry: -Math.PI / 2 }, () => d.cut([[-1.3, -0.08], [0.72, -0.08], [0.72, 0.02], [0.34, 0.5], [0.24, 0.5], [0.24, 0.16], [-0.24, 0.16], [-1.0, 2.3], [-1.12, 2.3], [-1.3, 0.04]], [], -0.07, 0.07, WHITE, { bevel: 0.018, mat: M.paint }));
  d.rod([-0.95, -3.7, -1.15], [0.95, -3.7, -1.15], 0.05, INK.silver, { n: 14, mat: M.chrome }).rod([-0.95, -3.7, 0.58], [0.95, -3.7, 0.58], 0.05, INK.silver, { n: 14, mat: M.chrome });
  return d.finish();
}

/** The two faces of the app: open, and locked again. */
function app(g: CanvasRenderingContext2D, w: number, h: number, locked: boolean) {
  const pink = '#ffd9d2', night = '#14212b', rows = [['Lease, 4 pages', 0.8], ['Course list', 0.55], ['Receipts, May', 0.68], ['Co-op letter', 0.6]] as const;
  g.fillStyle = locked ? night : '#f5f1ee';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#05080a';
  g.beginPath();
  g.arc(w / 2, 44, 13, 0, TAU);
  g.fill();
  if (locked) {
    // Ridges of a fingerprint round a snout
    g.strokeStyle = pink;
    g.lineWidth = 7;
    g.lineCap = 'round';
    const x = w / 2, y = h * 0.44;
    for (let i = 0; i < 9; i += 1) { const a = 78 + i * 15, b = 60 + i * 17, gap = 0.5 + 0.35 * Math.sin(i * 2.3); g.beginPath(); g.ellipse(x, y, a, b, 0, gap, gap + 2.3); g.stroke(); g.beginPath(); g.ellipse(x, y, a, b, 0, gap + 2.6, gap + 6.0); g.stroke(); }
    g.fillStyle = '#ffef00';
    g.beginPath();
    g.ellipse(x, y, 58, 40, 0, 0, TAU);
    g.fill();
    g.fillStyle = night;
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * 21, y, 10, 18, 0, 0, TAU); g.fill(); }
    write(g, 'Locked', x, h * 0.76, 62, { color: pink, align: 'center' });
    g.fillStyle = '#ffef00';
    g.fillRect(x - 88, h * 0.82, 176, 8);
    return;
  }
  write(g, 'pigy', 34, 138, 74, { color: '#171819' });
  g.fillStyle = '#ffef00';
  g.fillRect(34, 158, 92, 10);
  rows.forEach(([, long], i) => {
    const y = 206 + i * 142;
    g.fillStyle = '#ffffff';
    g.fillRect(26, y, w - 52, 124);
    g.fillStyle = i === 0 ? '#ffef00' : PINKISH;
    g.fillRect(44, y + 18, 66, 88);
    g.fillStyle = '#171819';
    for (let k = 0; k < 4; k += 1) g.fillRect(54, y + 32 + k * 15, 46 - (k === 3 ? 18 : 0), 5);
    g.fillRect(134, y + 34, (w - 220) * long, 16);
    g.fillStyle = '#9aa6ae';
    g.fillRect(134, y + 70, (w - 220) * long * 0.6, 10);
  });
  // Three tabs
  const y = h - 148;
  g.fillStyle = '#ffffff';
  g.fillRect(0, y, w, 148);
  g.strokeStyle = '#171819';
  g.lineWidth = 6;
  g.lineJoin = 'miter';
  const tab = (i: number) => (w / 3) * (i + 0.5);
  g.fillStyle = '#ffef00';
  g.fillRect(tab(0) - 54, y + 24, 108, 76);
  g.strokeRect(tab(0) - 17, y + 40, 34, 44);
  g.beginPath();
  for (const k of [0, 1, 2]) { g.moveTo(tab(1) - 24, y + 44 + k * 18); g.lineTo(tab(1) + (k === 2 ? 4 : 24), y + 44 + k * 18); }
  g.stroke();
  g.beginPath();
  g.arc(tab(2), y + 62, 23, 0, TAU);
  g.moveTo(tab(2), y + 48);
  g.lineTo(tab(2), y + 62);
  g.lineTo(tab(2) + 11, y + 68);
  g.stroke();
}
const PINKISH = '#f6d3cb';

export const phone: Exhibit = {
  yaw: -0.5, pitch: 0.16, turned: [-0.86, 0.3], spread: 1.36, centre: [0, -0.82, 0], middle: [0, -0.1, 0.3], floor: -3.82, value: 0.2,
  pace: () => 0,
  build: () => ({ frame: frame(), panel: panel(), glass: glass(), middle: middle(), battery: battery(), board: board(), cameras: cameras(), coil: coil(), back: back(), stand: stand() }),
  stand(s: State) {
    // Leaning back on its stand; the layers leave along the phone's own depth.
    const lean = pose(0, 0, 0, 0, -0.1), part = (id: string, z: number, y: number, from: number, to: number, glassy = false) => ({ part: id, at: on(lean, out(s, [0, y, z], from, to)), glass: glassy });
    return [
      part('glass', 4.4, 0, 0, 0.8, true), part('panel', 3.2, 0, 0.04, 0.85), part('middle', 1.5, 0, 0.1, 0.92), part('frame', 0, 0, 0, 1),
      part('battery', -1.1, 0, 0.16, 0.98), part('board', -1.1, 0, 0.16, 0.98), part('cameras', -2.0, 0, 0.12, 0.94), part('coil', -2.0, 0, 0.12, 0.94), part('back', -3.3, 0, 0.02, 0.86), { part: 'stand', at: out(s, [0, 0, 0]) },
    ];
  },
  marks: [['glass', 'glass', [-1.0, 3.46, 0.2]], ['screen', 'panel', [0.4, 3.36, 0.14]], ['frame', 'frame', [0, 3.5, 0]], ['mainboard', 'board', [-0.7, 3.18, -0.06]], ['battery', 'battery', [-0.4, 0.9, -0.1]], ['coil', 'coil', [-0.1, 0.42, -0.13]], ['camera', 'cameras', [0.5, 3.0, -0.2]], ['back', 'back', [-0.6, 3.46, -0.2]]],
  pictures: [
    { w: 480, h: 1024, draw: (g, w, h) => app(g, w, h, false) },
    { w: 480, h: 1024, draw: (g, w, h) => app(g, w, h, true) },
    { w: 260, h: 476, draw(g, w, h) { g.fillStyle = '#20272e'; g.fillRect(0, 0, w, h); g.save(); g.translate(78, h - 24); g.rotate(-Math.PI / 2); write(g, 'QZ—04', 0, 0, 64, { color: '#ffd400', fit: 300 }); g.fillStyle = '#9aa6ae'; for (let i = 0; i < 4; i += 1) g.fillRect(0, 34 + i * 26, 300 - i * 52, 8); g.restore(); g.strokeStyle = '#ffd400'; g.lineWidth = 5; g.strokeRect(14, 14, w - 28, h - 28); } },
    { w: 480, h: 180, draw(g, w, h) { g.fillStyle = '#f0b7ab'; g.fillRect(0, 0, w, h); write(g, 'pigy', w / 2, 128, 130, { color: '#2a3138', align: 'center' }); } },
  ],
  values: (s) => ({ u_a: s.value, u_b: smooth(0.49, 0.53, s.value) }),
};
