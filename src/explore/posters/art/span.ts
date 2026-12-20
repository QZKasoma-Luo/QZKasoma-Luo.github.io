// The bridge, seen from the road: one tower, all its cables, the sun behind it.
import { clamp, mix, smooth } from '../../../scene/math';
import { H, W } from '../plates';
import type { Poster } from '../plates';

const HORIZON = 452, EYE = 11, F = 236, X = W / 2;
type Dot = [number, number];
/** Metres to the right, above the road and ahead → the sheet. */
const at = (x: number, y: number, z: number): Dot => [X + (F * x) / z, HORIZON - (F * (y - EYE)) / z];

interface Mast { z: number; tall: number; near: number; far: number }
/** Legs lean in a little towards the top. */
const leg = (y: number, side: number) => side * (21.5 - 4.5 * clamp(y / 100));
const FRONT: Mast = { z: 62, tall: 100, near: 5, far: 190 };

function mast(m: Mast): Dot[][] {
  const out: Dot[][] = [], w = 2.5;
  for (const s of [-1, 1]) out.push([[leg(-40, s) - w, -40], [leg(-40, s) + w, -40], [leg(m.tall, s) + w * 0.72, m.tall], [leg(m.tall, s) - w * 0.72, m.tall]].map(([x, y]) => at(x, y, m.z)));
  const bar = (y0: number, y1: number) => out.push([[leg(y0, -1), y0], [leg(y0, 1), y0], [leg(y1, 1), y1], [leg(y1, -1), y1]].map(([x, y]) => at(x, y, m.z)));
  bar(-6, -1.2);
  // The knot between the legs: bars that cross over each other
  const y0 = 64, y1 = 92, n = 2.1, l = (y: number, t: number) => mix(leg(y, -1), leg(y, 1), t);
  bar(y0 - n, y0 + n);
  bar(y1 - n, y1 + n);
  const band = (t0: number, q0: number, t1: number, q1: number) => {
    const a = at(l(q0, t0), q0, m.z), b = at(l(q1, t1), q1, m.z), d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = (F * n * 0.92) / m.z / d, nx = (b[1] - a[1]) * k, ny = (a[0] - b[0]) * k;
    out.push([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]]);
  };
  const c = (y0 + y1) / 2;
  band(0.02, c, 0.5, y1 - 1); band(0.5, y1 - 1, 0.98, c); band(0.98, c, 0.5, y0 + 1); band(0.5, y0 + 1, 0.02, c);
  band(0.02, y0 + 3, 0.98, y1 - 3); band(0.02, y1 - 3, 0.98, y0 + 3);
  return out;
}

export const span: Poster = {
  id: 'span',
  paper: '#0c3a45',
  inks: [{ name: 'Coral', color: '#ff6242', cover: 1 }, { name: 'Cream', color: '#f6eedb', cover: 1 }],
  draw(p, v) {
    const { g } = p, low = clamp(v), sy = mix(236, 560, low), r = 118;

    // Sky: dots that grow towards the horizon, more of them the lower the sun
    const glow = mix(0.35, 1, smooth(0, 0.75, low)) * (1 - 0.55 * smooth(0.86, 1, low)), sky: [number, number, number][] = [];
    for (let j = 0; j < 46; j += 1) for (let i = 0; i < 52; i += 1) {
      const x = i * 10 + (j % 2 ? 5 : 0) - 5, y = 176 + j * 6.1;
      if (y > HORIZON - 3) break;
      const k = smooth(170, HORIZON, y) ** 1.5 * glow * (1 - 0.5 * smooth(60, 330, Math.abs(x - X)));
      if (k > 0.04) sky.push([x, y, 3.6 * Math.sqrt(k)]);
    }
    p.on(0);
    p.dots(sky);
    // The sun, cut into slices where the haze lies
    g.save();
    g.beginPath();
    g.rect(0, 0, W, HORIZON);
    g.clip();
    p.off(0);
    p.dots([[X, sy, r + 7]]);
    p.on(0);
    p.dots([[X, sy, r]]);
    p.off(0);
    for (let i = 0; i < 7; i += 1) g.fillRect(X - r - 2, HORIZON - 9 - i * 16, r * 2 + 4, Math.max(0, 8.5 - i * 1.25));
    g.restore();
    // Its track on the water
    p.on(0);
    const track = smooth(1.05, 0.62, low) * 0.75 + 0.25;
    for (let i = 0; i < 21; i += 1) {
      const y = HORIZON + 8 + i * 11.8, w = (r * 1.02 + i * 5.2) * (0.82 + 0.18 * Math.sin(i * 2.4)) * track * Math.sqrt(clamp(1.15 - Math.abs(i / 21 - 0.2)));
      g.fillRect(X - w + Math.sin(i * 1.7) * 9, y, w * 2, 1.4 + i * 0.28);
    }

    p.on(1);
    p.word('SPAN', 34, 146, 432, 108);

    const body = mast(FRONT), far = { ...FRONT, z: 420, near: 250, far: 900 };
    // Cables: from the upper legs to the edges of the road, towards us and away from us
    const ropes = (m: Mast, edge: number, n: number, wide: number) => {
      for (const s of [-1, 1]) for (const dir of [-1, 1]) for (let i = 1; i <= n; i += 1) {
        const k = i / n, top = mix(46, m.tall - 3, k ** 0.62), z = dir < 0 ? mix(m.z - 5, m.near, k ** 0.8) : mix(m.z + 6, m.far, k), a = at(leg(top, s), top, m.z), b = at(s * edge, 0, z);
        const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w0 = wide * 0.42, w1 = dir < 0 ? wide * (0.42 + 1.1 * k * k) : wide * 0.2, nx = (b[1] - a[1]) / d, ny = (a[0] - b[0]) / d;
        g.moveTo(a[0] + nx * w0, a[1] + ny * w0);
        g.lineTo(b[0] + nx * w1, b[1] + ny * w1);
        g.lineTo(b[0] - nx * w1, b[1] - ny * w1);
        g.lineTo(a[0] - nx * w0, a[1] - ny * w0);
        g.closePath();
      }
    };
    g.beginPath();
    ropes(far, 16.5, 9, 0.9);
    g.fill();
    p.shape(mast(far)).fill();

    // The road
    const road: Dot[] = [at(-16.5, 0, 4), at(16.5, 0, 4), at(16.5, 0, 2000), at(-16.5, 0, 2000)];
    p.off(0, 1);
    g.lineWidth = 4;
    p.shape([road]).stroke();
    p.shape([road]).fill();
    p.on(1);
    p.shape([road]).fill();
    p.off(1);
    const strip = (x: number, w: number, z0: number, z1: number) => [at(x - w, 0, z0), at(x + w, 0, z0), at(x + w, 0, z1), at(x - w, 0, z1)];
    const paint: Dot[][] = [strip(0, 1.1, 4, 2000), strip(-14.6, 0.22, 4, 2000), strip(14.6, 0.22, 4, 2000)];
    for (const x of [-10, -5.6, 5.6, 10]) for (let z = 5; z < 200; z += 15) paint.push(strip(x, 0.2, z, z + 6));
    p.shape(paint).fill();

    p.off(0, 1);
    g.lineJoin = 'round';
    g.beginPath();
    ropes(FRONT, 16.4, 13, 2.2);
    g.lineWidth = 2.6;
    g.stroke();
    g.lineWidth = 9;
    p.shape(body).stroke();
    p.on(1);
    g.beginPath();
    ropes(FRONT, 16.4, 13, 2.2);
    g.fill();
    p.off(1);
    p.shape(body).fill();
    p.on(1);
    for (const part of body) p.shape([part]).fill();
    // One side of every leg lies in the shade.
    p.off(1);
    g.lineWidth = 1.1;
    for (const s of [-1, 1]) {
      g.beginPath();
      for (let y = -38; y < FRONT.tall; y += 1.7) { const a = at(leg(y, s) + 0.3, y, FRONT.z), b = at(leg(y + 1.2, s) + 2.2, y + 1.2, FRONT.z); g.moveTo(...a); g.lineTo(...b); }
      g.stroke();
    }
    p.on(1);
    p.line('55 km', 34, 664, 24);
    p.note('Hong Kong', 466, 643, 'right');
    p.note('Zhuhai, Macao', 466, 660, 'right');
    p.trim(1, 2);
    void H;
  },
};
