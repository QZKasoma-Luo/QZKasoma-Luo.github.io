// 4,096 pins on a disc, each with a digit on its head. Their height shows how close they
// are to the drawing. Where each one stands is read straight from the textures of the
// sort, so what you see move is the sort itself.
import { clamp, normalize, pose, smooth } from '../../scene/math';
import type { Mat4 } from '../../scene/math';
import { DEPTH_FS, HEAD, model as paint } from '../kit/shaders';
import { Glows, Strokes } from '../kit/studio';
import type { Chunk, Fade, Item, Passes, Shot, Studio, View } from '../kit/studio';
import { PLATE } from './model';
import type { Model } from './model';
import { COUNT, ROW } from './near';
import { PASSES, PLAN, Sorter } from './sort';
import { SIDE } from './strokes';

export const CHUNK: Chunk = {};
/** Height of a pin nobody is near to, and of one that is the same as the drawing. */
const LOW = 0.34, TALL = 9.4;

const PIN_VS = `${HEAD}
// On the unit circle: cos, sin, then 0 at the foot and 1 at the head, then 1 for the cap
layout(location=0) in vec4 a_at;
uniform highp usampler2D u_before,u_after,u_heights;
uniform highp sampler2D u_places;
uniform mat4 u_vp,u_light;
uniform float u_move,u_vote,u_k,u_own,u_best,u_night;
uniform int u_step,u_first,u_mine;
out vec3 v_w,v_n,v_c,v_o,v_on;
out vec4 v_s;
out float v_k;
flat out int v_m;
flat out ivec2 v_tile;
ivec2 cell(int i){return ivec2(i%${ROW},i/${ROW});}
void main(){
  int p=gl_InstanceID+u_first;
  uint key=texelFetch(u_after,cell(p),0).r;
  int id=int(key&${COUNT - 1}u),from=key==texelFetch(u_before,cell(p),0).r?p:p^(1<<u_step);
  vec4 A=texelFetch(u_places,cell(from),0),B=texelFetch(u_places,cell(p),0);
  float t=smoothstep(0.,1.,u_move),turn=mod(B.x-A.x+9.42478,6.28319)-3.14159,away=from==p?0.:sin(3.14159*t);
  float a=A.x+turn*t,r=mix(A.y,B.y,t),s=mix(A.z,B.z,t);
  float high=float(texelFetch(u_heights,cell(id),0).r)/65535.;
  // The nearest put their hands up, one after the other.
  float place=float(p)/max(u_k,1.),hand=float(p)<u_k-.5?smoothstep(place*.72,place*.72+.28,u_vote):0.;
  bool agree=abs(texelFetch(u_places,cell(id),0).w-u_best)<.5;
  if(u_mine==1){a=0.;r=0.;s=${'0.78'};high=u_own;hand=0.;away=0.;}
  float top=${LOW.toFixed(2)}+${TALL.toFixed(2)}*high+hand*.55+away*.5+(u_mine==1?.7*u_own:0.);
  float foot=mix(0.,top-.3,smoothstep(0.,.25,away));
  vec3 at=vec3(cos(a)*r+a_at.x*s,mix(foot,top,a_at.z),sin(a)*r+a_at.y*s);
  v_w=at;v_s=u_light*vec4(at,1.);
  v_n=a_at.w>.5?vec3(0.,1.,0.):vec3(a_at.x,0.,a_at.y);
  v_o=vec3(a_at.xy,top-at.y);
  v_on=vec3(a_at.w,high,hand);
  v_k=u_mine==1?1.:0.;
  v_tile=u_mine==1?ivec2(-1):cell(id);
  v_m=hand>.04?3:0;
  vec3 plain=mix(vec3(.865,.895,.905),vec3(.975,.98,.975),smoothstep(0.,.36,high));
  if(u_mine==1)plain=vec3(.10,.115,.13);
  v_c=mix(plain,agree?vec3(1.,.925,0.):vec3(1.,.43,.31),smoothstep(0.,.5,hand));
  gl_Position=u_vp*vec4(at,1.);
}`;
/** The cap: the picture of the example, kept upright for whoever looks, and a thin rim. */
const DRESS: Chunk = {
  declare: 'uniform highp sampler2D u_book,u_input;uniform vec2 u_turn;flat in ivec2 v_tile;',
  dress: `
void dress(inout Surf s,inout vec3 n,vec3 view){
  float mine=v_k;
  if(v_on.x>.5){
    float r=length(v_o.xy),w=fwidth(v_o.x)+fwidth(v_o.y);
    vec2 q=vec2(dot(v_o.xy,u_turn),dot(v_o.xy,vec2(-u_turn.y,u_turn.x)))*.5+.5;
    float v=mine>.5?texture(u_input,q).r:textureLod(u_book,(vec2(v_tile)+clamp(q,.03,.97))/${ROW}.,clamp(log2(w*${SIDE / 2}.*.5),0.,2.)).r;
    float ink=smoothstep(.30,.62,v),rim=smoothstep(1.-w*1.5,1.-w*.6,r)*(1.-smoothstep(.16,.5,w));
    vec3 pen=mix(vec3(.012,.015,.018),vec3(.93,.95,.95),mine);
    s.tint=mix(s.tint,pen,max(ink,rim*.55*(1.-mine)));
    float lamp=u_night*(1.-smoothstep(.0,.1,v_on.z));
    s.glow+=vec3(.50,.60,.66)*ink*lamp*(.5+.8*v_on.y);
  }else{
    // Deep between the others it is darker.
    s.tint*=mix(.46,1.,exp(-v_o.z*.6));
    s.lit*=mix(.35,1.,exp(-v_o.z*.5));
  }
}`,
};

export interface State {
  /** The drawing as a picture of 16 × 16, or null before there is one. */
  picture: Uint8Array | null;
  /** 0–78: passes of the sort that are done. */
  pass: number;
  /** 0–1: how far the heights are shown. */
  level: number;
  /** 0–1: the nearest vote. */
  vote: number;
  k: number;
  best: number;
  /** Distances of the highest and of the lowest pin. */
  span: [number, number];
  /** 0–1 for every digit: how much its part of the rim is lit. */
  lit: number[];
  /** How far the heights move towards their goal in this frame. */
  ease: number;
}

export class Show {
  readonly sorter: Sorter;
  readonly passes: Passes;
  private plate;
  private digits;
  private pins;
  private shades;
  private caps: { vao: WebGLVertexArrayObject; count: number }[];
  private strokes = new Strokes(40);
  private glows = new Glows(20);
  private seen: Uint8Array | null = null;
  private state!: State;

  constructor(private studio: Studio, model: Model) {
    const { gl } = studio;
    this.plate = studio.part(model.plate);
    this.digits = model.digits.map((s) => studio.part(s));
    this.sorter = new Sorter(studio, model.examples);
    this.pins = studio.program(PIN_VS, paint(DRESS));
    this.shades = studio.program(PIN_VS, DEPTH_FS.replace('//DECLARE', '').replace('//CUT', 'bool cutaway(){return false;}'));
    // Two versions of a pin: a fine one for the middle, a plain one for all the others
    this.caps = [30, 10].map((n) => {
      const p: number[] = [], at = (i: number, up: number, cap: number) => p.push(Math.cos((i / n) * Math.PI * 2), Math.sin((i / n) * Math.PI * 2), up, cap);
      for (let i = 0; i < n; i += 1) {
        at(i, 0, 0); at(i + 1, 0, 0); at(i + 1, 1, 0);
        at(i, 0, 0); at(i + 1, 1, 0); at(i, 1, 0);
        if (i > 1) { at(0, 1, 1); at(i - 1, 1, 1); at(i, 1, 1); }
        if (i === n - 1) { at(0, 1, 1); at(n - 1, 1, 1); at(n, 1, 1); }
      }
      return { vao: studio.vao(() => studio.attribute(0, new Float32Array(p), 4, gl.FLOAT, false)), count: p.length / 4 };
    });
    this.passes = { under: ({ camera, shot }) => this.draw(camera.vp, camera.eye, shot), shade: (light) => this.cast(light) };
  }

  /** What both the picture and the shadow map need to know about the pins. */
  private setup(u: (name: string) => WebGLUniformLocation | null) {
    const { gl } = this.studio, { sorter, state } = this, pass = Math.min(state.pass, PASSES - 1e-4);
    ([['u_before', sorter.before], ['u_after', sorter.after], ['u_heights', sorter.heights], ['u_places', sorter.places], ['u_book', sorter.book], ['u_input', sorter.input]] as const).forEach(([name, t], i) => {
      const at = u(name);
      if (!at) return;
      gl.activeTexture(gl.TEXTURE0 + 4 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(at, 4 + i);
    });
    gl.uniform1i(u('u_step'), PLAN[sorter.n].step);
    gl.uniform1f(u('u_move'), state.pass >= PASSES ? 1 : pass - Math.floor(pass));
    gl.uniform1f(u('u_vote'), state.vote);
    gl.uniform1f(u('u_k'), state.k);
    gl.uniform1f(u('u_best'), state.best);
    gl.uniform1f(u('u_own'), state.picture ? state.level : 0);
  }
  private all(u: (name: string) => WebGLUniformLocation | null) {
    const { gl } = this.studio, some = 240;
    ([[0, some, 0], [some, COUNT - some, 1]] as const).forEach(([first, n, fine]) => {
      gl.uniform1i(u('u_mine'), 0);
      gl.uniform1i(u('u_first'), first);
      gl.bindVertexArray(this.caps[fine].vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, this.caps[fine].count, n);
    });
    if (!this.state.picture) return;
    gl.uniform1i(u('u_mine'), 1);
    gl.uniform1i(u('u_first'), 0);
    gl.bindVertexArray(this.caps[0].vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, this.caps[0].count, 1);
  }
  private cast(light: Mat4) {
    const { gl } = this.studio, { p, u } = this.shades;
    gl.useProgram(p);
    gl.uniformMatrix4fv(u('u_vp'), false, light);
    gl.uniformMatrix4fv(u('u_light'), false, light);
    this.setup(u);
    this.all(u);
  }
  private draw(vp: Mat4, eye: number[], shot: Shot) {
    const { gl, shadowMap, lightMatrix } = this.studio, { p, u } = this.pins;
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, shadowMap);
    gl.uniform1i(u('u_shadow'), 0);
    gl.uniformMatrix4fv(u('u_vp'), false, vp);
    gl.uniformMatrix4fv(u('u_light'), false, lightMatrix);
    gl.uniform3fv(u('u_sun'), normalize(shot.sun.dir));
    gl.uniform3fv(u('u_sunlight'), shot.sun.light);
    gl.uniform3fv(u('u_eye'), eye);
    gl.uniform1f(u('u_soft'), shot.sun.soft ?? 2);
    gl.uniform1f(u('u_night'), shot.night);
    gl.uniform1f(u('u_time'), shot.time);
    gl.uniform1f(u('u_clip'), 0);
    gl.uniform4f(u('u_tint'), 0, 0, 0, 0);
    gl.uniform2f(u('u_turn'), Math.cos(shot.view.yaw), -Math.sin(shot.view.yaw));
    this.setup(u);
    this.all(u);
  }

  frame(state: State, time: number, night: number, view: View, fade: Fade, shadow: boolean, shift = 0.5): Shot {
    const { sorter } = this;
    this.state = state;
    if (state.picture !== this.seen || sorter.n < 0) {
      if (state.picture) sorter.measure(state.picture);
      else sorter.measure(new Uint8Array(SIDE * SIDE));
      this.seen = state.picture;
    }
    sorter.at(Math.min(PASSES - 1, Math.floor(state.pass)));
    sorter.rise(state.span, state.picture ? state.level : 0, state.ease);
    // The digits on the rim say where the examples start. Once they are on their way the rim has nothing to say.
    const apart = 1 - smooth(0, 1.5, state.pass), items: Item[] = [{ part: this.plate, at: pose(0, 0, 0) }];
    this.digits.forEach((part, v) => {
      const a = ((v + 0.5) / 10) * Math.PI * 2 - Math.PI / 2, lit = clamp(state.lit[v] ?? 0) * apart, pen = night ? [0.62, 0.7, 0.75] : [0.1, 0.12, 0.14], rest = night ? [0.26, 0.31, 0.35] : [0.76, 0.79, 0.8];
      const c = [0, 1, 2].map((i) => rest[i] + (pen[i] - rest[i]) * apart), hot = [1, 0.72, 0];
      items.push({ part, at: pose(Math.cos(a) * PLATE.ring, 0, Math.sin(a) * PLATE.ring, view.yaw, 0, 0, 1 + 0.25 * lit), tint: [c[0] + (hot[0] - c[0]) * lit, c[1] + (hot[1] - c[1]) * lit, c[2] + (hot[2] - c[2]) * lit, 1], ink: 0.5, shade: false });
    });
    const sun = night ? 0.24 : 1;
    return {
      view, fade, time, night, items, shadow, shift, strokes: this.strokes.clear(), glows: this.glows.clear(),
      sun: { dir: normalize([-0.5, 1, 0.42]), light: [sun, sun * 0.965, sun * 0.89], at: [0, 2, 0], reach: 21, deep: 44, soft: 1.8 },
      reach: 0.8, ao: 0.9, line: night ? 0.4 : 0.6, edge: 0.85,
    };
  }
}
