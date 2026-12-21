// What opens on the car: the doors, the hood and the trunk lid. Each turns about one line.
// Metres, in the car's own frame (form.ts), read off its surface; the left half, as everything
// that is drawn twice. The worker builds the pieces around these lines, the page turns them.
import { normalize } from '../../../scene/math';
import type { Mat4, Vec3 } from '../../../scene/math';

export interface Hinge {
  /** A point on the line it turns about, the way that line runs, and how far it opens (radians). */
  at: Vec3;
  axis: Vec3;
  most: number;
}

/** Each door turns about a line just outside its front edge that leans in a little at the top. */
export const DOOR: Hinge = { at: [0.517, 0.3, 0.884], axis: [0, -1, 0.018], most: 1.15 };
export const BACK: Hinge = { at: [1.549, 0.3, 0.879], axis: [-0.004, -1, 0.015], most: 1.2 };
/** The hood about a line across the car behind and below its rear edge, so that edge rises as it opens. */
export const HOOD: Hinge = { at: [0.47, 0.955, 0], axis: [0, 0, -1], most: 0.98 };
/** The lid about a line just behind and under its front edge, which sinks under the rear window. */
export const LID: Hinge = { at: [3.26, 1.075, 0], axis: [0, 0, 1], most: 1.26 };

/** A piece opened by `t` (0 shut, 1 as far as it goes), as a matrix in the car's frame. */
export function swing({ at, axis, most }: Hinge, t: number): Mat4 {
  const [x, y, z] = normalize(axis), a = most * t, c = Math.cos(a), s = Math.sin(a), k = 1 - c;
  const r = [c + x * x * k, x * y * k + z * s, x * z * k - y * s, x * y * k - z * s, c + y * y * k, y * z * k + x * s, x * z * k + y * s, y * z * k - x * s, c + z * z * k];
  const [p, q, w] = at;
  return new Float32Array([
    r[0], r[1], r[2], 0,
    r[3], r[4], r[5], 0,
    r[6], r[7], r[8], 0,
    p - (r[0] * p + r[3] * q + r[6] * w), q - (r[1] * p + r[4] * q + r[7] * w), w - (r[2] * p + r[5] * q + r[8] * w), 1,
  ]);
}

/**
 * What the labels under the hood point at: the top of each part. Where each part sits follows
 * the drawing of the 2.5 T's engine bay in Mazda's owner's manual; the shapes are simpler.
 * The car's left (+z) is the driver's side.
 */
export const UNDER = {
  turbo: [0.12, 0.777, 0.04],
  battery: [-0.08, 0.72, 0.41],
  fuses: [-0.16, 0.83, 0.6],
  brake: [0.18, 0.79, 0.36],
  cooling: [-0.24, 0.758, 0.17],
  filler: [-0.1, 0.862, -0.06],
  dipstick: [-0.27, 0.858, -0.33],
  coolant: [-0.17, 0.85, -0.6],
  washer: [-0.6, 0.73, -0.55],
} satisfies Record<string, Vec3>;
export type Under = keyof typeof UNDER;
