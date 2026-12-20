// How the bridge stills are framed: the postcard view under the tallest towers.
import type { Looks } from '../kit/player';

const at = { yaw: -0.96, pitch: 0.16, near: 5, far: 170, target: [118, 3.6, 0] as [number, number, number] };
export const LOOKS: Looks = {
  wide: { ...at, w: 36, h: 14.8, x: 0.5, y: 0.5, dist: 30 },
  tall: { ...at, w: 16, h: 17.2, x: 0.5, y: 0.53, dist: 30 },
};
