// How the campus stills are framed. The page's CSS places the box, the live camera follows it.
import type { Looks } from '../kit/player';

export const LOOKS: Looks = {
  wide: { w: 28, h: 18.4, x: 0.5, y: 0.48, yaw: 0, pitch: 0.6, dist: 40, near: 12, far: 110, target: [0, -0.3, 0] },
  tall: { w: 26.4, h: 23.4, x: 0.5, y: 0.485, yaw: 0, pitch: 0.92, dist: 46, near: 14, far: 120, target: [0, -0.3, 0] },
};
