// A place, a camera in it and the light of an hour: everything a frame needs, live or still.
import type { Vec3 } from '../../scene/math';
import type { View } from '../kit/studio';
import { at } from './hours';
import { Lens } from './lens';
import type { Film } from './lens';
import type { Place } from './places';
import type { Raw, Stand } from './stands';

/** What can be set on the camera. */
export interface Setting {
  yaw: number;
  pitch: number;
  mm: number;
  stop: number;
  focus: number;
  hour: number;
  film: Film;
}
export const first = (p: Place, dark: boolean): Setting => ({ yaw: p.yaw, pitch: p.pitch, mm: p.mm, stop: p.stop, focus: p.focus, hour: p.hours[dark ? 1 : 0], film: p.film ?? 'colour' });

/** How the film lies on the canvas. */
export interface Field {
  width: number;
  height: number;
  ratio: number;
  /** Middle of the picture as fractions, and the height of the canvas in millimetres of film. */
  cx: number;
  cy: number;
  span: number;
  /** The picture on the canvas: left, bottom, width, height as fractions. */
  crop: [number, number, number, number];
}

export class Rig {
  readonly lens: Lens;
  raw: Raw | null = null;
  constructor(readonly stand: Stand, public place: Place) {
    this.lens = new Lens(stand.gl);
  }
  resize(width: number, height: number, ratio: number) {
    this.stand.resize(width, height, ratio);
    this.lens.resize(Math.max(2, Math.round(width * ratio)), Math.max(2, Math.round(height * ratio)));
  }
  view(s: Setting, f: Field, eye: Vec3 = this.place.eye): View {
    const d = this.place.reach, c = Math.cos(s.pitch);
    return {
      target: [eye[0] - d * c * Math.sin(s.yaw), eye[1] - d * Math.sin(s.pitch), eye[2] - d * c * Math.cos(s.yaw)],
      yaw: s.yaw, pitch: s.pitch, span: (d * f.span) / s.mm, cx: f.cx, cy: f.cy, dist: d, near: 0.35, far: 220,
    };
  }
  draw(s: Setting, f: Field, time: number, o: { shadow?: boolean; eye?: Vec3; grain?: number; fine?: boolean } = {}): Raw | null {
    const { place, stand, lens } = this;
    if (!lens.compiled) return null;
    const hour = at(s.hour, place.latitude, place.north);
    this.raw = stand.draw(this.view(s, f, o.eye), place.start + time, hour, o.shadow ?? true, lens.into);
    if (!this.raw) return null;
    const glass = { mm: s.mm, stop: s.stop, focus: s.focus };
    lens.draw(this.raw, stand.depth, { hour, back: place.back, glass, film: s.film, time, ratio: f.ratio, perMm: (f.height * f.ratio) / f.span, crop: f.crop, grain: o.grain, fine: o.fine });
    return this.raw;
  }
}
