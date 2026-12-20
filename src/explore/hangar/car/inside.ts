// The cabin as far as one sees it through the glass: five seats, dashboard, wheel.
import { TAU } from '../../../scene/math';
import type { Vec3 } from '../../../scene/math';
import { M, Pen } from '../../kit/pen';
import { CAR } from './matter';

const HIDE = 0x1d1f22, DARK = 0x101214, SOFT = 0x26292d;

/** Half: one front seat, half a bench and dashboard, a door. */
export function inside(d: Pen) {
  const hide = { mat: CAR.hide };
  const seat = (x: number, z: number, w: number) => {
    d.at(x, 0, z, null, () => {
      d.block(0.02, 0.44, 0, 0.5, 0.15, w, 0.06, HIDE, hide);
      for (const s of [-1, 1]) d.block(0.02, 0.48, s * (w / 2 - 0.045), 0.48, 0.15, 0.09, 0.042, HIDE, hide);
      d.at(0.27, 0.52, 0, { rz: -0.4 }, () => {
        d.block(0, 0.27, 0, 0.12, 0.58, w * 0.82, 0.055, HIDE, hide);
        for (const s of [-1, 1]) d.block(-0.03, 0.24, s * (w / 2 - 0.05), 0.14, 0.48, 0.09, 0.044, HIDE, hide);
        d.block(-0.02, 0.69, 0, 0.1, 0.18, 0.26, 0.045, HIDE, hide);
        for (const s of [-1, 1]) d.pipe([[0, 0.55, s * 0.05], [-0.01, 0.64, s * 0.05]], 0.006, 0x9aa1a7, { mat: M.chrome, n: 6 });
      });
    });
  };
  seat(1.62, 0.365, 0.5);
  // Bench
  d.block(2.42, 0.46, 0.32, 0.46, 0.18, 0.64, 0.06, HIDE, hide);
  d.at(2.66, 0.54, 0.32, { rz: -0.44 }, () => d.block(0, 0.27, 0, 0.13, 0.6, 0.62, 0.055, HIDE, hide));
  d.block(2.915, 1.045, 0.37, 0.1, 0.13, 0.25, 0.045, HIDE, hide).block(2.925, 1.03, 0, 0.09, 0.1, 0.2, 0.04, HIDE, hide);
  // Shelf under the rear window
  d.quad([2.9, 1.005, 0], [3.3, 1.02, 0], [3.3, 1.02, 0.6], [2.9, 1.005, 0.66], DARK, CAR.hide);
  // Dashboard: one long shelf that runs on into the doors
  d.block(0.88, 0.865, 0.36, 0.56, 0.13, 0.76, 0.055, SOFT, hide).block(0.97, 0.75, 0.36, 0.4, 0.16, 0.74, 0.05, DARK, hide);
  d.block(1.16, 0.812, 0.36, 0.012, 0.012, 0.7, 0.005, 0xb9c0c5, { mat: M.chrome });
  // Doors, floor, tunnel
  d.block(1.25, 0.66, 0.765, 1.0, 0.56, 0.05, 0.02, DARK, hide).block(2.2, 0.68, 0.765, 0.85, 0.56, 0.05, 0.02, DARK, hide);
  d.block(1.35, 0.72, 0.725, 0.42, 0.04, 0.06, 0.018, SOFT, hide);
  d.quad([0.5, 0.3, 0], [2.6, 0.3, 0], [2.6, 0.3, 0.78], [0.5, 0.3, 0.78], 0x0c0d0f, CAR.dark);
  d.quad([0.5, 0.3, 0], [0.5, 0.3, 0.78], [0.62, 0.92, 0.78], [0.62, 0.92, 0], 0x0c0d0f, CAR.dark);
  d.block(1.45, 0.5, 0.05, 0.9, 0.2, 0.2, 0.04, DARK, hide);
}

/** What only the driver has, and the screen in the middle. The driver sits on the left. */
export function driver(d: Pen) {
  const z = 0.365;
  d.block(1.02, 0.945, z, 0.2, 0.09, 0.36, 0.04, SOFT, { mat: CAR.hide, k: 3 });
  d.at(1.135, 0.94, z, { ry: Math.PI / 2 }, () => d.block(0, 0, 0, 0.25, 0.075, 0.006, 0.003, 0x0a0f14, { mat: CAR.gloss }));
  d.block(0.94, 0.968, 0, 0.05, 0.1, 0.25, 0.02, DARK, { mat: CAR.gloss });
  d.at(1.215, 0.9, z, { rz: 0.42 }, () => {
    d.pipe(Array.from({ length: 44 }, (_, i): Vec3 => { const a = (TAU * i) / 44; return [0, Math.cos(a) * 0.183, Math.sin(a) * 0.183]; }), 0.0155, HIDE, { mat: CAR.hide, closed: true, n: 10 });
    d.block(0.0, -0.01, 0, 0.035, 0.1, 0.12, 0.016, SOFT, { mat: CAR.hide });
    for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI]) d.pipe([[0, Math.cos(a) * 0.04, Math.sin(a) * 0.04], [0, Math.cos(a) * 0.175, Math.sin(a) * 0.175]], 0.011, a === Math.PI ? 0x9aa1a7 : SOFT, { mat: a === Math.PI ? M.chrome : CAR.hide, n: 8 });
    d.pipe([[-0.3, 0, 0], [-0.02, 0, 0]], 0.03, DARK, { mat: CAR.hide, n: 10 });
  });
  // Gear lever, rear-view mirror
  d.pipe([[1.36, 0.6, 0.03], [1.345, 0.69, 0.03]], 0.013, DARK, { mat: CAR.hide, n: 8 }).block(1.343, 0.71, 0.03, 0.05, 0.07, 0.045, 0.02, HIDE, { mat: CAR.hide, k: 3 });
  d.block(1.2, 1.27, 0, 0.03, 0.065, 0.24, 0.014, DARK, { mat: CAR.gloss });
}
