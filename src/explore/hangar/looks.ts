// Where the camera stands: before the car, across the hall from a cabin, or over the open roof.
import type { Vec3 } from '../../scene/math';
import type { Looks } from '../kit/player';
import type { View } from '../kit/studio';
import { CABINS, MIDDLE, ahead, bearing } from './hall/plan';

/** One box for every screen shape and every place. The page cuts what it needs from it. */
const look = { w: 12, h: 7.6, x: 0.6, y: 0.6, yaw: 0, pitch: 0.07, dist: 9.6, near: 0.6, far: 90, target: [0, 0.95, 0] as [number, number, number] };
export const LOOKS: Looks = { wide: look, tall: look };

/** A place to look from. The target lies `at` metres from the middle of the hall, the camera `off` to the side of it. */
export interface Stand {
  yaw: number;
  pitch: number;
  dist: number;
  /** Units in view, as a multiple of those in front of the car. */
  k: number;
  at: number;
  off: number;
  y: number;
  /** Metres by which everything stands further to the right in the picture. */
  side: number;
}
export const CAR: Stand = { yaw: look.yaw, pitch: look.pitch, dist: look.dist, k: 1, at: 0, off: -0.42, y: look.target[1], side: 0 };
/** On a wide screen the words take the left third, so the ship stands further to the right. */
export const above = (tall: boolean): Stand => ({ yaw: 0, pitch: 0.95, dist: 48, k: 7, at: -8, off: 0, y: 0, side: tall ? 0 : 2.7 });
export const berth = (i: number): Stand => ({ yaw: bearing(i) + Math.PI + CAR.off, pitch: 0.22, dist: 17, k: 1.55, at: 8, off: CAR.off, y: 0.72, side: 0.62 });

/**
 * From where the car stands, looking at a point of it (in its own frame, form.ts) once the table
 * has turned it to `heading`. The camera keeps its bearing and only its target moves, in a straight
 * line, so going there and back never swings round.
 */
export function onto(heading: number, [x, y, z]: Vec3, pitch: number, dist: number, k: number): Stand {
  const s = Math.sin(heading), c = Math.cos(heading), u = x - MIDDLE, X = -u * s + z * c, Z = -u * c - z * s;
  // The target is `at` along one way and `side` along another (see below): solve for both.
  const a = CAR.yaw - Math.PI - CAR.off, ux = Math.sin(a), uz = Math.cos(a), vx = -Math.cos(CAR.yaw), vz = Math.sin(CAR.yaw), det = ux * vz - uz * vx;
  return { yaw: CAR.yaw, pitch, dist, k, at: (X * vz - Z * vx) / det, off: CAR.off, y, side: (ux * Z - uz * X) / det };
}
/** What opens, how the table turns for each, and where one looks from then. */
export const OPENINGS = ['doors', 'hood', 'trunk'] as const;
export type Opening = (typeof OPENINGS)[number];
export const OPENS: Record<Opening, { heading: number; stand: Stand }> = {
  doors: { heading: -1.25, stand: onto(-1.25, [1.5, 0.8, 0.5], 0.2, 6, 0.5) },
  hood: { heading: 0.5, stand: onto(0.5, [-0.12, 0.72, 0.02], 0.9, 3, 0.24) },
  trunk: { heading: -2.6, stand: onto(-2.6, [3.35, 0.85, 0], 0.55, 3.2, 0.3) },
};

type Spot = Pick<View, 'span' | 'cx' | 'cy'>;
export const see = (s: Stand, { span, cx, cy }: Spot): View => {
  const [x, y, z] = ahead(s.yaw - Math.PI - s.off, s.at, s.y);
  return { target: [x - Math.cos(s.yaw) * s.side, y, z + Math.sin(s.yaw) * s.side], yaw: s.yaw, pitch: s.pitch, dist: s.dist, span: span * s.k, cx, cy, near: look.near, far: look.far };
};
/** The stills, by the name a key on the page has. */
export const PLACES = ['car', ...CABINS] as const;
export type Place = (typeof PLACES)[number];
export const stand = (place: Place) => (place === 'car' ? CAR : berth(CABINS.indexOf(place)));
