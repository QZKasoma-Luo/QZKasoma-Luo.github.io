// The disc the pins stand on, with a tenth of its rim for every digit, and the digits
// themselves, written in the same strokes as the examples.
import type { Sheet } from '../../scene/draft';
import { TAU } from '../../scene/math';
import { INK, M, Pen } from '../kit/pen';
import type { Point } from '../kit/pen';
import { examples } from './near';
import { write } from './strokes';

/** Radii of the plate: the field of the pins, the ring for the digits, the edge. */
export const PLATE = { field: 16.5, ring: 18.1, edge: 19.2 };

function plate(d: Pen) {
  const { field, edge } = PLATE;
  d.turn([[0, 0], [field, 0], [field + 0.12, 0.1], [field + 0.3, 0.1], [field + 0.42, 0], [edge - 0.2, 0], [edge, -0.18], [edge, -0.86], [edge - 0.24, -1.06]], INK.white, { n: 160 });
  d.turn([[edge - 1.1, -1.06], [edge - 1.1, -1.34]], INK.graphite, { n: 120, mat: M.rubber, edge: false });
  // A notch between two digits, and short marks for the halves
  for (let i = 0; i < 20; i += 1) {
    const a = (i / 20) * TAU - Math.PI / 2, long = i % 2 === 0, r0 = long ? field + 0.5 : edge - 0.62;
    d.ribbon([[Math.cos(a) * r0, Math.sin(a) * r0], [Math.cos(a) * (edge - 0.24), Math.sin(a) * (edge - 0.24)]], long ? 0.09 : 0.05, 0.006, long ? INK.graphite : 0x9aa5ab);
  }
}
/** A digit lying on the ring, its foot towards +z. */
const digit = (v: number) => (d: Pen) => {
  for (const line of write(v, () => 0.5, 0, 0)) d.ribbon(line.map(([x, y]): Point => [(x - 5) * 0.098, (y - 7) * 0.098]), 0.2, 0.012, 0xffffff, { mat: M.paint });
};

const draft = (fn: (d: Pen) => void): Sheet => {
  const d = new Pen();
  fn(d);
  return d.finish();
};
export const build = () => ({ plate: draft(plate), digits: Array.from({ length: 10 }, (_, v) => draft(digit(v))), examples: examples() });
export type Model = ReturnType<typeof build>;
