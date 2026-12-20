// A small camera, the one thing on the hub that has no page of its own to borrow from.
// Only explore-dots.mjs looks at it; visitors get the dots.
import { TAU } from '../../src/scene/math';
import type { Looks } from '../../src/explore/kit/player';
import { INK, M, Pen, circle, rounded } from '../../src/explore/kit/pen';
import type { Point } from '../../src/explore/kit/pen';

export const LOOKS: Looks = {
  wide: { w: 8.4, h: 5.6, x: 0.5, y: 0.5, yaw: -0.5, pitch: 0.2, dist: 17, near: 6, far: 40, target: [0, 0.25, 0.3] },
  tall: { w: 8.4, h: 5.6, x: 0.5, y: 0.5, yaw: -0.5, pitch: 0.2, dist: 17, near: 6, far: 40, target: [0, 0.25, 0.3] },
};

export function build() {
  const pen = new Pen(), dark = INK.graphite, lens = INK.ink;
  pen.cut(rounded(5.6, 2.35, 0.52, 8), [], -0.62, 0.62, dark, { bevel: 0.06 });
  pen.at(0, 1.36, 0, null, () => pen.cut(rounded(5.5, 0.56, 0.24, 6), [], -0.58, 0.58, INK.white, { bevel: 0.06 }));
  pen.at(0, -1.26, 0, null, () => pen.cut(rounded(5.5, 0.22, 0.1, 4), [], -0.58, 0.58, INK.white, { bevel: 0.04 }));
  // The hump with its window, the shoe, two dials and the yellow key
  pen.at(0, 1.5, 0, null, () => pen.cut([[-1.02, 0], [-0.62, 0.72], [0.62, 0.72], [1.02, 0]], [], -0.6, 0.66, INK.white, { bevel: 0.08 }));
  pen.block(0, 2.27, -0.1, 0.7, 0.1, 0.62, 0.03, INK.steel, { edge: true });
  pen.at(1.85, 1.62, 0, null, () => {
    pen.turn([[0.44, 0], [0.44, 0.34], [0.38, 0.4], [0, 0.4]], INK.silver, { mat: M.metal });
    for (let i = 0; i < 28; i += 1) { const a = (i / 28) * TAU, x = Math.sin(a) * 0.445, z = Math.cos(a) * 0.445; pen.line([x, 0.03, z], [x, 0.33, z], INK.ink, 0.6); }
  });
  pen.at(-1.75, 1.62, 0.05, null, () => pen.turn([[0.3, 0], [0.3, 0.12], [0.2, 0.14], [0.2, 0.3], [0.15, 0.36], [0, 0.36]], [INK.silver, INK.silver, INK.yellow, INK.yellow, INK.yellow], { mats: [M.metal, M.metal, M.signal, M.signal, M.signal] }));
  pen.at(-2.45, 1.62, 0.05, null, () => pen.turn([[0.22, 0], [0.22, 0.2], [0, 0.2]], INK.silver, { mat: M.metal }));
  pen.block(-1.95, 1.38, 0.62, 0.62, 0.3, 0.06, 0.03, INK.glass, { mat: M.glass, edge: true });
  for (const s of [-1, 1]) pen.at(s * 2.84, 1.05, 0, { ry: Math.PI / 2 }, () => pen.cut(circle(0.17, 18), [circle(0.1, 14)], -0.04, 0.04, INK.silver, { mat: M.metal }));
  // The barrel points at the reader: local y runs along the axis.
  pen.at(0, 0.02, 0.6, { rx: Math.PI / 2 }, () => {
    pen.turn([[1.28, 0], [1.28, 0.16], [1.16, 0.2], [1.16, 0.74], [1.2, 0.76], [1.2, 0.92], [1.16, 0.94], [1.16, 1.44], [1.1, 1.52], [0.98, 1.52], [0.86, 1.3], [0.86, 0.9]],
      [INK.silver, INK.silver, lens, lens, INK.yellow, INK.yellow, INK.yellow, lens, lens, INK.silver, dark, dark], { n: 72, mats: [M.metal, M.metal, 0, 0, M.signal, M.signal, M.signal, 0, 0, M.metal, 0, 0] });
    for (let i = 0; i < 60; i += 1) { const a = (i / 60) * TAU, x = Math.sin(a) * 1.165, z = Math.cos(a) * 1.165; pen.line([x, 1, z], [x, 1.4, z], INK.white, 0.5).line([x, 0.26, z], [x, 0.68, z], INK.white, 0.4); }
  });
  // Seven blades, and light in the middle of them
  const hole: Point[] = Array.from({ length: 7 }, (_, i) => [Math.cos((i / 7) * TAU + 0.3) * 0.4, Math.sin((i / 7) * TAU + 0.3) * 0.4]);
  pen.at(0, 0.02, 1.62, null, () => {
    pen.cut(circle(0.88, 56), [hole], -0.02, 0.02, INK.grey, { mat: M.metal });
    hole.forEach((p, i) => { const a = (i / 7) * TAU + 1.25; pen.line([p[0], p[1], 0.03], [Math.cos(a) * 0.87, Math.sin(a) * 0.87, 0.03], INK.ink, 1); });
    pen.at(0, 0, -0.1, null, () => pen.cut(circle(0.5, 30), [], -0.01, 0.01, INK.snow, { edge: false }));
  });
  return pen.finish();
}
