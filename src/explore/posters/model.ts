// What a sheet hangs from: a tube with two clips, on two wires that leave the picture.
// The origin is the middle of the sheet's upper edge.
import type { Sheet } from '../../scene/draft';
import { INK, M, Pen } from '../kit/pen';
import type { Point } from '../kit/pen';

const BAR = { y: 0.235, r: 0.066, half: 2.74 }, CLIP = 1.62;

function bar(d: Pen) {
  d.pipe([[-BAR.half, BAR.y, 0], [BAR.half, BAR.y, 0]], BAR.r, INK.graphite, { mat: M.paint, n: 18, edge: false });
  for (const s of [-1, 1]) {
    d.pipe([[s * (BAR.half - 0.1), BAR.y, 0], [s * (BAR.half + 0.05), BAR.y, 0]], BAR.r + 0.024, INK.steel, { mat: M.chrome, n: 18, edge: false });
    // Wire, with the sleeve that holds it
    d.turn([[0.03, BAR.y + 0.06], [0.034, BAR.y + 0.07], [0.034, BAR.y + 0.25], [0.02, BAR.y + 0.28], [0, BAR.y + 0.28]], INK.steel, { mat: M.chrome, n: 12, x: s * 2.24, edge: false });
    d.pipe([[s * 2.24, BAR.y + 0.2, 0], [s * 2.24, 17, 0]], 0.0105, INK.graphite, { mat: M.paint, n: 5, caps: false, edge: false });
  }
}

/** Two clips. The one in use is yellow, like everything that is chosen on this site. */
function clips(d: Pen, color: number, mat: number) {
  for (const s of [-1, 1]) {
    const x = s * CLIP, jaw = (w: number, h: number): Point[] => [[x - w, -0.17], [x + w, -0.17], [x + w - 0.012, 0.02], [x + w * 0.72, h], [x - w * 0.72, h], [x - w + 0.012, 0.02]];
    d.cut(jaw(0.25, 0.14), [], 0.012, 0.05, color, { mat, bevel: 0.01, edge: true });
    d.cut(jaw(0.25, 0.14), [], -0.05, -0.012, color, { mat, bevel: 0.01, edge: false });
    // Lips, the spring between the jaws, the strap round the tube
    d.block(x, -0.16, 0.036, 0.52, 0.05, 0.07, 0.02, color, { mat }).block(x, -0.16, -0.036, 0.52, 0.05, 0.07, 0.02, color, { mat });
    d.pipe([[x - 0.2, 0.12, 0], [x + 0.2, 0.12, 0]], 0.05, INK.steel, { mat: M.chrome, n: 12, edge: false });
    d.block(x, BAR.y, 0, 0.16, (BAR.r + 0.026) * 2, (BAR.r + 0.026) * 2, 0.05, INK.graphite, { mat: M.paint });
  }
}

const draft = (fn: (d: Pen) => void): Sheet => {
  const d = new Pen();
  fn(d);
  return d.finish();
};
export const build = () => ({ bar: draft(bar), clips: draft((d) => clips(d, INK.graphite, M.paint)), chosen: draft((d) => clips(d, INK.yellow, M.signal)) });
export type Model = ReturnType<typeof build>;
