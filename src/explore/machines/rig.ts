// What an exhibit is: parts drafted once in a worker, and a rule that says where
// each of them stands for a given state. Everything is a pure function of the state.
import type { Sheet } from '../../scene/draft';
import { multiply, pose, smooth } from '../../scene/math';
import type { Mat4, Vec3 } from '../../scene/math';
import type { Picture } from '../kit/atlas';
import type { Glows, Strokes } from '../kit/studio';

export interface State {
  /** 0 whole, 1 taken apart. */
  apart: number;
  /** The exhibit's own slider, 0–1. */
  value: number;
  time: number;
  /** Angle its moving part has turned, in radians. */
  turn: number;
}
export interface Stand {
  part: string;
  at: Mat4;
  /** Name for labels, where one part stands in several places. */
  key?: string;
  /** Drawn after the solids, see-through. */
  glass?: boolean;
  tint?: [number, number, number, number];
  ink?: number;
  shade?: boolean;
  hidden?: boolean;
}
export interface Exhibit {
  yaw: number;
  pitch: number;
  /** Yaw and pitch that show it best when it is apart. */
  turned?: [number, number];
  /** The view gets this much wider when the exhibit is apart. */
  spread: number;
  /** What the camera looks at, whole and apart. */
  centre?: Vec3;
  middle?: Vec3;
  /** Height of the plate under it. */
  floor: number;
  /** Where its slider starts. */
  value: number;
  /** Speed of the moving part in radians a second. */
  pace(value: number): number;
  build(): Record<string, Sheet>;
  stand(s: State): Stand[];
  /** Label, the part it belongs to, the point on that part. */
  marks: [string, string, Vec3][];
  /** What its tiles show, see Pen.tile. */
  pictures?: Picture[];
  light?(s: State, at: (key: string, p: Vec3) => Vec3, glows: Glows, strokes: Strokes): void;
  /** Numbers for the shader: u_mode picks the exhibit's own surface, u_a to u_d are its to use. */
  values?(s: State): Partial<Record<'u_a' | 'u_b' | 'u_c' | 'u_d', number>>;
}

/** Move a part out by `way` while the exhibit comes apart. Parts may leave one after another. */
export const out = (s: State, way: Vec3, from = 0, to = 1): Mat4 => {
  const k = smooth(from, to, s.apart);
  return pose(way[0] * k, way[1] * k, way[2] * k);
};
export const on = (a: Mat4, ...rest: Mat4[]): Mat4 => rest.reduce((m, n) => multiply(m, n), a);

export const DISPLAY = 'Anybody, "Arial Black", Arial, sans-serif';
/** Text in the site's display face, set to a width of `fit` pixels at most. Letters get narrower to
 *  fit, down to `least` of their width; past that they get smaller as well, round the middle of a capital. */
export function write(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, o: { fit?: number; least?: number; color?: string; align?: CanvasTextAlign; weight?: number } = {}) {
  g.save();
  g.font = `${o.weight ?? 900} ${size}px ${DISPLAY}`;
  (g as CanvasRenderingContext2D & { fontStretch?: string }).fontStretch = 'expanded';
  g.fillStyle = o.color ?? '#fff';
  g.textAlign = o.align ?? 'left';
  g.textBaseline = 'alphabetic';
  const w = g.measureText(text).width, k = o.fit && w > o.fit ? o.fit / w : 1, smaller = o.least && k < o.least ? k / o.least : 1;
  g.translate(x, y - size * 0.36 * (1 - smaller));
  g.scale(k, smaller);
  g.fillText(text, 0, 0);
  g.restore();
}
