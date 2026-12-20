// What the crossing shows at a moment. Pure functions of the state and the clock.
import { clamp, mix, pose, smooth } from '../../scene/math';
import type { Vec3 } from '../../scene/math';
import { createSea } from '../kit/sea';
import type { Sea } from '../kit/sea';
import { FACADE, STRATA } from '../kit/skins';
import { Glows } from '../kit/studio';
import type { Chunk, Fade, Item, Shot, Studio, View } from '../kit/studio';
import { FRONT } from './model';
import type { Model } from './model';
import { END, ISLES, STOPS, TOWERS, TUBE, deck } from './plan';

export interface State {
  /** Where the coach is, in units along the model. */
  x: number;
  /** Turned and tipped by hand, in radians. */
  turn: number;
  tip: number;
}
export const START: State = { x: 118, turn: 0, tip: 0 };

export const CHUNK: Chunk = {
  dress: `${STRATA}${FACADE}
void dress(inout Surf s,inout vec3 n,vec3 view){
  s.glow+=pow(u_tint.rgb,vec3(2.2))*u_tint.a*u_night*(.36+.2*n.y+.14*v_on.x);
  if(v_m==20){
    // The layers pale into the paper with depth.
    vec3 e=mix(strata(v_o.xy*vec2(.8,1.),.74),mix(vec3(.93),vec3(.078,.094,.11),u_night),smoothstep(-2.6,-6.6,v_o.y)*.9);
    e=pow(e,vec3(2.2));s.tint=e*(1.-u_night);s.glow=e*u_night;
  }
  else if(v_m==16)facade(s,n,view,vec2(7.5,.2),0.);
  else if(v_m==18&&n.y>.7){
    float z=abs(v_o.z),w=fwidth(v_o.z),e=fwidth(v_o.x);
    float lane=0.;
    for(int i=1;i<3;i++)lane=max(lane,1.-smoothstep(.007,.007+w,abs(z-.025-.27*float(i))));
    lane*=mix(step(.45,fract(v_o.x*1.6)),.5,smoothstep(.12,.4,e));
    lane=max(lane,(1.-smoothstep(.006,.006+w,abs(z-.79)))+(1.-smoothstep(.006,.006+w,abs(z-.05))));
    if(v_o.z<-3.)lane=(1.-smoothstep(.02,.02+w,abs(v_o.z+4.5)))*step(.5,fract(v_o.x*.8));
    s.tint=mix(s.tint,vec3(.86),lane*.8);s.glow+=vec3(.5,.57,.62)*lane*u_night*.5;
  }
  else if(v_m==21){
    // Cladding in the tunnel: panels, a dark skirting, a lit ceiling strip
    float h=v_o.y,p=rule(v_o.x*1.2,.5);
    s.tint*=1.-.18*p;s.glow+=vec3(1.,.93,.78)*(.10+.1*u_night);
  }
  else if(v_m==1&&v_w.y>.05){
    float k=rule(v_w.y*2.4,.5)*smoothstep(.62,.9,v_w.y);
    s.tint=mix(s.tint,vec3(.2,.25,.28),k*.5);s.glow+=vec3(.12,.16,.19)*k*u_night;
  }
  else if(v_m==1){float k=rule(v_w.y*2.6,.5);s.tint*=1.-.14*k;s.glow+=vec3(.03,.05,.06)*k*u_night;}
}`,
  // Distance takes the contrast out, as over real water.
  air: `vec3 air(vec3 c,vec3 n,float lit){
  float f=smoothstep(34.,118.,length(u_eye-v_w))*.86;
  return mix(c*mix(1.12,1.,u_night),mix(vec3(.79,.82,.835),vec3(.022,.029,.037),u_night),f);
}`,
};

/**
 * Where the sun stands, in units from the target on the canvas. It hangs far behind
 * the model, so it follows a turn by hand but only part of the way between stops.
 */
export function sun(s: State, way = 30): [number, number] {
  const home = STOPS[3], v = along(s.x);
  return [1.7 + way * (0.16 * (v.yaw - home.yaw) + s.turn), 2.5 + way * (0.2 * (v.pitch - home.pitch) + s.tip)];
}
/** Camera of a place on the way: it eases from one stop to the next. */
export function along(x: number) {
  let i = STOPS.findIndex((p) => p.x > x);
  if (i < 0) i = STOPS.length;
  const a = STOPS[Math.max(0, i - 1)], b = STOPS[Math.min(STOPS.length - 1, i)], t = a === b ? 0 : smooth(0.12, 0.88, (x - a.x) / (b.x - a.x));
  const q = (k: 'yaw' | 'pitch' | 'span' | 'y') => mix(a[k], b[k], t);
  return { yaw: q('yaw'), pitch: q('pitch'), span: q('span'), y: q('y'), clear: mix(a.clear ?? 0.42, b.clear ?? 0.42, t) };
}

const still = pose(0, 0, 0), WHITE: [number, number, number, number] = [0, 0, 0, 0], HOT: [number, number, number] = [1, 0.85, 0];
/** Traffic: lane, side, where it starts, how fast, what it is. */
const vehicles = (count: number) => Array.from({ length: count }, (_, i) => {
  const r = (k: number) => { const v = Math.sin(i * 91.7 + k * 37.3) * 4371.3; return v - Math.floor(v); };
  const side = i % 2 ? 1 : -1;
  return { side, z: side * (0.16 + 0.27 * Math.floor(r(1) * 2.99)), from: r(2) * (END - 14), pace: 1.5 + r(3) * 0.9, big: r(4) > 0.72, tone: r(5) };
});
const TONES: [number, number, number, number][] = [WHITE, [0.2, 0.24, 0.28, 0.9], [0.62, 0.67, 0.7, 0.8], WHITE, [1, 0.35, 0.24, 0.8], WHITE];

export class Show {
  readonly sea: Sea;
  private glows = new Glows(360);
  private parts;
  private traffic;
  /** `glare` is how strong their lamps are after dark. */
  constructor(studio: Studio, model: Model, count = 54, private glare = 0.5) {
    this.traffic = vehicles(count);
    this.parts = Object.fromEntries(Object.entries(model).map(([k, s]) => [k, studio.part(s)])) as Record<keyof Model, ReturnType<Studio['part']>>;
    this.sea = createSea(studio, FRONT, { back: -76, depth: 2.6, shores: ISLES.map((s) => [s.x, s.z, s.a + 0.35, s.b + 0.35]) });
  }

  static view(x: number, base: { span: number; cx: number; cy: number; dist: number; near?: number; far?: number; tall: boolean }, s: State): View {
    const q = along(x), home = STOPS[3].span;
    return {
      target: [x, q.y, 0], yaw: q.yaw + s.turn, pitch: clamp(q.pitch + s.tip, 0.02, 1.2),
      span: (base.span * mix(q.span, home, base.tall ? 0.25 : 0)) / home, cx: base.cx, cy: base.cy, dist: base.dist, near: base.near, far: base.far,
    };
  }

  frame(s: State, time: number, night: number, view: View, fade: Fade, shadow: boolean, shift = 0.5): Shot {
    const P = this.parts, g = this.glows.clear(), [tx] = view.target;
    const near = (x: number, r: number) => Math.abs(x - tx) < r, inside = (x: number, pad = 0) => x > TUBE.from + pad && x < TUBE.to - pad;
    const hot = (from: number, to: number): [number, number, number, number] => [...HOT, 0.94 * smooth(from - 7, from - 1, s.x) * (1 - smooth(to + 1, to + 7, s.x))];
    const items: Item[] = [
      { part: P.land, at: still, ink: 1 }, { part: P.road, at: still, ink: 0.9 }, { part: P.towers, at: still }, { part: P.islands, at: still, ink: 0.8 }, { part: P.tube, at: still, mirror: false }, { part: P.ends, at: still, ink: 0.8 },
      { part: P.sail, at: still, tint: hot(TOWERS.jiuzhou[0], TOWERS.jiuzhou[1]) }, { part: P.fish, at: still, tint: hot(TOWERS.jianghai[0], TOWERS.jianghai[2]) }, { part: P.knot, at: still, tint: hot(TOWERS.qingzhou[0], TOWERS.qingzhou[1]) },
    ];
    const ride = (x: number, z: number, back: boolean, size = 1.25) => {
      const y = deck(x), up = Math.atan2(deck(x + 0.25) - deck(x - 0.25), 0.5);
      return pose(x, y + 0.008, z, back ? Math.PI : 0, 0, back ? -up : up, size);
    };
    const lights = (x: number, z: number, back: boolean, gain: number) => {
      const y = deck(x) + 0.07, d = back ? -1 : 1;
      g.add([x + d * 0.17, y, z], 0.13, [1, 0.9, 0.66], gain).add([x - d * 0.17, y, z], 0.1, [1, 0.16, 0.08], gain * 0.8);
    };

    // The coach, then everybody else. Traffic keeps to the right.
    items.push({ part: P.coach, at: ride(s.x, 0.43, false, 1.5), ink: 0.9 });
    if (night > 0.4 || inside(s.x)) {
      const y = deck(s.x) + 0.09;
      g.add([s.x + 0.5, y, 0.4], 0.4, [1, 0.9, 0.6], 0.7).add([s.x - 0.46, y, 0.43], 0.2, [1, 0.16, 0.08], 0.7);
    }
    for (const v of this.traffic) {
      const run = (v.from + time * v.pace) % (END - 14), x = v.side > 0 ? 12 + run : END - 2 - run;
      if (!near(x, 34) || (v.side > 0 && Math.abs(x - s.x) < 0.75 && Math.abs(v.z - 0.43) < 0.2)) continue;
      items.push({ part: v.big ? P.lorry : P.car, at: ride(x, v.z, v.side < 0), tint: v.big ? WHITE : TONES[Math.floor(v.tone * 6)], ink: 0.6, shade: near(x, 12) });
      if (night > 0.4 || inside(x)) lights(x, v.z, v.side < 0, this.glare);
    }

    // Boats and what else crosses the view
    const w = this.sea.wakes.fill(0);
    const sail = (k: number, x: number, z: number, way: number, long: number) => w.set([x, z, way, long], k * 4);
    const loop = (from: number, to: number, pace: number, phase: number) => from + ((time * pace + phase) % (to - from));
    const cargo = loop(171, 213, 0.42, 14), bob = (k: number) => Math.sin(time * 0.9 + k) * 0.02;
    const shown = smooth(171, 175, cargo) * (1 - smooth(209, 213, cargo));
    if (shown > 0.02) {
      items.push({ part: P.ship, at: pose(cargo, bob(1), -3.4, 0, 0, 0, Math.max(0.02, shown)), ink: 0.8 });
      sail(0, cargo - 4.2, -3.4, 1, 9 * shown);
    }
    for (const [k, from, to, z, pace, phase] of [[1, 44, 108, -4.4, 0.6, 22], [2, 92, 152, -3, 0.46, 34], [3, 14, 62, -5.8, 0.4, 11], [4, 226, 262, 1.4, 0.5, 9]]) {
      const x = loop(from, to, pace, phase);
      if (near(x, 30)) items.push({ part: P.boat, at: pose(x, bob(k), z, 0, bob(k + 2) * 2, bob(k + 4), 1.5) });
      sail(k, x - 0.4, z, 1, 4);
    }
    // Dolphins jump beside the dolphin towers
    if (near(75, 34)) for (let i = 0; i < 5; i += 1) {
      const cycle = 5.2 + i * 0.7, t = (time * 0.9 + i * 1.7) % cycle, u = t / 1.5, x = 66 + i * 4.3 + Math.floor((time * 0.9 + i * 1.7) / cycle) * 1.3 % 3, z = 1.35 + (i % 3) * 0.42;
      if (u < 1) items.push({ part: P.swimmer, at: pose(x + u * 1.5, -0.14 + 2.6 * u * (1 - u) * (0.7 + 0.1 * i) * 0.62, z, 0, 0, (0.5 - u) * 2, 0.62), ink: 0.4 });
    }
    // An airliner climbs away from the runway
    const t = (time * 0.07 + 0.35) % 1, fly = t * 46, rise = Math.max(0, fly - 14);
    if (near(252, 44)) items.push({ part: P.plane, at: pose(240 + fly, 0.62 + rise * 0.24, -4.5 - rise * 0.1, 0.1, 0, smooth(0, 5, rise) * 0.22, 1.15), hidden: t > 0.97 });

    // Light: lamps on the deck, strips in the tube, warning lights on the towers
    if (night > 0.4) {
      for (let x = 17; x < END + 16; x += 2.2) if ((x < 153 || x > 229) && near(x, 30)) for (const k of [1, -1]) g.add([x, deck(x) + 0.58, k * 0.66], 0.24, [1, 0.8, 0.42], 0.55);
      const blink = 0.5 + 0.5 * Math.sin(time * 2.2) > 0.4 ? 1 : 0.25;
      for (const x of TOWERS.qingzhou) for (const k of [1, -1]) g.add([x, 8.54, k * 0.84], 0.3, [1, 0.2, 0.1], 0.8 * blink);
      for (const x of TOWERS.jiuzhou) g.add([x, 6.1, 0], 0.3, [1, 0.2, 0.1], 0.8 * blink);
      for (const x of TOWERS.jianghai) g.add([x, 5.2, 0], 0.26, [1, 0.2, 0.1], 0.8 * blink);
    }
    if (tx > 148 && tx < 234) for (let x = TUBE.from + 0.4; x < TUBE.to; x += 0.75) if (near(x, 11)) g.add([x, deck(x) + 0.385, 0.3], 0.11, [1, 0.93, 0.74], 0.75);

    const low: Vec3 = [-0.52, 0.56, 0.5], k = mix(1, 0.2, night);
    const reach = clamp(view.span * 1.05, 9, 17);
    return {
      view, fade, time, night, items, shadow, shift, mirror: true,
      sun: { dir: low, light: [0.99 * k, 0.93 * k, 0.83 * k], at: [tx + reach * 0.16 * Math.sin(-view.yaw), 0.5, -reach * 0.24], reach, deep: 40, soft: 1.5 },
      glows: g, reach: 0.5, ao: 1.1, line: 0.92, edge: 0.8, haze: [34, 110],
    };
  }
}
