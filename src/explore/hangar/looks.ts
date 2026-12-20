// Where the camera stands: before the car, across the hall from a cabin, or over the open roof.
import type { Looks } from '../kit/player';
import type { View } from '../kit/studio';
import { CABINS, ahead, bearing } from './hall/plan';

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

type Spot = Pick<View, 'span' | 'cx' | 'cy'>;
export const see = (s: Stand, { span, cx, cy }: Spot): View => {
  const [x, y, z] = ahead(s.yaw - Math.PI - s.off, s.at, s.y);
  return { target: [x - Math.cos(s.yaw) * s.side, y, z + Math.sin(s.yaw) * s.side], yaw: s.yaw, pitch: s.pitch, dist: s.dist, span: span * s.k, cx, cy, near: look.near, far: look.far };
};
/** The stills, by the name a key on the page has. */
export const PLACES = ['car', ...CABINS] as const;
export type Place = (typeof PLACES)[number];
export const stand = (place: Place) => (place === 'car' ? CAR : berth(CABINS.indexOf(place)));
