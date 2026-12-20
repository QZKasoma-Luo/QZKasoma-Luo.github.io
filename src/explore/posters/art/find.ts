// The search demo: many lines of text, and what you are looking for is in there. The
// lines get heavier where they help, until the word can be read from far away.
import { clamp, mix, random, smooth } from '../../../scene/math';
import { W } from '../plates';
import type { Poster } from '../plates';

const X0 = 34, X1 = 466, Y0 = 38, ROWS = 84, STEP = 6.2, CELL = 3, COLS = (X1 - X0) / CELL;
interface Run { x: number; n: number }
let book: { rows: Run[][]; mask: Uint8Array; hits: { x: number; y: number; w: number; at: number }[] } | null = null;
function read() {
  if (book) return book;
  const r = random(404), rows: Run[][] = [];
  for (let j = 0; j < ROWS; j += 1) {
    const row: Run[] = [];
    // Words, with a paragraph that ends now and then
    const last = COLS - (j % 12 === 11 ? 20 + Math.floor(r() * 60) : 0);
    for (let x = 0; x < last - 1;) {
      const n = Math.min(last - x, 3 + Math.floor(r() * r() * 14));
      row.push({ x, n });
      x += n + 1;
    }
    rows.push(row);
  }
  // The word, as a mask with one sample for every cell
  const c = Object.assign(document.createElement('canvas'), { width: COLS, height: ROWS }), g = c.getContext('2d', { willReadFrequently: true })!;
  g.font = '900 100px "Anybody", "Arial Black", Arial, sans-serif';
  g.fillStyle = '#fff';
  (['FI', 'ND'] as const).forEach((w, k) => {
    const m = g.measureText(w), wide = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, half = ROWS / 2;
    g.save();
    g.translate(0, k * half + half - (k ? 0 : 2));
    g.scale(COLS / wide, (half - 2) / m.actualBoundingBoxAscent);
    g.fillText(w, m.actualBoundingBoxLeft, 0);
    g.restore();
  });
  const data = g.getImageData(0, 0, COLS, ROWS).data, mask = new Uint8Array(COLS * ROWS);
  for (let i = 0; i < mask.length; i += 1) mask[i] = data[i * 4 + 3];
  const hits = [[2, 7, 11], [1, 24, 15], [0, 35, 12], [2, 47, 14], [0, 62, 16], [1, 75, 13]].map(([col, y, n], i) => ({ x: col * 49 + 3 + ((i * 7) % 20), y, w: n * 2, at: i / 6 }));
  return (book = { rows, mask, hits });
}

export const find: Poster = {
  id: 'find',
  paper: '#1c4be0',
  inks: [{ name: 'Yellow', color: '#ffe900', cover: 1 }, { name: 'White', color: '#f4f7ff', cover: 1 }],
  alive: true,
  draw(p, v, t) {
    const { g } = p, { rows, mask, hits } = read(), s = clamp(v), found = hits.filter((h) => s > 0.12 + h.at * 0.8);
    p.on(1);
    g.beginPath();
    rows.forEach((row, j) => {
      const y = Y0 + j * STEP;
      for (const { x, n } of row) {
        let from = x, thick = -1;
        for (let i = x; i <= x + n; i += 1) {
          const m = i < x + n && i < COLS ? mask[j * COLS + i] / 255 : 0, beat = 1 + 0.16 * Math.sin(i * 0.06 + j * 0.1 - t * 1.6), w = i < x + n ? Math.round(mix(1.7, mix(0.9, 5.4 * beat, m), smooth(0, 0.85, s)) * 5) / 5 : -2;
          if (w === thick) continue;
          if (thick > 0) g.rect(X0 + from * CELL, y - thick / 2, (i - from) * CELL, thick);
          from = i;
          thick = w;
        }
      }
    });
    g.fill();
    // Marked passages
    found.forEach((h) => {
      const grow = smooth(0.12 + h.at * 0.8, 0.2 + h.at * 0.8, s), x = X0 + h.x * CELL - 4, y = Y0 + h.y * STEP - 5, w = (h.w * CELL + 8) * grow;
      p.off(1);
      g.fillRect(x, y, w, STEP * 2 + 10 - 4);
      p.on(0);
      g.fillRect(x, y, w, STEP * 2 + 10 - 4);
      p.off(0);
      g.fillRect(x + 5, y + 3.4, Math.max(0, w - 10), 2.8);
      g.fillRect(x + 5, y + 3.4 + STEP, Math.max(0, w - 24), 2.8);
    });
    p.on(0);
    g.fillRect(X0, 572, 432, 92);
    p.off(0);
    p.word('In progress', X0 + 18, 636, 396, 37);
    p.on(1);
    void W;
  },
};
