// Two coasts in two see-through inks. Where the land of one lies on the land of the
// other, the overprint makes a third colour nobody ordered.
import { clamp, mix } from '../../../scene/math';
import type { Coast } from '../../coasts/places';
import { H, W } from '../plates';
import type { Plates, Poster } from '../plates';

/** A map is 64 × 43.2 km and fills the sheet from top to bottom. */
const TALL = H, WIDE = (H * 64) / 43.2, NX = 300, NY = 203;
const LAND = [0, 25, 60, 110, 175, 260, 370, 510, 700], SEA = [-4, -12, -30, -70, -140, -240];

async function heights(coast: Coast): Promise<Float32Array> {
  const r = await fetch(`/explore/coast-${coast}.webp`);
  if (!r.ok) throw new Error(`coast-${coast}: ${r.status}`);
  const image = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = Object.assign(document.createElement('canvas'), { width: NX, height: NY }), g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(image, 0, 0, NX, NY);
  const { data } = g.getImageData(0, 0, NX, NY), out = new Float32Array(NX * NY);
  for (let i = 0; i < out.length; i += 1) { const v = data[i * 4]; out[i] = v < 64 ? -400 * ((64 - v) / 64) ** 2 : 1000 * ((v - 64) / 191) ** 2; }
  // A soft brush, twice: the picture holds whole steps, contours want slopes.
  for (let pass = 0; pass < 2; pass += 1) for (const step of [1, NX]) {
    const from = out.slice();
    for (let i = step; i < out.length - step; i += 1) out[i] = (from[i - step] + 2 * from[i] + from[i + step]) / 4;
  }
  return out;
}
/**
 * Outlines of everything higher than `level`, cell by cell, and the lines alone. No closePath():
 * a filled outline closes by itself, and a browser measures the whole path again for each one.
 */
function contour(h: Float32Array, level: number, area: Path2D | null, edge: Path2D | null) {
  const sx = WIDE / (NX - 1), sy = TALL / (NY - 1);
  for (let j = 0; j < NY - 1; j += 1) {
    // Cells that are all land make one long box.
    let from = -1;
    const box = (to: number) => {
      if (from >= 0) area?.rect(from * sx, j * sy, (to - from) * sx, sy);
      from = -1;
    };
    for (let i = 0; i < NX - 1; i += 1) {
      const k = j * NX + i, n = Number(h[k] > level) + Number(h[k + 1] > level) + Number(h[k + NX + 1] > level) + Number(h[k + NX] > level);
      if (n === 4) {
        if (from < 0) from = i;
        continue;
      }
      box(i);
      if (!n) continue;
      const v = [h[k], h[k + 1], h[k + NX + 1], h[k + NX]], at = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], ring: [number, number][] = [], cuts: [number, number][] = [];
      for (let a = 0; a < 4; a += 1) {
        const b = (a + 1) % 4;
        if (v[a] > level) ring.push([at[a][0] * sx, at[a][1] * sy]);
        if (v[a] > level !== v[b] > level) {
          const t = (level - v[a]) / (v[b] - v[a]), q: [number, number] = [mix(at[a][0], at[b][0], t) * sx, mix(at[a][1], at[b][1], t) * sy];
          ring.push(q);
          cuts.push(q);
        }
      }
      ring.forEach(([x, y], m) => (m ? area?.lineTo(x, y) : area?.moveTo(x, y)));
      for (let m = 0; m + 1 < cuts.length; m += 2) { edge?.moveTo(...cuts[m]); edge?.lineTo(...cuts[m + 1]); }
    }
    box(NX - 1);
  }
}

interface Map { land: Path2D; lines: Path2D[]; depths: Path2D[] }
let maps: Map[] | null = null;
/** Each map is drawn once for a size and then only moved. */
const films = new WeakMap<HTMLCanvasElement, { size: number; film: HTMLCanvasElement[] }>();
function film(p: Plates) {
  const to = p.g.canvas, size = to.width;
  let set = films.get(to);
  if (set?.size === size) return set.film;
  const k = size / W;
  set = {
    size,
    film: maps!.map((m, i) => {
      const c = Object.assign(document.createElement('canvas'), { width: Math.ceil(WIDE * k), height: to.height }), g = c.getContext('2d')!;
      g.fillStyle = '#000';
      g.fillRect(0, 0, c.width, c.height);
      g.scale(k, k);
      g.strokeStyle = g.fillStyle = i ? '#f00' : '#0f0';
      g.lineWidth = 0.8;
      m.depths.forEach((d) => g.stroke(d));
      g.fill(m.land);
      g.strokeStyle = '#000';
      g.lineWidth = 1.25;
      m.lines.forEach((d) => g.stroke(d));
      return c;
    }),
  };
  films.set(to, set);
  return set.film;
}

export const coast: Poster = {
  id: 'coast',
  paper: '#eef1ea',
  inks: [{ name: 'Coral', color: '#ff4a30', cover: 0 }, { name: 'Blue', color: '#1e62ff', cover: 0 }],
  async load() {
    if (maps) return;
    const all = await Promise.all((['estuary', 'salish'] as const).map(heights));
    maps = all.map((h) => {
      const land = new Path2D();
      contour(h, 0, land, null);
      const set = (levels: number[]) => levels.map((l) => { const d = new Path2D(); contour(h, l, null, d); return d; });
      return { land, lines: set(LAND.slice(1)), depths: set(SEA) };
    });
  },
  draw(p, v) {
    const { g } = p, [estuary, salish] = film(p), s = clamp(v), foot = 528;
    g.save();
    g.beginPath();
    g.rect(0, 0, W, foot);
    g.clip();
    g.globalCompositeOperation = 'lighter';
    g.drawImage(estuary, -330 - 130 * (s - 0.5), -40, WIDE, TALL);
    g.drawImage(salish, -300 + 420 * (s - 0.5), -58, WIDE, TALL);
    g.restore();

    const off = (s - 0.5) * 44;
    p.on(1);
    p.word('10,336', 34 - off * 0.4, 652, 432, 92);
    p.on(0);
    p.word('10,336', 34 + off * 0.6, 652, 432, 92);
    p.on(1);
    g.fillRect(0, foot, W, 2.4);
    p.line('Zhuhai', 34, 551, 15);
    p.on(0);
    g.fillRect(0, foot, W, 2.4);
    p.line('Victoria', 466, 551, 15, 'right');
    for (const i of [0, 1]) {
      p.on(i);
      p.note('kilometres apart', 34, 671);
      p.note('one scale', 466, 671, 'right');
    }
  },
};
