// How a picture made of dots travels: every dot is written down as a step from the
// one before, so most of it is small numbers, and the whole is then deflated.

/** Positions run from −BOX to BOX. One unit is the radius of the globe. */
export const BOX = 1.6;
const STEPS = 2048, DEEP = 256;
/** Radius of the largest dot. */
export const BIG = 0.0095;

export interface Dots {
  n: number;
  x: Float32Array;
  y: Float32Array;
  /** Towards the reader. */
  z: Float32Array;
  r: Float32Array;
  /** 0 ink, 1 yellow, 2 coral, 3 blue, 4 green */
  hue: Uint8Array;
}

const step = (v: number, steps: number) => Math.min(steps - 1, Math.max(0, Math.floor(((v + BOX) / (2 * BOX)) * steps)));
const from = (k: number, steps: number) => ((k + 0.5) / steps) * 2 * BOX - BOX;

/** How far along a Hilbert curve a point lies. Neighbours on the curve are neighbours on the sheet. */
export function along(px: number, py: number) {
  let x = step(px, STEPS), y = step(py, STEPS), d = 0;
  for (let s = STEPS >> 1; s; s >>= 1) {
    const right = x & s ? 1 : 0, up = y & s ? 1 : 0;
    d += s * s * ((3 * right) ^ up);
    if (up) continue;
    if (right) {
      x = STEPS - 1 - x;
      y = STEPS - 1 - y;
    }
    const t = x;
    x = y;
    y = t;
  }
  return d;
}

const squeeze = async (bytes: Uint8Array<ArrayBuffer>, through: CompressionStream | DecompressionStream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(through)).arrayBuffer());

export async function pack(d: Dots): Promise<Uint8Array> {
  const order = Array.from({ length: d.n }, (_, i) => i).sort((a, b) => along(d.x[a], d.y[a]) - along(d.x[b], d.y[b]));
  const out: number[] = [d.n & 255, d.n >> 8];
  for (const [list, steps] of [[d.x, STEPS], [d.y, STEPS], [d.z, DEEP]] as const) {
    let last = steps >> 1;
    for (const i of order) {
      const k = step(list[i], steps), gap = k - last;
      let v = gap < 0 ? -gap * 2 - 1 : gap * 2;
      for (; v > 127; v >>= 7) out.push((v & 127) | 128);
      out.push(v);
      last = k;
    }
  }
  for (const i of order) out.push(Math.min(15, Math.max(1, Math.round((d.r[i] / BIG) * 15))) | (d.hue[i] << 4));
  return squeeze(new Uint8Array(out), new CompressionStream('deflate-raw'));
}

export async function unpack(data: ArrayBuffer): Promise<Dots> {
  const b = await squeeze(new Uint8Array(data), new DecompressionStream('deflate-raw')), n = b[0] | (b[1] << 8);
  const d: Dots = { n, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), r: new Float32Array(n), hue: new Uint8Array(n) };
  let at = 2;
  for (const [list, steps] of [[d.x, STEPS], [d.y, STEPS], [d.z, DEEP]] as const) {
    let k = steps >> 1;
    for (let i = 0; i < n; i += 1) {
      let v = 0, shift = 0, byte: number;
      do {
        byte = b[at++];
        v |= (byte & 127) << shift;
        shift += 7;
      } while (byte & 128);
      k += v & 1 ? -((v + 1) >> 1) : v >> 1;
      list[i] = from(k, steps);
    }
  }
  for (let i = 0; i < n; i += 1) {
    const v = b[at++];
    d.r[i] = ((v & 15) / 15) * BIG;
    d.hue[i] = v >> 4;
  }
  return d;
}
