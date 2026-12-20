// Where the tripod stands. One entry for every frame of the strip.
import type { Vec3 } from '../../scene/math';
import { across } from '../../scene/parts/zhuhai';
import type { Looks } from '../kit/player';
import type { Back, Film } from './lens';
import type { Model } from './stands';

export interface Place {
  id: string;
  model: Model;
  /** The lens, and the direction it looks at first: yaw 0 looks along −z, pitch above 0 looks down. */
  eye: Vec3;
  yaw: number;
  pitch: number;
  /** How far the camera may turn to either side, up and down. */
  turn: [number, number, number, number];
  mm: number;
  stop: number;
  /** Distance in focus, in units. */
  focus: number;
  film?: Film;
  /** Hour by the sun for the light and for the dark theme; the latitude and the compass of the model. */
  hours: [number, number];
  latitude: number;
  north: number;
  /** Second the clock of the model starts at. */
  start: number;
  /** Distance to the middle of the model, for its shadows and traffic. */
  reach: number;
  back: Back;
  /** On a phone the picture stands upright: how far to the right of its middle the lens then points, in millimetres of film. */
  shift?: number;
}

const sky = (haze: number, clouds: number, water = true, size = 40): Back => ({ kind: 'sky', haze, water, size, clouds });
/** A place is found by walking up to it, so it is written down as two points: the lens, and what it looks at. */
const stand = (eye: Vec3, at: Vec3) => {
  const d = at.map((v, i) => v - eye[i]), l = Math.hypot(...d);
  return { eye, yaw: Math.atan2(-d[0], -d[2]), pitch: -Math.asin(d[1] / l), reach: l };
};

export const PLACES: Place[] = [
  {
    id: 'strait', model: 'shore', ...stand([-14, 1.1, 9.5], [-2.6, 2.1, 0.5]), turn: [0.5, 0.45, 0.3, 0.26],
    mm: 42, stop: 4, focus: 13, hours: [16.4, 19], latitude: 48.4, north: 0.6, start: 8.8, back: sky(70, 0.7),
  },
  {
    id: 'zhuhai', model: 'shore', ...stand(across([-2.2, 0.55, 18.2]), across([-3.2, 1.9, 4])), turn: [0.42, 0.55, 0.3, 0.2],
    mm: 32, stop: 5.6, focus: 17, hours: [16.6, 18.8], latitude: 22.3, north: 0.6, start: 8.8, back: sky(70, 0.7),
  },
  {
    id: 'bridge', model: 'bridge', ...stand([106.5, 3.4, 0.55], [114, 3.7, 0.1]), turn: [0.5, 0.5, 0.4, 0.3],
    mm: 28, stop: 5.6, focus: 8, hours: [16.6, 18.9], latitude: 22.3, north: 0.52, start: 8, back: sky(60, 0.6),
  },
  {
    id: 'campus', model: 'campus', ...stand([-3, 4.5, 12.5], [2, 0.1, 0]), turn: [0.45, 0.45, 0.28, 0.2],
    mm: 50, stop: 2.8, focus: 10, hours: [16.2, 18.9], latitude: 48.4, north: 0, start: 8, back: sky(40, 0.6, false, 50),
  },
  {
    id: 'line', model: 'line', ...stand([-10.4, 2.1, 4.8], [-1.6, 1.35, -0.6]), turn: [0.4, 0.45, 0.24, 0.2],
    mm: 30, stop: 2.8, focus: 6.5, hours: [13, 22], latitude: 40, north: 0, start: 0, back: { kind: 'room', haze: 0, water: false, size: 30, clouds: 0 },
  },
  {
    id: 'seabed', model: 'network', ...stand([-1.5, 1, 5.8], [2.3, 1.25, -0.5]), turn: [0.5, 0.6, 0.3, 0.26],
    mm: 30, stop: 3.5, focus: 6.5, hours: [22, 22], latitude: 40, north: 0, start: 0, back: { kind: 'deep', haze: 0, water: false, size: 40, clouds: 0 },
  },
];
/** The box of a still in millimetres of film: more than the picture, so it fills the window round the frame. */
export const LOOKS: Looks = {
  wide: { w: 86, h: 46, x: 0.56, y: 0.5, yaw: 0, pitch: 0, dist: 1, target: [0, 0, 0] },
  tall: { w: 86, h: 46, x: 0.56, y: 0.5, yaw: 0, pitch: 0, dist: 1, target: [0, 0, 0] },
};
