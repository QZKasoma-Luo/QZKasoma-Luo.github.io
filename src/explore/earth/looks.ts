// How the stills of the earth are framed: the whole ball, from over the middle of every place.
import type { Look, Looks } from '../kit/player';
import { HOME } from './globe';

const look: Look = { w: 12.6, h: 12.6, x: 0.5, y: 0.5, yaw: HOME.yaw, pitch: HOME.pitch, dist: 34, near: 24, far: 46, target: [0, 0, 0] };
export const LOOKS: Looks = { wide: look, tall: look };
