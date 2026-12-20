// Heights of one coast, made ready for the graphics card: read from the two grey
// pictures, smoothed, lit. All of it runs in a worker where workers are allowed.
import { clamp, smooth } from '../../scene/math';
import { TALL, KM } from './places';
import type { Coast } from './places';

export const NX = 960;
export const NY = 648;
/** Metres from one height to the next. */
export const CELL = 64000 / NX;
/** Light from the upper left, the way maps are shaded. */
export const SUN = [-0.66, 0.56, -0.3] as const;

export interface Relief {
  /** Metres above the sea, row by row from the north-west corner. */
  height: Float32Array<ArrayBuffer>;
  /** Height in km, slope to the east, slope to the south, distance to the coast in km: half floats. */
  ground: Uint16Array<ArrayBuffer>;
  /** Direct light, open sky, 0–255. */
  light: Uint8Array<ArrayBuffer>;
}

const bits = new Uint32Array(1), real = new Float32Array(bits.buffer);
function half(v: number) {
  real[0] = v;
  const x = bits[0], sign = (x >>> 16) & 0x8000, e = ((x >>> 23) & 0xff) - 112, m = x & 0x7fffff;
  if (e <= 0) return e < -10 ? sign : sign | (((m | 0x800000) >> (1 - e)) + 0x1000) >> 13;
  return e >= 31 ? sign | 0x7bff : (sign | (e << 10) | (m >> 13)) + ((m >> 12) & 1);
}

async function grey(url: string): Promise<{ w: number; h: number; v: (i: number) => number }> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const image = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), w = image.width, h = image.height;
  const canvas = typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : new OffscreenCanvas(w, h);
  const g = canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  g.drawImage(image, 0, 0);
  const { data } = g.getImageData(0, 0, w, h);
  return { w, h, v: (i) => data[i * 4] };
}

/** One pass of a small soft brush, along rows or columns. */
function brush(from: Float32Array, step: number) {
  const to = new Float32Array(from.length), last = from.length - step;
  for (let k = 0; k < from.length; k += 1) to[k] = 0.25 * (from[k < step ? k : k - step] + 2 * from[k] + from[k >= last ? k : k + step]);
  return to;
}
/** Mean over a square, by running sums. */
function mean(from: Float32Array, r: number) {
  const rows = new Float32Array(from.length), out = new Float32Array(from.length), n = 2 * r + 1;
  for (let j = 0; j < NY; j += 1) {
    const o = j * NX, at = (i: number) => from[o + (i < 0 ? 0 : i >= NX ? NX - 1 : i)];
    let s = 0;
    for (let i = -r; i <= r; i += 1) s += at(i);
    for (let i = 0; i < NX; i += 1) { rows[o + i] = s / n; s += at(i + r + 1) - at(i - r); }
  }
  const sum = new Float32Array(NX), row = (j: number) => (j < 0 ? 0 : j >= NY ? NY - 1 : j) * NX;
  for (let j = -r; j <= r; j += 1) for (let i = 0, o = row(j); i < NX; i += 1) sum[i] += rows[o + i];
  for (let j = 0; j < NY; j += 1) {
    const o = j * NX, a = row(j + r + 1), b = row(j - r);
    for (let i = 0; i < NX; i += 1) { out[o + i] = sum[i] / n; sum[i] += rows[a + i] - rows[b + i]; }
  }
  return out;
}

export async function read(coast: Coast): Promise<Relief> {
  const [a, b] = await Promise.all([grey(`/explore/coast-${coast}.webp`), grey(`/explore/coast-${coast}-edge.webp`)]);
  let h: Float32Array = new Float32Array(NX * NY);
  for (let k = 0; k < h.length; k += 1) {
    const v = a.v(k);
    h[k] = v < 64 ? -400 * ((64 - v) / 64) ** 2 : 1000 * ((v - 64) / 191) ** 2;
  }
  // The pictures hold 256 steps. Two light strokes turn the steps back into slopes.
  h = brush(brush(brush(brush(h, 1), NX), 1), NX);

  const ground = new Uint16Array(NX * NY * 4), light = new Uint8Array(NX * NY * 2);
  const near = mean(h, 4), wide = mean(h, 22), exaggerated = TALL * KM;
  // Shade runs along the light: every column remembers how high the shadow of the one before it reaches.
  const lean = SUN[2] / SUN[0], drop = (CELL * Math.hypot(1, lean) * (SUN[1] / Math.hypot(SUN[0], SUN[2]))) / exaggerated;
  let reach = new Float32Array(NY).fill(-1e4);
  for (let i = 0; i < NX; i += 1) {
    const next = new Float32Array(NY);
    for (let j = 0; j < NY; j += 1) {
      const k = j * NX + i, from = clamp(j - lean, 0, NY - 1), q = Math.min(NY - 2, Math.floor(from)), shade = reach[q] + (reach[q + 1] - reach[q]) * (from - q) - drop;
      next[j] = Math.max(h[k], shade);
      light[k * 2] = 255 * (1 - smooth(0, 30, shade - h[k]));
      light[k * 2 + 1] = 255 * clamp(0.82 - (near[k] - h[k]) / 130 - (wide[k] - h[k]) / 620, 0.12, 1);
    }
    reach = next;
  }
  for (let j = 0; j < NY; j += 1) for (let i = 0; i < NX; i += 1) {
    const k = j * NX + i, o = k * 4;
    // The distance picture is half the size.
    const x = clamp((i - 0.5) / 2, 0, b.w - 1.001), y = clamp((j - 0.5) / 2, 0, b.h - 1.001), p = Math.floor(x), q = Math.floor(y), u = x - p, v = y - q, c = q * b.w + p;
    const d = (b.v(c) * (1 - u) + b.v(c + 1) * u) * (1 - v) + (b.v(c + b.w) * (1 - u) + b.v(c + b.w + 1) * u) * v;
    ground[o] = half(h[k] / 1000);
    ground[o + 1] = half((h[i < NX - 1 ? k + 1 : k] - h[i ? k - 1 : k]) / (2 * CELL));
    ground[o + 2] = half((h[j < NY - 1 ? k + NX : k] - h[j ? k - NX : k]) / (2 * CELL));
    ground[o + 3] = half(((d - 128) / 8) * (CELL / 1000));
  }
  return { height: h as Float32Array<ArrayBuffer>, ground, light };
}
export const buffers = (r: Relief) => [r.height.buffer, r.ground.buffer, r.light.buffer];

/** Height in metres at a point of the table. */
export function probe(r: Relief, x: number, z: number) {
  const i = clamp((x / 20 + 0.5) * NX - 0.5, 0, NX - 1.001), j = clamp((z / 13.5 + 0.5) * NY - 0.5, 0, NY - 1.001), a = Math.floor(i), b = Math.floor(j), u = i - a, v = j - b, k = b * NX + a, h = r.height;
  return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + NX] * (1 - u) + h[k + NX + 1] * u) * v;
}
