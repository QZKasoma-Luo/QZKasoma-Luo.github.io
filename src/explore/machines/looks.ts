// How the exhibits are framed. One still serves every screen shape.
import type { Look, Looks } from '../kit/player';

const look: Look = { w: 11, h: 9.6, x: 0.5, y: 0.52, yaw: 0, pitch: 0.27, dist: 30, near: 12, far: 60, target: [0, 0, 0] };
export const LOOKS: Looks = { wide: look, tall: look };
