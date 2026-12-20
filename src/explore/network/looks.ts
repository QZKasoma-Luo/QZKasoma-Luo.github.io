// How the stills of the sea floor are framed. Always dark.
import type { Looks } from '../kit/player';

export const LOOKS: Looks = {
  // Ten units above the target and fourteen below, so a short window is covered too.
  wide: { w: 33, h: 24, x: 0.5, y: 10 / 24, yaw: 0.3, pitch: 0.58, dist: 27, near: 7, far: 80, target: [2, 0.9, -0.3] },
  tall: { w: 15.5, h: 21, x: 0.5, y: 0.5, yaw: -1.22, pitch: 0.8, dist: 30, near: 8, far: 80, target: [2, 0.9, -0.3] },
};
