// A card index: nine drawers, one of them open. The cards that answer a question stand
// up in it, the best one highest. It stands in for the search tool I am still building.
import { mix, pose, smooth } from '../../scene/math';
import type { Mat4 } from '../../scene/math';
import { M, Pen, circle, rounded } from '../kit/pen';
import { on, out, write } from './rig';
import type { Exhibit, State } from './rig';

const BLACK = 0x15191d, DARK = 0x2a3138, YELLOW = 0xffd400, WHITE = 0xe3e8ea, BRASS = 0xd9b24a, CREAM = 0xf3ead2;
const COLS = 3, ROWS = 3, CW = 1.62, RH = 1.28, DEEP = 3.4, T = 0.13;
const WIDE = COLS * CW + T * (COLS + 1), HIGH = ROWS * RH + T * (ROWS + 1);
const colX = (i: number) => -WIDE / 2 + T + CW / 2 + i * (CW + T), rowY = (i: number) => HIGH / 2 - T - RH / 2 - i * (RH + T);
const FLOOR = -HIGH / 2 - 0.52;
const NAMES = ['A–C', 'D–F', 'G–I', 'J–L', 'M–O', 'P–R', 'S–U', 'V–X', 'Y–Z'];
/** The open drawer, and how far it stands out. */
const OPEN = 4, PULL = 2.5;

function shell() {
  const d = new Pen();
  for (const s of [-1, 1]) d.block(s * (WIDE / 2 - T / 2), 0, 0, T, HIGH, DEEP, 0.03, DARK, { mat: M.paint, edge: true });
  for (let i = 1; i < COLS; i += 1) d.block(-WIDE / 2 + T / 2 + i * (CW + T), 0, -0.02, T, HIGH - 0.02, DEEP - 0.04, 0.02, DARK, { mat: M.paint });
  for (let i = 1; i < ROWS; i += 1) d.block(0, HIGH / 2 - T / 2 - i * (RH + T), -0.02, WIDE - 0.04, T, DEEP - 0.04, 0.02, DARK, { mat: M.paint });
  d.block(0, -HIGH / 2 + T / 2, 0, WIDE - 0.02, T, DEEP, 0.03, DARK, { mat: M.paint });
  d.block(0, 0, -DEEP / 2 + 0.03, WIDE - 0.1, HIGH - 0.1, 0.05, 0.01, 0x1b2127, { mat: M.paint });
  // Plinth and feet
  d.block(0, -HIGH / 2 - 0.14, -0.06, WIDE - 0.3, 0.28, DEEP - 0.4, 0.03, BLACK, { mat: M.rubber });
  for (const x of [-1, 1]) for (const z of [-1, 1]) d.at(x * (WIDE / 2 - 0.42), FLOOR, z * (DEEP / 2 - 0.45), null, () => d.turn([[0, 0], [0.2, 0], [0.22, 0.04], [0.16, 0.24], [0.12, 0.26], [0, 0.26]], [YELLOW], { n: 28, mat: M.signal, edge: false }));
  return d.finish();
}
function lid() {
  const d = new Pen();
  d.block(0, HIGH / 2 - T / 2 + 0.06, 0, WIDE + 0.12, 0.22, DEEP + 0.12, 0.07, WHITE, { mat: M.paint });
  d.tile([[-2.2, HIGH / 2 + 0.108, 1.32], [0.1, HIGH / 2 + 0.108, 1.32], [0.1, HIGH / 2 + 0.108, 0.62], [-2.2, HIGH / 2 + 0.108, 0.62]], 11);
  d.block(1.7, HIGH / 2 + 0.12, 0.96, 1.1, 0.06, 0.5, 0.02, DARK, { mat: M.paint });
  // A bell for "found"
  d.at(1.7, HIGH / 2 + 0.14, 0.96, null, () => { d.turn([[0.34, 0], [0.36, 0.03], [0.34, 0.1], [0.27, 0.24], [0.14, 0.32], [0, 0.34]], BRASS, { n: 40, mat: M.brass, crease: 0.9, edge: false }); d.turn([[0.06, 0.33], [0.06, 0.4], [0, 0.42]], YELLOW, { n: 18, mat: M.signal, edge: false }); });
  return d.finish();
}

/** Front at z = 0, box behind it. */
function drawer(full: boolean) {
  const d = new Pen(), w = CW - 0.05, h = RH - 0.05, l = DEEP - 0.35;
  d.block(0, 0, -0.04, w, h, 0.12, 0.035, WHITE, { mat: M.paint, edge: true });
  // Label holder and pull
  d.at(0, 0.24, 0.02, null, () => d.cut(rounded(1.12, 0.46, 0.05, 3), [rounded(0.98, 0.32, 0.03, 2)], 0, 0.05, BRASS, { bevel: 0.012, mat: M.brass }));
  d.at(0, -0.22, 0.02, null, () => { d.cut(rounded(0.78, 0.36, 0.16, 6), [], 0, 0.03, BRASS, { bevel: 0.01, mat: M.brass }); d.at(0, 0.02, 0.02, { rz: Math.PI / 2 }, () => d.turn([[0.05, -0.3], [0.13, -0.27], [0.15, -0.2], [0.15, 0.2], [0.13, 0.27], [0.05, 0.3]], BRASS, { n: 22, arc: Math.PI, phase: 0, mat: M.brass, crease: 0.9, edge: false })); });
  // Sides, floor and back, lower than the cards
  for (const s of [-1, 1]) d.block(s * (w / 2 - 0.05), -0.2, -l / 2, 0.05, h - 0.42, l, 0.012, 0xb48a5c, { mat: M.clay, edge: true });
  d.block(0, -h / 2 + 0.04, -l / 2, w - 0.1, 0.04, l, 0.01, 0xb48a5c, { mat: M.clay }).block(0, -0.2, -l + 0.02, w - 0.1, h - 0.42, 0.05, 0.012, 0xb48a5c, { mat: M.clay });
  if (full) {
    d.rod([0, -0.46, 0.08], [0, -0.46, -l + 0.1], 0.028, BRASS, { n: 10, mat: M.brass });
    d.at(0, -0.46, 0.03, { rx: Math.PI / 2 }, () => d.turn([[0.1, 0], [0.1, 0.06], [0.07, 0.1], [0, 0.11]], BRASS, { n: 20, mat: M.brass }));
    for (let i = 0; i < 58; i += 1) {
      const z = -0.16 - (i / 57) * (l - 0.34), tab = i % 7 === 3, lean = 0.06 + 0.04 * Math.sin(i * 2.1);
      d.at(0, -0.1, z, { rx: -lean }, () => {
        d.box(0.004 * Math.sin(i * 5.3), 0, 0, 1.3, 0.8 + 0.012 * Math.sin(i * 3.7), 0.016, i % 3 ? CREAM : 0xe6dcc0, { mat: M.clay, edge: i % 2 === 0 });
        if (tab) d.box(-0.45 + ((i * 3) % 5) * 0.22, 0.45, 0, 0.26, 0.12, 0.018, YELLOW, { mat: M.signal });
      });
    }
  }
  return d.finish();
}
function label(n: number) {
  const d = new Pen();
  d.tile([[-0.49, 0.08, 0.03], [0.49, 0.08, 0.03], [0.49, 0.4, 0.03], [-0.49, 0.4, 0.03]], n);
  return d.finish();
}
/** A found card, foot at the origin. */
function sheet(best: boolean) {
  const d = new Pen();
  d.at(0, 0.4, 0, null, () => {
    d.cut(rounded(1.3, 0.82, 0.04, 2), [circle(0.045, 12, 0, -0.34)], -0.009, 0.009, CREAM, { mat: M.clay });
    d.tile([[-0.64, -0.4, 0.011], [0.64, -0.4, 0.011], [0.64, 0.4, 0.011], [-0.64, 0.4, 0.011]], best ? 9 : 10);
    d.box(best ? -0.3 : 0.28, 0.46, 0, 0.36, 0.12, 0.02, best ? YELLOW : 0xc3cbd0, { mat: best ? M.signal : M.clay });
  });
  return d.finish();
}

/** Order in which cards are found, as places from the front of the drawer. */
const FOUND = [0.1, 0.4, 0.62, 0.26, 0.82, 0.51, 0.34, 0.72, 0.92];
export const count = (value: number) => 1 + Math.round(value * (FOUND.length - 1));
const paper = (g: CanvasRenderingContext2D, w: number, h: number) => { g.fillStyle = '#f3ead2'; g.fillRect(0, 0, w, h); };

export const index: Exhibit = {
  yaw: -0.56, pitch: 0.36, turned: [-0.72, 0.36], spread: 1.36, centre: [0, 0.1, 0.4], middle: [0, 0.45, 0.8], floor: FLOOR, value: 0.5,
  pace: () => 0,
  build: () => ({ shell: shell(), lid: lid(), drawer: drawer(false), full: drawer(true), best: sheet(true), other: sheet(false), ...Object.fromEntries(NAMES.map((_, i) => [`label${i}`, label(i)])) }),
  stand(s: State) {
    const face = DEEP / 2 + 0.06, parts = [{ part: 'shell', at: out(s, [0, 0, 0]) }, { part: 'lid', at: out(s, [0, 1.5, 0], 0, 0.8) }] as { part: string; at: Mat4; key?: string }[];
    NAMES.forEach((_, i) => {
      const x = colX(i % COLS), y = rowY(Math.floor(i / COLS)), far = [0.9, 0.35, 1.4, 1.5, 1.3, 0.6, 0.4, 1.0, 2.0][i], pull = i === OPEN ? PULL : 0;
      const at = on(out(s, [0, 0, far], 0.05 + i * 0.03, 0.75 + i * 0.03), pose(x, y, face + pull));
      parts.push({ part: i === OPEN ? 'full' : 'drawer', key: `drawer${i}`, at }, { part: `label${i}`, at });
      if (i !== OPEN) return;
      FOUND.forEach((f, n) => {
        // Cards rise one after another; a small wave keeps them alive.
        const up = smooth(0, 1, Math.min(1, Math.max(0, s.value * (FOUND.length - 1) + 1.5 - n))), l = DEEP - 0.35, wave = 0.012 * Math.sin(s.time * 1.6 + n);
        if (up > 0.01) parts.push({ part: n ? 'other' : 'best', key: `card${n}`, at: on(at, pose(0, -0.5 + up * (mix(0.78, 0.4, n / FOUND.length) + wave) + s.apart * up * (n ? 0.3 : 0.9), -0.16 - f * (l - 0.34), 0, -0.05)) });
      });
    });
    return parts;
  },
  marks: [['answer', 'card0', [-0.3, 0.92, 0]], ['others', 'card1', [0.28, 0.92, 0]], ['drawer', 'drawer8', [0, 0.5, 0.05]], ['label', 'drawer0', [-0.3, 0.46, 0.05]], ['bell', 'lid', [1.7, HIGH / 2 + 0.56, 0.96]], ['cabinet', 'shell', [-WIDE / 2, HIGH / 2 - 0.2, -0.6]]],
  pictures: [
    ...NAMES.map((n) => ({ w: 200, h: 66, draw(g: CanvasRenderingContext2D, w: number, h: number) { paper(g, w, h); write(g, n, w / 2, 51, 50, { color: '#171819', align: 'center' }); } })),
    { w: 480, h: 300, draw(g, w, h) { paper(g, w, h); g.fillStyle = '#ffef00'; g.fillRect(24, 100, w * 0.74, 34); g.fillRect(24, 144, w * 0.5, 34); write(g, 'ANSWER', 24, 72, 54, { color: '#171819' }); g.fillStyle = '#2a3138'; for (let i = 0; i < 4; i += 1) g.fillRect(24, 110 + i * 44, (w - 48) * [0.78, 0.56, 0.9, 0.64][i], 12); } },
    { w: 480, h: 300, draw(g, w, h) { paper(g, w, h); g.fillStyle = '#d2442c'; g.fillRect(24, 74, w - 48, 4); g.fillStyle = '#2a3138'; g.fillRect(24, 34, w * 0.42, 22); g.fillStyle = '#87929a'; for (let i = 0; i < 5; i += 1) g.fillRect(24, 104 + i * 36, (w - 48) * [0.9, 0.72, 0.84, 0.5, 0.66][i], 10); } },
    { w: 720, h: 220, draw(g, w, h) { g.fillStyle = '#e3e8ea'; g.fillRect(0, 0, w, h); write(g, 'QZ—06', 10, 152, 150, { color: '#171819', fit: 500 }); g.fillStyle = '#171819'; for (let i = 0; i < 4; i += 1) { g.beginPath(); g.moveTo(540 + i * 42, 152); g.lineTo(562 + i * 42, 152); g.lineTo(596 + i * 42, 46); g.lineTo(574 + i * 42, 46); g.fill(); } } },
  ],
};
