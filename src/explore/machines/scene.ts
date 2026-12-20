// The exhibit room: a dark stage with a plate that works like a lift. One exhibit
// stands on it at a time; the next one comes up through the plate.
import type { Sheet } from '../../scene/draft';
import { TAU, apply, mix, multiply, pose, smooth } from '../../scene/math';
import type { Mat4, Vec3 } from '../../scene/math';
import { pack, picture } from '../kit/atlas';
import { INK, M, Pen } from '../kit/pen';
import { HEAD, MODEL_VS, SKY } from '../kit/shaders';
import { Glows, OPEN, Strokes } from '../kit/studio';
import type { Chunk, Item, Part, Pass, Shot, Studio, View } from '../kit/studio';
import { EXHIBITS, ORDER } from './exhibits';
import type { Exhibit, Stand, State } from './rig';
import { SILICON, TIMBER, hash } from './skins';

export const START: State = { apart: 0, value: -1, time: 0, turn: 0 };
/** Radius of the plate. */
const PLATE = 4.35;
/** How far an exhibit sinks. */
const DROP = 8;
/** Pictures an exhibit can have. */
const ROOM = 12;

export const CHUNK: Chunk = {
  studio: true,
  declare: `${picture(ROOM)}
uniform float u_mode,u_a,u_b,u_c,u_d,u_floor,u_base;
uniform vec3 u_nose;
${hash}float plane(){return mix(-3.6,3.4,u_a);}
bool ghost(vec3 w){return u_mode<.5&&u_a<.999&&w.y>u_base&&dot(w,u_nose)>plane();}`,
  // Logs end with the machine. Their bark (dark) goes no further than the ring, with a torn edge.
  cut: `
bool cutaway(){
  if(v_w.y<u_floor||ghost(v_w))return true;
  if(v_m!=23||u_mode!=1.)return false;
  float z=dot(v_w,u_nose);
  return abs(z)>u_b+.004||(v_c.b<.3&&z>.34+.16*(h1(floor(atan(v_o.y,v_o.x)*9.)+floor(v_o.z*3.))-.5));
}`,
  inkcut: 'float thin(){return v_w.y<u_floor?0.:ghost(v_w)?3.4:1.;}',
  inkpen: 'vec3 pen(vec3 c){return ghost(v_w)?mix(vec3(1.,.9,.1),vec3(.62,.8,.9),smoothstep(0.,.5,dot(v_w,u_nose)-plane())):c;}',
  dress: `
${TIMBER}${SILICON}void dress(inout Surf s,inout vec3 n,vec3 view){
  if(v_m==21&&v_c.b<.2){
    vec4 p=picture(v_c.rg,int(v_c.b*255.+.5));
    if(p.a<.5)discard;
    s.tint=pow(p.rgb,vec3(2.2));s.rough=.62;s.coat=0.;
  }
  else if(v_m==15){s.glow=pow(v_c,vec3(2.2))*2.4;}
  else if(v_m==0){s.tint*=.94+.1*vn(v_o.xy*26.+v_o.z*19.);}
  else if(v_m==9){s.tint*=.9+.2*vn(v_o.xy*40.+v_o.z*31.);}
  else if(v_m==10){s.rough+=.12*(vn(vec2(v_o.y*60.+v_o.x*3.,v_o.z*4.))-.5);}
  else if(v_m==23&&u_mode==1.)timber(s,n);
  else if(v_m==23)silicon(s,n,u_a);
  else if(v_m==13&&u_mode==3.){
    vec2 q=v_c.rg,k=abs((q-.5)*vec2(3.16,6.76))-vec2(1.1,2.9);
    if(length(max(k,0.))>.48)discard;
    // The lock shuts from the top; a thin bar counts down to it.
    float shut=step(1.-u_b,q.y),bar=step(.982,q.y)*step(q.x,1.-u_a*2.)*(1.-u_b);
    vec3 c=mix(picture(q,0).rgb,picture(q,1).rgb,shut);
    c=mix(c,vec3(1.,.72,0.),max(bar,smoothstep(.012,.0,abs(q.y-1.+u_b))*step(.01,u_b)*step(u_b,.99)));
    s.tint=vec3(.004);s.glow=pow(c,vec3(2.2))*.62;s.rough=.2;s.coat=.6;
  }
  if(u_mode<.5&&u_a<.999&&v_w.y>u_base)s.glow+=vec3(1.,.8,.02)*smoothstep(.05,0.,abs(dot(v_w,u_nose)-plane()))*2.;
}`,
};

const GLASS_FS = `${HEAD}
in vec3 v_w,v_n,v_c,v_o,v_on;in vec4 v_s;in float v_k;flat in int v_m;
uniform vec3 u_eye,u_sun;
uniform float u_time,u_night;
out vec4 o;
${CHUNK.declare}
${SKY}
uniform float u_twin;
void main(){
  if(v_w.y<u_floor||ghost(v_w)!=(u_twin>.5))discard;
  vec3 view=normalize(u_eye-v_w),n=normalize(v_n);
  if(dot(n,view)<0.)n=-n;
  float nv=max(dot(n,view),0.),f=.045+.955*pow(1.-nv,4.);
  if(u_twin>.5){
    // The software's idea of the vehicle: a light shell with scan lines
    float line=.7+.3*smoothstep(.2,.5,abs(fract(v_w.y*9.-u_time*.4)-.5)),g=(.035+.5*pow(1.-nv,2.2))*line;
    o=vec4(vec3(.34,.62,.78)*g,g*.35);
    return;
  }
  vec3 tint=pow(v_c,vec3(2.2)),h=normalize(view+u_sun);
  vec3 c=env(reflect(-view,n),.02)*f*1.5+tint*(.02+.10*pow(1.-nv,2.))+vec3(2.)*pow(max(dot(n,h),0.),900.);
  float a=clamp(f*.8+.05,0.,1.);
  // Clear glass adds nothing where it mirrors nothing.
  c=max(pow(film(c),vec3(1./2.2))-.17,0.)*(u_mode==3.?.42:1.2);
  o=vec4(c,max(a,max(c.r,max(c.g,c.b))));
}`;

function plate(): Sheet {
  const d = new Pen(), r = PLATE;
  d.turn([[0, 0], [r - 0.62, 0], [r - 0.6, -0.02], [r - 0.56, -0.02], [r - 0.54, 0], [r - 0.06, 0], [r, -0.06], [r, -0.2], [r - 0.08, -0.26], [0, -0.26]].reverse() as [number, number][], [0x22282f, 0x22282f, 0x343d46, 0x3d4751, 0x2b333b, 0x14181c, 0x14181c, 0x14181c, 0x262d34], { n: 120, mat: M.paint, edge: false });
  for (let i = 0; i < 72; i += 1) {
    const a = (i / 72) * TAU, long = i % 6 === 0, w = long ? 0.034 : 0.016, q = r - 0.12, p = q - (long ? 0.28 : 0.15), c = Math.cos(a), s = Math.sin(a);
    d.quad([s * p - c * w, 0.004, c * p + s * w], [s * q - c * w, 0.004, c * q + s * w], [s * q + c * w, 0.004, c * q - s * w], [s * p + c * w, 0.004, c * p - s * w], i === 0 ? INK.yellow : long ? 0xaab6be : 0x6d7983, i === 0 ? M.signal : M.clay);
  }
  return d.finish();
}

interface Loaded { rig: Exhibit; parts: Record<string, Part>; sheet: WebGLTexture; at: Float32Array; mode: number }

export class Show {
  private glows = new Glows(300);
  private strokes = new Strokes(900);
  private plate: Part;
  private glass;
  private see: { part: Part; at: Mat4 }[] = [];
  private body: Item[] = [];
  private placed = new Map<string, Mat4>();
  private store = new Map<string, Loaded>();
  private blank: WebGLTexture;
  now: Loaded | null = null;
  /** Leave the plate out: for the small prints on the keys. */
  bare = false;

  constructor(private studio: Studio) {
    this.plate = studio.part(plate());
    this.glass = studio.program(MODEL_VS, GLASS_FS);
    const c = document.createElement('canvas');
    c.width = c.height = 4;
    this.blank = studio.picture(c);
    studio.textures.set('u_sheet', this.blank);
  }
  has(id: string) {
    return this.store.has(id);
  }
  /** Take the drafted parts of an exhibit in. */
  async load(id: string, sheets: Record<string, Sheet>) {
    const rig = EXHIBITS[id], drawn = rig.pictures?.length ? await pack(rig.pictures, ROOM) : null;
    const sheet = drawn ? this.studio.picture(drawn.sheet, { mip: true }) : this.blank, at = drawn?.at ?? new Float32Array(ROOM * 4);
    this.store.set(id, { rig, parts: Object.fromEntries(Object.entries(sheets).map(([k, v]) => [k, this.studio.part(v)])), sheet, at, mode: ORDER.indexOf(id) });
  }
  choose(id: string) {
    this.now = this.store.get(id) ?? null;
    this.studio.textures.set('u_sheet', this.now?.sheet ?? this.blank);
  }

  /** A point on a part, in the world. */
  spot(key: string, p: Vec3): Vec3 {
    const m = this.placed.get(key);
    return m ? apply(m, p) : [0, 0, 0];
  }

  /** `yaw` turns the exhibit, `lift` raises it out of the plate (0–1). */
  frame(s: State, yaw: number, lift: number, floor: number, view: View, shadow: boolean, shift = 0.4): Shot {
    const it = this.now!, rig = it.rig, state = { ...s, value: s.value < 0 ? rig.value : s.value };
    const table = pose(0, floor, 0, yaw), body = pose(0, floor - rig.floor - (1 - lift) * DROP, 0, yaw);
    const items: Item[] = [{ part: this.plate, at: table, ink: 0, hidden: this.bare }];
    this.see = [];
    this.placed.clear();
    const add = (t: Stand) => {
      const at = multiply(body, t.at);
      this.placed.set(t.key ?? t.part, at);
      if (t.glass) this.see.push({ part: it.parts[t.part], at });
      else items.push({ part: it.parts[t.part], at, tint: t.tint, ink: t.ink, shade: t.shade, hidden: t.hidden });
    };
    if (lift > 0.01) rig.stand(state).forEach(add);
    this.body = items.slice(1);
    this.glows.clear();
    this.strokes.clear();
    if (lift > 0.98) rig.light?.(state, (k, p) => this.spot(k, p), this.glows, this.strokes);
    return {
      view, fade: OPEN, time: s.time, night: 0, items, shadow, shift,
      sun: { dir: [-0.42, 1, 0.62], light: [1.02, 0.98, 0.92], at: [0, 0.4, 0], reach: 5.4 + 3.4 * s.apart, deep: 16, soft: 2.6 },
      strokes: this.strokes, glows: this.glows, ao: 0.9, reach: 1, line: 0.35, edge: 0.55, pen: 0,
      uniforms: { u_mode: it.mode, u_floor: lift < 0.999 ? floor : -99, u_base: floor + 0.004, u_nose: [Math.sin(yaw), 0, Math.cos(yaw)], u_at: it.at, u_a: 0, u_b: 0, u_c: 0, u_d: 0, ...rig.values?.(state) },
    };
  }

  /** Glass goes last, over everything behind it. */
  readonly passes: { over: Pass } = {
    over: ({ camera, shot }) => {
      const it = shot.uniforms!, twin = it.u_mode === 0 && (it.u_a as number) < 0.999;
      if (!this.see.length && !twin) return;
      const { gl } = this.studio, { p, u } = this.glass;
      gl.useProgram(p);
      gl.depthMask(false);
      gl.uniformMatrix4fv(u('u_vp'), false, camera.vp);
      gl.uniform3fv(u('u_eye'), camera.eye);
      const d = shot.sun.dir, l = Math.hypot(...d);
      gl.uniform3f(u('u_sun'), d[0] / l, d[1] / l, d[2] / l);
      for (const k of ['u_mode', 'u_a', 'u_floor', 'u_base'] as const) gl.uniform1f(u(k), it[k] as number);
      gl.uniform3fv(u('u_nose'), it.u_nose as number[]);
      gl.uniform1f(u('u_time'), shot.time);
      const draw = (list: { part: Part; at: Mat4; hidden?: boolean }[], ghost: number) => {
        gl.uniform1f(u('u_twin'), ghost);
        for (const g of list) {
          if (g.hidden) continue;
          gl.uniformMatrix4fv(u('u_model'), false, g.at);
          this.studio.draw(g.part.solid);
        }
      };
      draw(this.see, 0);
      if (twin) draw([...this.body, ...this.see], 1);
      gl.depthMask(true);
    },
  };
}
/** How wide the view gets while the exhibit is apart, and what it looks at. */
export function aim(rig: Exhibit, apart: number): { k: number; target: Vec3; yaw: number; pitch: number } {
  const t = smooth(0, 1, apart), a = rig.centre ?? [0, 0, 0], b = rig.middle ?? a, [yaw, pitch] = rig.turned ?? [rig.yaw, rig.pitch];
  return { k: 1 + (rig.spread - 1) * t, target: [0, 1, 2].map((i) => mix(a[i], b[i], t)) as Vec3, yaw: mix(rig.yaw, yaw, t), pitch: mix(rig.pitch, pitch, t) };
}
