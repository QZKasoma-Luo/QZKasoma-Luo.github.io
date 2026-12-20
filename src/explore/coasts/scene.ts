// What the table shows at a moment.
import { clamp, mix, normalize, pose, smooth } from '../../scene/math';
import type { Vec3 } from '../../scene/math';
import { Glows } from '../kit/studio';
import type { Chunk, Fade, Item, Shot, Studio, View } from '../kit/studio';
import { LIGHT, createSlab } from './land';
import type { Slab } from './land';
import { BEAM } from './model';
import type { Model } from './model';
import { DEEP, LANES, PINS, ROUTE, TALL, WIDE } from './places';
import type { Coast } from './places';
import { probe } from './relief';
import type { Relief } from './relief';

export interface State {
  /** Where the gantry stands, in units from the middle of the table. */
  gate: number;
  /** Water level in metres. */
  level: number;
  /** 0–1: the bridge goes on past the gantry, over the other coast. */
  keep: number;
}
export const START: State = { gate: 1.6, level: 0, keep: 0 };

export const CHUNK: Chunk = {
  declare: 'uniform float u_gate,u_keep;',
  cut: 'bool cutaway(){return v_m==23&&v_w.x>mix(u_gate,40.,u_keep);}',
  dress: `
void dress(inout Surf s,inout vec3 n,vec3 view){
  s.glow+=pow(u_tint.rgb,vec3(2.2))*u_tint.a*u_night*.4;
  if(v_m==23){s.rough=.4;s.glow+=s.tint*(.12+.6*u_night);}
  else if(v_m==15)s.glow+=s.tint*mix(.25,.7,u_night);
}`,
};

const still = pose(0, 0, 0);
/** A lane with its length, so ships keep an even pace. */
const lanes = LANES.map((l) => {
  const at = l.line.map((p, i) => (i ? Math.hypot(p[0] - l.line[i - 1][0], p[1] - l.line[i - 1][1]) : 0));
  return { ...l, at, long: at.reduce((a, b) => a + b, 0) };
});
function along(l: (typeof lanes)[number], q: number): [number, number, number] {
  let left = q * l.long, i = 1;
  while (i < l.line.length - 1 && left > l.at[i]) left -= l.at[i++];
  const a = l.line[i - 1], b = l.line[i], t = clamp(left / l.at[i]);
  return [mix(a[0], b[0], t), mix(a[1], b[1], t), Math.atan2(-(b[1] - a[1]), b[0] - a[0])];
}
/** How far the pen swings along the beam. */
export const penAt = (time: number) => Math.sin(time * 0.31) * (DEEP / 2 - 0.5);

export class Show {
  readonly slab: Slab;
  private glows = new Glows(160);
  private parts;
  constructor(studio: Studio, model: Model, readonly reliefs: [Relief, Relief], fine = true) {
    this.parts = Object.fromEntries(Object.entries(model).map(([k, s]) => [k, studio.part(s)])) as Record<keyof Model, ReturnType<Studio['part']>>;
    this.slab = createSlab(studio, reliefs, { fine, beam: BEAM - 0.26 });
  }

  /** Height in metres on one coast. */
  height(coast: Coast, x: number, z: number) {
    return probe(this.reliefs[coast === 'estuary' ? 0 : 1], x, z);
  }
  /** 0–1: how much of a thing of this coast is there, next to the gantry. */
  static shown(coast: Coast, x: number, gate: number) {
    return smooth(0.06, 0.7, coast === 'estuary' ? gate - x : x - gate);
  }
  /** Top of a pin, for its label. */
  head(i: number): Vec3 {
    const p = PINS[i];
    return [p.at[0], (this.height(p.coast, ...p.at) / 1000) * TALL + 0.86, p.at[1]];
  }

  frame(s: State, time: number, night: number, view: View, fade: Fade, shadow: boolean, shift = 0.5): Shot {
    const P = this.parts, g = this.glows.clear(), { slab } = this;
    slab.gate = s.gate;
    slab.level = s.level;
    const x = clamp(s.gate, -WIDE / 2 + 0.02, WIDE / 2 - 0.02), on = smooth(WIDE / 2 + 0.5, WIDE / 2 + 0.1, Math.abs(s.gate)), z = penAt(time);
    const floor = (Math.max(this.height('estuary', x, z), this.height('salish', x, z), s.level) / 1000) * TALL;
    const items: Item[] = [
      { part: P.bed, at: still }, { part: P.gantry, at: pose(s.gate, 0, 0) }, { part: P.carriage, at: pose(s.gate, 0, z) }, { part: P.pen, at: pose(s.gate, mix(1.1, floor, on), z) },
      { part: P.bridge, at: still },
    ];
    if (on > 0.5) g.add([s.gate, floor + 0.02, z], 0.42, [1, 0.8, 0.2], mix(0.35, 0.9, night));
    PINS.forEach((p) => {
      const k = Show.shown(p.coast, p.at[0], s.gate);
      if (k < 0.02) return;
      items.push({ part: P.pin, at: pose(p.at[0], (Math.max(0, this.height(p.coast, ...p.at)) / 1000) * TALL, p.at[1], time * 0.5, 0, 0, k), tint: p.own ? [0, 0, 0, 0] : [0.62, 0.67, 0.7, 0.9] });
    });
    slab.ships.fill(0);
    let n = 0;
    if (s.level > -8) for (const l of lanes) for (let i = 0; i < l.ships; i += 1) {
      const q = (i / l.ships + 0.17 + (time * l.pace) / l.long) % 1, [sx, sz, way] = along(l, q), k = Show.shown(l.coast, sx, s.gate) * smooth(0, 0.03, q) * smooth(1, 0.97, q);
      if (k > 0.02) {
        items.push({ part: l.big ? P.ship : P.ferry, at: pose(sx, 0.006, sz, way, 0, 0, k * (l.big ? 1.15 : 1)), ink: 0.8 });
        slab.ships.set([sx, sz, way, (l.big ? 1.9 : 1.5) * k], n * 4);
        if (night > 0.4) g.add([sx, 0.14, sz], 0.2, [1, 0.85, 0.5], 0.7 * k);
      }
      n += 1;
    }
    // Headlights run along the bridge.
    if (night > 0.4) for (let i = 0; i < 26; i += 1) {
      const q = (i / 26 + time * 0.012) % 1, f = q * (ROUTE.length - 1), a = ROUTE[Math.floor(f)], b = ROUTE[Math.min(ROUTE.length - 1, Math.floor(f) + 1)], u = f % 1, bx = mix(a[0], b[0], u);
      if (bx < s.gate || s.keep > 0.5) g.add([bx, 0.13, mix(a[1], b[1], u)], 0.11, [1, 0.86, 0.4], 0.6);
    }
    const sun = normalize([...LIGHT] as Vec3), k = mix(1, 0.24, night);
    return {
      view, fade, time, night, items, shadow, shift, glows: g,
      sun: { dir: sun, light: [0.98 * k, 0.94 * k, 0.86 * k], at: [0, 0, 0], reach: 12.8, deep: 24, soft: 1.5 },
      reach: 0.5, ao: 0.9, line: 0.8, edge: 0.8, uniforms: { u_gate: s.gate, u_keep: s.keep },
    };
  }
}
