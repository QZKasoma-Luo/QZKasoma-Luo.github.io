// How the globe on the hub is framed. One unit is its radius.
import type { Looks } from '../kit/player';

const look = { yaw: 0, pitch: 0, dist: 9, near: 5, far: 14, target: [0, 0, 0] as [number, number, number] };
export const LOOKS: Looks = { wide: { ...look, w: 2.4, h: 2.4, x: 0.5, y: 0.5 }, tall: { ...look, w: 2.4, h: 2.4, x: 0.5, y: 0.5 } };
