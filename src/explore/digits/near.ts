// The examples and the plain arithmetic: how far two pictures are apart, which examples
// are nearest, how they vote. The graphics chip does the same sums in sort.ts; this copy
// answers at once, and it keeps the page working where there is no WebGL.
import { TAU, random } from '../../scene/math';
import { SIDE, fit, ink, write } from './strokes';

/** 64 × 64 examples. */
export const ROW = 64, COUNT = ROW * ROW, PIXELS = SIDE * SIDE;

// ---- the disc --------------------------------------------------------------
/** Place p turns by the golden angle from the one before, so the discs never line up in spokes. */
export const GOLDEN = Math.PI * (3 - Math.sqrt(5));
export const RIM = 16;
const BEND = 0.32, HOLE = 2.2, A = RIM / (COUNT + HOLE) ** BEND;
/** Middle of place p: its angle and its distance from the centre. Places get smaller towards the rim. */
export const place = (p: number): [number, number] => [(p * GOLDEN - Math.PI / 2) % TAU, A * (p + HOLE) ** BEND];
/** Room for one pin at place p: the width of its share of the disc. */
export const room = (p: number) => Math.sqrt(TAU * BEND) * A * (p + HOLE) ** (BEND - 0.5);
/** At the start the disc is cut like a cake: a tenth for every digit, 0 at the top, clockwise. */
export const sector = (p: number) => Math.floor((((p * GOLDEN) / TAU) % 1) * 10);

// ---- the examples ----------------------------------------------------------
export interface Examples {
  /** All pictures one after the other, 256 bytes each. */
  pixels: Uint8Array<ArrayBuffer>;
  /** Which digit each one is. */
  labels: Uint8Array<ArrayBuffer>;
}
export function examples(seed = 2024): Examples {
  const r = random(seed), pixels = new Uint8Array(COUNT * PIXELS), labels = new Uint8Array(COUNT);
  for (let i = 0; i < COUNT; i += 1) {
    labels[i] = sector(i);
    ink(fit(write(labels[i], r)), 1 + r() * 1.1, pixels.subarray(i * PIXELS, (i + 1) * PIXELS));
  }
  return { pixels, labels };
}

/** What the page shows before the reader has drawn anything. */
export const FIRST = { digit: 5, seed: 1, k: 15 };

// ---- compare, sort, vote ---------------------------------------------------
/** Sum of the squared differences of all pixels, in 20 bits, and the number of the example in the 12 below. */
export function measure(pixels: Uint8Array, input: Uint8Array, out = new Uint32Array(COUNT)) {
  for (let i = 0, at = 0; i < COUNT; i += 1) {
    let sum = 0;
    for (let k = 0; k < PIXELS; k += 1, at += 1) {
      const d = pixels[at] - input[k];
      sum += d * d;
    }
    out[i] = ((sum >> 4) * COUNT + i) >>> 0;
  }
  return out;
}
/** Votes of the k nearest, and who wins. In a tie the digit that is nearer wins. */
export function vote(sorted: Uint32Array, labels: Uint8Array, k: number) {
  const votes = new Array<number>(10).fill(0);
  let best = -1;
  for (let i = 0; i < k; i += 1) votes[labels[sorted[i] & (COUNT - 1)]] += 1;
  const most = Math.max(...votes);
  for (let i = 0; i < k && best < 0; i += 1) if (votes[labels[sorted[i] & (COUNT - 1)]] === most) best = labels[sorted[i] & (COUNT - 1)];
  return { votes, best };
}

/** Everything the page wants to know about a drawing. */
export function study(ex: Examples, picture: Uint8Array) {
  const sorted = measure(ex.pixels, picture).sort(), far = (i: number) => sorted[i] >>> 12;
  return { sorted, span: [far(0) * 0.8, far(Math.round(COUNT * 0.93))] as [number, number] };
}
export type Study = ReturnType<typeof study>;
