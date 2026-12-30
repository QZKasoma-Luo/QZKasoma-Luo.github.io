// Lettering and screens of the hall, drawn at run time with the site's own face and kept on
// one sheet. Only names and numbers: text in a picture is the same in every language.
import { random } from '../../../scene/math';
import { SIDE, picture as digit, write as strokes } from '../../digits/strokes';
import type { Picture } from '../../kit/atlas';
import { EXHIBITS } from '../../machines/exhibits';
import { write } from '../../machines/rig';
import { liuxi } from '../../posters/art/liuxi';
import { press } from '../../posters/press';
import type { Cabin } from './plan';

const NAMES = ['UVIC', 'NICHOLSON', 'FLEXTRONICS', 'k-NN · RAG · PIGY · LIUXI', 'SENG 321', 'SOLIDS LAB'];
const YEARS = ['2020—', '2022', '2023', '2024—', '2025', '2025—'];
/** First picture of each kind. One of a kind per cabin, then those of the exhibits. */
export const FIRST = { number: 0, name: 6, year: 12, screen: 18, plate: 24 } as const;

const YELLOW = '#ffd000', INK = '#d4e4ea', LINE = '#5f93a8', DIM = '#1d3540', BACK = '#070d11';
type G = CanvasRenderingContext2D;
const sign = (text: string, w: number): Picture => ({ w, h: 150, draw: (g, _, h) => write(g, text, 4, h - 22, 138, { fit: w - 8, least: 0.6 }) });
const path = (g: G, points: [number, number][], closed = false) => { g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (closed) g.closePath(); };

const W = 640, H = 400;
/** A dark screen with a thin frame and marks in its corners. */
const screen = (draw: (g: G) => void): Picture => ({ w: W, h: H, draw(g) {
  g.fillStyle = BACK;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = DIM;
  g.lineWidth = 2;
  g.strokeRect(14, 14, W - 28, H - 28);
  g.strokeStyle = LINE;
  g.lineWidth = 4;
  for (const [x, y, a, b] of [[14, 14, 1, 1], [W - 14, 14, -1, 1], [14, H - 14, 1, -1], [W - 14, H - 14, -1, -1]]) { path(g, [[x + a * 22, y], [x, y], [x, y + b * 22]]); g.stroke(); }
  draw(g);
} });

/** Months since September 2020 on the first screen. */
export const SPAN = 80;
const month = (m: number) => 40 + (560 * m) / SPAN;
const SCREENS: Record<Cabin, (g: G) => void> = {
  // Two degrees along one line of months
  campus(g) {
    write(g, 'UVIC', 38, 84, 50, { color: INK });
    g.fillStyle = LINE;
    for (let m = 0; m <= SPAN; m += 1) { const jan = (m + 8) % 12 === 0; g.fillRect(month(m) - 1, 318 - (jan ? 22 : 9), 2, jan ? 22 : 9); if (jan) write(g, String(2020 + (m + 8) / 12), month(m), 350, 24, { color: LINE, align: 'center', weight: 700 }); }
    g.fillRect(40, 318, 560, 2);
    for (const [a, b, y, name, open] of [[0, 57, 132, 'BSc', 0], [60, SPAN, 212, 'MASc', 1]] as const) {
      g.fillStyle = YELLOW;
      path(g, open ? [[month(a), y], [month(b) - 24, y], [month(b), y + 27], [month(b) - 24, y + 54], [month(a), y + 54]] : [[month(a), y], [month(b), y], [month(b), y + 54], [month(a), y + 54]], true);
      g.fill();
      write(g, name, month(a) + 14, y + 39, 34, { color: '#10171c', fit: open ? 92 : 200 });
    }
  },
  // Work orders on their way from left to right. The shader moves the cards.
  mill(g) {
    write(g, 'ERP', 38, 84, 50, { color: INK });
    g.strokeStyle = DIM;
    g.lineWidth = 3;
    for (let i = 1; i < 4; i += 1) { path(g, [[40 + i * 140, 108], [40 + i * 140, 372]]); g.setLineDash([8, 8]); g.stroke(); }
    g.setLineDash([]);
    g.strokeStyle = INK;
    g.lineWidth = 4;
    // Order, material, work, delivery
    const at = (i: number) => 110 + i * 140, y = 62;
    g.strokeRect(at(1) - 22, y - 2, 20, 20); g.strokeRect(at(1) + 2, y - 2, 20, 20); g.strokeRect(at(1) - 10, y - 26, 20, 20);
    g.beginPath(); g.arc(at(2), y - 4, 11, 0, 7); g.stroke();
    for (let i = 0; i < 8; i += 1) { const a = (i / 8) * Math.PI * 2; path(g, [[at(2) + Math.cos(a) * 15, y - 4 + Math.sin(a) * 15], [at(2) + Math.cos(a) * 22, y - 4 + Math.sin(a) * 22]]); g.stroke(); }
    path(g, [[at(3) - 20, y - 4], [at(3) - 5, y + 12], [at(3) + 22, y - 22]]); g.stroke();
  },
  // Line status, key figures, changeover. The shader draws what moves.
  line(g) {
    write(g, 'KPI', 38, 84, 50, { color: INK });
    g.strokeStyle = DIM;
    g.lineWidth = 2;
    for (let i = 0; i <= 4; i += 1) { path(g, [[40, 148 + i * 34], [320, 148 + i * 34]]); g.stroke(); }
    g.strokeStyle = LINE;
    path(g, [[40, 120], [40, 284], [322, 284]]); g.stroke();
    path(g, [[40, 372], [600, 372]]); g.stroke();
  },
  // Small pictures of digits, as the classifier sees them
  bench(g) {
    const r = random(96), across = 16, up = 10, c = g.canvas.ownerDocument.createElement('canvas');
    c.width = c.height = SIDE;
    const small = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    for (let j = 0; j < up; j += 1) for (let i = 0; i < across; i += 1) {
      const at = digit(strokes(Math.floor(r() * 10), r)), data = small.createImageData(SIDE, SIDE);
      at.forEach((v, k) => data.data.set([v * 0.72, v * 0.84, v * 0.9, 255], k * 4));
      small.putImageData(data, 0, 0);
      g.drawImage(c, (i * W) / across + 3, (j * H) / up + 3, W / across - 6, H / up - 6);
    }
  },
  // Four steps of a requirement: heard, looked into, written down, checked. The shader moves the notes.
  class(g) {
    g.fillStyle = '#f4f5f3';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#2a3238';
    g.lineWidth = 6;
    g.lineJoin = 'round';
    const at = (i: number) => 80 + i * 160, y = 48;
    path(g, [[at(0) - 26, y - 20], [at(0) + 26, y - 20], [at(0) + 26, y + 10], [at(0) - 2, y + 10], [at(0) - 14, y + 24], [at(0) - 14, y + 10], [at(0) - 26, y + 10]], true); g.stroke();
    g.beginPath(); g.arc(at(1) - 5, y - 5, 16, 0, 7); g.stroke(); path(g, [[at(1) + 7, y + 7], [at(1) + 24, y + 24]]); g.stroke();
    path(g, [[at(2) - 18, y - 24], [at(2) + 18, y - 24], [at(2) + 18, y + 22], [at(2) - 18, y + 22]], true); g.stroke();
    for (let i = 0; i < 3; i += 1) { path(g, [[at(2) - 8, y - 10 + i * 11], [at(2) + 8, y - 10 + i * 11]]); g.stroke(); }
    path(g, [[at(3) - 22, y], [at(3) - 5, y + 18], [at(3) + 26, y - 20]]); g.stroke();
    g.strokeStyle = '#b9c0c4';
    g.lineWidth = 3;
    path(g, [[18, 92], [W - 18, 92]]); g.stroke();
    for (let i = 1; i < 4; i += 1) { path(g, [[i * 160, 20], [i * 160, H - 20]]); g.stroke(); }
  },
  // Packets from the sea pass a gate that sorts out the bad ones
  lab(g) {
    write(g, 'IoUT', 38, 84, 50, { color: INK });
    g.strokeStyle = DIM;
    g.lineWidth = 2;
    for (let i = 0; i < 9; i += 1) { path(g, [[40, 122 + i * 30], [600, 122 + i * 30]]); g.stroke(); }
    g.strokeStyle = YELLOW;
    g.lineWidth = 5;
    path(g, [[378, 104], [366, 104], [366, 380], [378, 380]]); g.stroke();
    path(g, [[402, 104], [414, 104], [414, 380], [402, 380]]); g.stroke();
  },
};

/** The number plate of a show car: it says what the car is. */
const plate: Picture = { w: 512, h: 256, draw(g, w, h) {
  g.fillStyle = '#eef1f2';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#1a2026';
  g.lineWidth = 7;
  g.strokeRect(11, 11, w - 22, h - 22);
  write(g, 'MAZDA3', w / 2, 172, 112, { color: '#1a2026', align: 'center', fit: w - 70 });
  write(g, 'GT · 2024', w / 2, 224, 36, { color: '#1a2026', align: 'center' });
} };
/** Liuxi's poster for the wall of the projects' cabin, printed as the posters page prints it: in the wind, with the bell ringing. */
const poster: Picture = { w: 286, h: 400, draw(g, w) { g.drawImage(press(liuxi, 0.9, 8.7, w), 0, 0); } };
/** The same picture on fewer pixels. */
const small = (p: Picture, k = 0.5): Picture => ({ w: Math.floor(p.w * k), h: Math.floor(p.h * k), draw(g) { g.scale(k, k); p.draw(g, p.w, p.h); } });
const shown = ['debarker', 'card', 'phone', 'index', 'rov', 'node'];
const lists = shown.map((id) => EXHIBITS[id].pictures ?? []);
/** Where an exhibit's own pictures begin. */
export const OWN: Record<string, number> = Object.fromEntries(shown.map((id, i) => [id, 25 + lists.slice(0, i).reduce((s, l) => s + l.length, 0)]));
export const PICTURES: Picture[] = [
  ...[...NAMES.map((_, i) => sign(`0${i + 1}`, 224)), ...NAMES.map((n) => sign(n, n.length > 9 ? 1000 : 800)), ...YEARS.map((y) => sign(y, y.length > 4 ? 420 : 340))].map((p) => small(p, 0.68)),
  ...Object.values(SCREENS).map(screen), small(plate, 0.6), ...lists.flat().map((p) => small(p)), poster,
];
/** Where the poster is on the sheet. */
export const PRINT = PICTURES.length - 1;
/** Places on the sheet that the shader knows. */
export const ROOM = 52;
/** Width of the sheet. */
export const SHEET = 2048;
