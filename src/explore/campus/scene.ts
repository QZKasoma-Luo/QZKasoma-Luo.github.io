// What the turntable shows at a moment: pure functions of the state and the clock,
// so a still and a live frame are the same picture.
import { TAU, clamp, mix, pose, smooth } from '../../scene/math';
import type { Mat4, Vec3 } from '../../scene/math';
import { FACADE, STRATA } from '../kit/skins';
import { Glows, Strokes } from '../kit/studio';
import type { Chunk, Fade, Item, Shot, Studio, View } from '../kit/studio';
import { DISC, FLOOR, FOUNTAIN, LANE, PLACES, ROAD } from './model';
import type { Model } from './model';
import { LAP, STOPS, month } from './years';

export interface State {
  /** Months since September 2020 under the pointer. */
  month: number;
  /** Hour of the day, 0–24. */
  hour: number;
  /** 0–1: how strongly the engineering buildings are picked out. */
  own: number;
  /** 0–1 and radians from north: the line that leaves campus. */
  away: number;
  bearing: number;
}
export const START: State = { month: month(2025, 9), hour: 16.4, own: 1, away: 0, bearing: 0 };

/** How far out the line to a place away from campus is drawn. */
const AWAY_END = DISC + 4.4;

export const turnOf = (month: number) => (-month / LAP) * TAU;

/** Sun over Victoria at the equinox, in the campus frame (x east, z south). */
export function sunAt(hour: number): { dir: Vec3; up: number } {
  const lat = 0.8458, h = ((hour - 13.2) / 24) * TAU;
  const up = Math.cos(lat) * Math.cos(h);
  return { dir: [-Math.sin(h), up, Math.sin(lat) * Math.cos(h)], up };
}

const f = (v: number) => v.toFixed(4);
export const CHUNK: Chunk = {
  declare: `
uniform sampler2D u_years;
uniform float u_month,u_lit,u_turn;
const vec2 AWAY=vec2(${f(STOPS[1].at)},${f(STOPS[2].until!)});
const float LAP=${f(LAP)},DISC=${f(DISC)},ROAD=${f(ROAD)},LANE=${f(LANE)},FLOOR=${f(FLOOR)};
float monthAt(vec3 p){return mod(atan(p.x,p.z)/6.2831853*LAP,LAP);}`,
  dress: `${STRATA}${FACADE}
void dress(inout Surf s,inout vec3 n,vec3 view){
  s.glow+=pow(u_tint.rgb,vec3(2.2))*u_tint.a*u_night*(v_on.y>.5?.5:.3+.14*v_on.x);
  if(v_m==20){vec3 e=pow(strata(vec2(atan(v_o.x,v_o.z)*DISC,-v_o.y),.21),vec3(2.2));s.tint=e*(1.-u_night);s.glow=e*u_night;}
  else if(v_m==16)facade(s,n,view,vec2(15.,FLOOR),u_lit);
  else if(v_m==22||v_m==18){
    float g=h21(floor(v_o.xz*70.));
    s.tint*=mix(.96+.08*g,1.,u_night);
    if(v_m==18&&length(v_o.xz)<DISC)s.tint*=.96;
  }
  else if(v_m==23){
    float m=monthAt(v_o),r=length(v_o.xz)-ROAD,w=fwidth(r);
    float run=smoothstep(u_month+.02,u_month-.02,m)*step(.001,u_month);
    float dash=(1.-smoothstep(.012,.012+w,abs(r)))*step(.45,fract(m*3.));
    float kerb=smoothstep(LANE-.028-w,LANE-.028+w,abs(r));
    vec3 road=mix(s.tint,vec3(.86),max(dash,kerb*.0));
    vec3 done=vec3(1.,.72,0.);
    // The months spent away from campus are drawn as a broken line.
    run*=mix(1.,step(.36,fract(m*1.5)),step(AWAY.x,m)*step(m,AWAY.y));
    s.tint=mix(road,mix(done,vec3(.03,.035,.04),dash),run);
    s.glow=mix(vec3(0.),done*(1.-dash)*.62,run*u_night)+vec3(.55,.62,.68)*dash*u_night*(1.-run)*.5;
    s.rough=.8;
  }
  else if(v_m==21){
    vec2 q=v_o.xz;float r=length(q),m=monthAt(v_o),y=floor((m+8.)/12.);
    float from=y<.5?0.:12.*y-8.;
    vec2 at=vec2((m-from-.22)/2.3,(r-(DISC+.84))/.5),x=dFdx(q),z=dFdy(q),t=vec2(q.y,-q.x)/(r*r),o=q/r;
    vec2 gx=vec2(dot(t,x)*LAP/6.2831853/18.4,dot(o,x)*2.),gy=vec2(dot(t,z)*LAP/6.2831853/18.4,dot(o,z)*2.);
    if(at.x>0.&&at.x<1.&&at.y>0.&&at.y<1.&&v_on.y>.5){
      float a=textureGrad(u_years,vec2((y+at.x)/8.,at.y),gx,gy).a;
      vec3 c=mix(vec3(.82,.86,.88),vec3(1.,.72,0.),step(from-.01,u_month)*step(u_month,from+(y<.5?4.:12.)));
      s.tint=mix(s.tint,c,a);s.glow+=c*a*u_night*.6;
    }
  }
  else if(v_m==19){
    vec2 p=v_o.xz-vec2(${f(FOUNTAIN[0])},${f(FOUNTAIN[2])});
    float d=length(p),near=step(d,1.2);
    float h=sin(d*70.-u_time*5.)*exp(-d*4.)*near+.5*(vn(v_o.xz*22.+u_time*.5)-.5);
    n=normalize(n+vec3(dFdx(h),0.,dFdy(h))*.0+vec3(sin(d*70.-u_time*5.)*.12*near,0.,cos(d*61.-u_time*4.)*.12*near));
    s.tint=mix(vec3(.14,.27,.34),vec3(.6,.72,.78),smoothstep(.1,.9,h+.45));
    s.glow=vec3(.03,.08,.1)*u_night;
  }
}`,
  air: 'vec3 air(vec3 c,vec3 n,float lit){return mix(c*1.14,c,u_night);}',
};

/** The years for the scale, drawn with the site's display face. */
export async function years(): Promise<HTMLCanvasElement> {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 112;
  const g = c.getContext('2d')!;
  const font = '900 104px Anybody, "Arial Black", Arial, sans-serif';
  await Promise.race([document.fonts.load(font, '0'), new Promise((done) => setTimeout(done, 2500))]);
  g.font = font;
  (g as CanvasRenderingContext2D & { fontStretch?: string }).fontStretch = 'expanded';
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#fff';
  for (let i = 0; i < 8; i += 1) {
    const text = String(2020 + i), w = g.measureText(text).width;
    g.save();
    g.translate(i * 256 + 4, 94);
    g.scale(248 / w, 1.2);
    g.fillText(text, 0, 0);
    g.restore();
  }
  return c;
}

const still = pose(0, 0, 0);
const rotate = (p: Vec3, a: number): Vec3 => [p[0] * Math.cos(a) + p[2] * Math.sin(a), p[1], -p[0] * Math.sin(a) + p[2] * Math.cos(a)];

export class Show {
  private strokes = new Strokes(700);
  private glows = new Glows(200);
  private parts;
  constructor(studio: Studio, model: Model, scale: HTMLCanvasElement) {
    this.parts = { ground: studio.part(model.ground), own: studio.part(model.own), bezel: studio.part(model.bezel), base: studio.part(model.base), bus: studio.part(model.bus) };
    studio.textures.set('u_years', studio.picture(scale, { mip: true }));
  }

  /** Where a named place stands once the table is turned. */
  static place(name: string, month: number): Vec3 {
    return rotate(PLACES[name], turnOf(month));
  }
  /** The end of the line that leaves campus, for its label. */
  static far(month: number, bearing: number, away: number): Vec3 {
    const r = mix(ROAD, AWAY_END, away);
    return rotate([Math.sin(bearing) * r, 0.16 + Math.sin(Math.PI * 0.62) * 1.25 * away, -Math.cos(bearing) * r], turnOf(month));
  }

  frame(s: State, time: number, night: number, view: View, fade: Fade, shadow: boolean, shift = 0.5): Shot {
    const turn = turnOf(s.month), P = this.parts, table = pose(0, 0, 0, turn);
    const day = sunAt(s.hour), high = smooth(-0.02, 0.5, day.up), low = 1 - smooth(0.05, 0.42, day.up);
    // The sun belongs to the campus, so it turns with the table. Below the horizon the moon takes over.
    const dusk = 1 - smooth(-0.06, 0.1, day.up);
    const raw: Vec3 = day.up > -0.02 ? [day.dir[0], Math.max(day.up, 0.12), day.dir[2]] : [-0.5, 0.62, 0.4];
    const dir = rotate(raw, turn);
    const warm: Vec3 = [mix(0.8, 0.96, low), mix(0.765, 0.66, low), mix(0.7, 0.46, low)];
    const gain = day.up > -0.02 ? mix(0.5, 1, high) : 0.16;
    const lit = Math.max(dusk, low * 0.35);

    const items: Item[] = [
      { part: P.base, at: still }, { part: P.bezel, at: table }, { part: P.ground, at: table, ink: 0.8 },
      { part: P.own, at: table, tint: [1, 0.85, 0, 0.92 * s.own], ink: 1 },
    ];
    // Buses go round with the traffic, whatever the table does.
    const bus = (a: number): Mat4 => pose(Math.sin(a) * (ROAD + LANE * 0.5), 0.021, Math.cos(a) * (ROAD + LANE * 0.5), a + Math.PI / 2, 0, 0, 1.25);
    this.glows.clear();
    const dark = Math.max(night, lit);
    for (const [from, pace] of [[0.4, 0.05], [2.6, 0.046], [4.5, 0.052]]) {
      const a = from + time * pace + turn;
      items.push({ part: P.bus, at: bus(a), ink: 0.8 });
      if (dark > 0.2) {
        const b = a + 0.024, q = ROAD + LANE * 0.5;
        this.glows.add([Math.sin(b) * q, 0.1, Math.cos(b) * q], 0.17, [1, 0.86, 0.5], 0.6 * dark);
      }
    }
    if (dark > 0.05) for (let i = 0; i < 56; i += 1) {
      const a = ((i + 0.5) / 56) * TAU + turn, q = ROAD + LANE;
      this.glows.add([Math.sin(a) * q, 0.23, Math.cos(a) * q], 0.15, [1, 0.8, 0.42], 0.5 * dark);
    }

    this.strokes.clear();
    const at = (p: Vec3) => rotate(p, turn);
    // Fountain: a ring of jets round a tall one
    const pen: [number, number, number, number] = night > 0.5 ? [0.78, 0.92, 1, 0.8] : [0.4, 0.62, 0.72, 0.8];
    for (let i = 0; i < 13; i += 1) {
      const a = (i / 12) * TAU, r = i === 12 ? 0 : 0.26, tall = i === 12 ? 0.34 : 0.2, lean = i === 12 ? 0.02 : -0.13, pts: Vec3[] = [];
      for (let k = 0; k <= 7; k += 1) {
        const q = k / 7, h = tall * (1 + 0.08 * Math.sin(time * 5 + i)) * 4 * q * (1 - q);
        pts.push(at([FOUNTAIN[0] + Math.sin(a) * (r + lean * q), 0.04 + h, FOUNTAIN[2] + Math.cos(a) * (r + lean * q)]));
      }
      this.strokes.add(pts, pen, 1, 0);
    }
    // The way out of town: a line along the real bearing, past the edge of the disc
    if (s.away > 0.01) {
      const u: Vec3 = [Math.sin(s.bearing), 0, -Math.cos(s.bearing)], pts: Vec3[] = [], end = mix(ROAD, AWAY_END, s.away);
      for (let k = 0; k <= 34; k += 1) {
        const q = k / 34, r = mix(0, end, q);
        pts.push(at([u[0] * r, 0.16 + Math.sin(q * Math.PI * 0.62) * 1.25 * s.away, u[2] * r]));
      }
      this.strokes.add(pts, [1, 0.82, 0, 1], 2.2, 0);
      this.strokes.add(pts, [1, 0.95, 0.5, 1], 4.4, 1, 0, 0.9);
    }
    return {
      view, fade, time, night, items, shadow, shift,
      sun: { dir, light: [warm[0] * gain, warm[1] * gain, warm[2] * gain], at: [0, 0, 0], reach: 12.6, deep: 24, soft: 1.6 },
      strokes: this.strokes, glows: this.glows, reach: 0.55, ao: 1.15, line: 0.9, edge: 0.85,
      uniforms: { u_month: clamp(s.month, 0, LAP), u_lit: lit, u_turn: turn },
    };
  }
}
