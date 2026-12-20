// Nearest digits: every known digit stands the further out the less it looks like the
// one in the middle. The k nearest vote.
import { TAU, random } from '../../../scene/math';
import { GOLDEN } from '../../digits/near';
import { write } from '../../digits/strokes';
import type { Dot } from '../../digits/strokes';
import { inWorker } from '../../kit/inworker';
import { DIGIT, MANY, crowd, drawing } from '../crowd';
import { W } from '../plates';
import type { Poster } from '../plates';

const CX = W / 2, CY = 406, BEND = 0.35, A = 345 / MANY ** BEND, HOLE = 3.4;
/** Place i from the middle: x, y, and the room it has. Places get smaller towards the edge. */
const seat = (i: number): [number, number, number] => {
  const r = A * (i + HOLE) ** BEND, a = i * GOLDEN - TAU / 4;
  return [CX + Math.cos(a) * r, CY + Math.sin(a) * r, Math.sqrt(TAU * BEND) * A * (i + HOLE) ** (BEND - 0.5)];
};
interface Seat { x: number; y: number; room: number; label: number; path: Path2D }
let seats: Seat[] = [];

const pen = (strokes: Dot[][], x: number, y: number, k: number) => {
  const p = new Path2D();
  for (const s of strokes) s.forEach(([u, w], i) => (i ? p.lineTo(x + (u - 5) * k, y + (w - 7) * k) : p.moveTo(x + (u - 5) * k, y + (w - 7) * k)));
  return p;
};

export const voters = (v: number) => 1 + 2 * Math.round(v * 20);

export const near: Poster = {
  id: 'near',
  paper: '#ffe600',
  inks: [{ name: 'Coral', color: '#ff5233', cover: 0.95 }, { name: 'Black', color: '#15181b', cover: 1 }],
  /** Who is near and who is not comes from the pictures themselves. */
  async load() {
    if (seats.length) return;
    const labels = await inWorker(() => new Worker(new URL('../worker.ts', import.meta.url), { type: 'module' }), crowd), r = random(41), ink = random(9);
    seats = Array.from(labels, (label, i) => {
      const [x, y, room] = seat(i);
      return { x, y, room, label, path: pen(write(label, ink, 0.7), x + (r() - 0.5) * 1.5, y, room / 21) };
    });
  },
  draw(p, v) {
    const k = voters(v), { g } = p, clear = 186;
    const word = `K=${k}`;
    p.on(1);
    p.word(word, 34, 150, k < 10 ? 322 : 432, 112);
    g.save();
    g.beginPath();
    g.rect(0, clear, W, 640 - clear);
    g.clip();
    g.lineCap = g.lineJoin = 'round';
    // Those outside the vote, in six weights: the closer, the heavier
    const far = Array.from({ length: 6 }, () => new Path2D()), close = new Path2D(), odd = new Path2D(), same: [number, number, number][] = [], other: [number, number, number][] = [];
    seats.forEach((s, i) => {
      if (i >= k) return far[Math.min(5, Math.floor(6 * (i / MANY) ** 0.5))].addPath(s.path);
      (s.label === DIGIT ? close : odd).addPath(s.path);
      (s.label === DIGIT ? same : other).push([s.x, s.y, s.room * 0.47]);
    });
    far.forEach((f, i) => { g.lineWidth = 2.7 - i * 0.33; g.stroke(f); });
    p.dots(same);
    p.off(1);
    g.lineWidth = 2.6;
    g.stroke(close);
    p.on(0);
    p.dots(other);
    p.off(0);
    g.stroke(odd);
    // How far the vote reaches
    const reach = (seat(k - 1)[0] - CX) ** 2 + (seat(k - 1)[1] - CY) ** 2, R = Math.sqrt(reach) + seat(k - 1)[2] * 0.5 + 3;
    p.on(1);
    g.lineWidth = 2.4;
    g.beginPath();
    g.arc(CX, CY, R, 0, TAU);
    g.stroke();
    // The drawing itself
    p.off(0, 1);
    g.fillRect(CX - 33, CY - 33, 66, 66);
    p.on(1);
    g.lineWidth = 3.4;
    g.strokeRect(CX - 29, CY - 29, 58, 58);
    g.lineWidth = 4.8;
    g.stroke(pen(drawing(), CX, CY, 3.2));
    g.restore();
    g.lineCap = 'butt';

    p.on(1);
    g.fillRect(34, 172, 432, 2);
    g.fillRect(34, 640, 432, 2);
    const agree = seats.slice(0, k).filter((s) => s.label === DIGIT).length;
    p.line(`${agree} of ${k} say ${DIGIT}`, 34, 664, 15);
    p.note('k-nearest neighbours', 466, 663, 'right');
    p.trim(1, 2);
  },
};
