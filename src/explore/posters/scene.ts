// A fly loft for posters. Nine sheets hang in a line on tubes and wires. The paper is
// bent in the vertex shader, the inks are printed in the fragment shader from the plates
// that plates.ts draws, and they can be pulled off the paper, one film for each ink.
import { Spring, clamp, mix, multiply, normalize, pose, smooth } from '../../scene/math';
import type { Mat4, Vec3 } from '../../scene/math';
import { DEPTH_FS, HEAD, model as paint } from '../kit/shaders';
import { Glows, Strokes } from '../kit/studio';
import type { Camera, Chunk, Fade, Item, Part, Passes, Shot, Studio, View } from '../kit/studio';
import { POSTERS } from './art';
import { Paper, SHEET, place, turnOf } from './hang';
import type { Model } from './model';
import { H, Plates, W } from './plates';
import type { Poster } from './plates';

export const CHUNK: Chunk = {};
export const N = POSTERS.length;
/** Where every poster's own slider stands at first. */
export const FIRST: Record<string, number> = { liuxi: 0.45, span: 0.42, near: 0.35, flood: 0.45, stop: 0.5, coast: 0.3, ring: 1198 / 1933, find: 0.8, pigy: 0.6 };
/** Width of a plate in pixels: in the line, and in front. */
export const SMALL = 520, LARGE = 1040;
/** How far apart the films hang. */
const GAP = 1.75;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** Paper on two clips: a constant curve, one side ahead of the other, a curl at the foot. */
const SHEET_VS = `${HEAD}
layout(location=0) in vec2 a_uv;
uniform mat4 u_vp,u_model,u_light;
uniform vec4 u_bend;
uniform float u_time,u_stir;
out vec3 v_w,v_n,v_c,v_o,v_on;
out vec4 v_s;
out float v_k;
flat out int v_m;
vec3 sheet(vec2 q){
  float s=q.y*${SHEET.h.toFixed(1)},x=(q.x-.5)*${SHEET.w.toFixed(1)},side=q.x*2.-1.;
  // Clips hold the paper flat at the top; further down one side may run ahead.
  float a=u_bend.x+u_bend.z*side*smoothstep(0.,.5,q.y),b=u_bend.y+u_bend.z*side*.9;
  b=abs(b)<1e-3?1e-3:b;
  float r=s/b,e=a+b*q.y*1.;
  r=${SHEET.h.toFixed(1)}/b;
  vec3 p=vec3(x,-r*(sin(e)-sin(a)),r*(cos(a)-cos(e)));
  float low=q.y*q.y;
  // Bow between the clips, curl of the free corners, a slow ripple
  p.z+=.05*(1.-side*side)*smoothstep(.0,.3,q.y)*(1.-q.y*.6)+u_bend.w*low*low*(.16+.2*side*side);
  p.z+=u_stir*low*(.030*sin(q.y*9.-u_time*2.1+side*1.2)+.022*sin(q.y*5.+side*2.6-u_time*1.3));
  p.y+=.012*low*low*side*side;
  return p;
}
void main(){
  vec2 q=a_uv,e=vec2(.006,0.);
  vec3 p=sheet(q),dx=sheet(q+e.xy)-sheet(q-e.xy),dy=sheet(q+e.yx)-sheet(q-e.yx);
  vec3 n=normalize(cross(dy,dx));
  vec4 w=u_model*vec4(p,1.);
  v_w=w.xyz;v_n=mat3(u_model)*n;v_c=vec3(1.);v_o=vec3(q,p.z);v_on=n;v_s=u_light*w;v_k=0.;v_m=23;
  gl_Position=u_vp*w;
}`;

const INKS = `
uniform highp sampler2D u_plates;
uniform vec3 u_paper;
uniform vec4 u_ink[3];
uniform vec3 u_on;
uniform vec2 u_slip[3];
float lay(vec2 q,int i){return texture(u_plates,q+u_slip[i])[i]*u_on[i];}
`;
/** Light on paper. The colours of a print stay what they are, in both themes. */
const LIGHT = `
uniform vec3 u_lamp;
vec3 lux(vec3 n,float lit,vec3 w){
  vec3 day=mix(vec3(.47,.50,.545),vec3(1.06,1.035,1.),clamp(lit*1.16,0.,1.));
  vec2 d=(w.xy-u_lamp.xy)/vec2(7.5,9.);
  float pool=exp(-dot(d,d)*1.1)*exp(min(0.,w.z)*.085);
  vec3 dark=vec3(.085,.098,.118)+vec3(1.36,1.31,1.22)*lit*pool;
  return mix(day,dark,u_night);
}`;

const PRINT: Chunk = {
  declare: `${INKS}${LIGHT}vec3 g_c,g_v;float g_back;`,
  dress: `
void dress(inout Surf s,inout vec3 n,vec3 view){
  vec2 q=v_o.xy;
  vec3 c=u_paper;
  // Ink never lies quite evenly, and it never covers the last fibre.
  float cloud=vn(q*vec2(7.,10.))*.6+vn(q*vec2(31.,43.))*.4,grain=h21(floor(q*vec2(900.,1260.)));
  for(int i=0;i<3;i++){
    float a=lay(q,i)*(1.-.06*cloud-.07*grain);
    c=mix(c,mix(c*u_ink[i].rgb,u_ink[i].rgb,u_ink[i].a),a);
  }
  g_back=gl_FrontFacing?0.:1.;
  // The back: bare paper, with a trace of the print
  c=mix(c,mix(u_paper,vec3(.95,.945,.92),.82)*mix(1.,.985,cloud)*mix(vec3(1.),c,.07),g_back);
  c*=1.+.016*(grain-.5);
  g_c=pow(c,vec3(2.2));g_v=view;
}`,
  air: `
vec3 air(vec3 c,vec3 n,float lit){
  vec3 r=reflect(-g_v,n);
  // A soft box to the left and a window far on the right: they slide over the sheet as it moves.
  float gloss=smoothstep(.72,.995,dot(r,normalize(vec3(-.36,.36,.86))))*.016+smoothstep(.955,.999,dot(r,normalize(vec3(-.12,.30,.95))))*.05+smoothstep(.95,.999,dot(r,normalize(vec3(.86,.02,.51))))*.035;
  float nv=max(dot(n,g_v),0.);
  return g_c*lux(n,lit,v_w)+vec3(1.,.985,.95)*(gloss*mix(1.,.55,u_night)*(.2+.8*smoothstep(0.,.5,lit))+.08*pow(1.-nv,5.))*(1.-.7*g_back);
}`,
};

/** A clear film with one ink on it, laid over what is already on the canvas. */
const FILM_FS = `${HEAD}
in vec3 v_w,v_n,v_c,v_o,v_on;in vec4 v_s;in float v_k;flat in int v_m;
uniform vec3 u_sun,u_eye;
uniform float u_night,u_soft,u_out;
uniform int u_which;
uniform highp sampler2D u_behind;
uniform highp sampler2DShadow u_shadow;
out vec4 o;
${INKS}${LIGHT}
float sun(vec3 n){
  vec3 q=v_s.xyz/v_s.w*.5+.5;
  if(q.x<0.||q.y<0.||q.x>1.||q.y>1.||q.z>1.)return 1.;
  vec2 t=u_soft/vec2(textureSize(u_shadow,0));
  float s=0.,a=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  for(int i=0;i<10;i++){float r=sqrt((float(i)+.5)/10.),g=a+float(i)*2.39996;s+=texture(u_shadow,vec3(q.xy+t*r*vec2(cos(g),sin(g)),q.z-.0016));}
  return s*.1;
}
void main(){
  vec3 view=normalize(u_eye-v_w),n=normalize(v_n);
  if(dot(n,view)<0.)n=-n;
  float lit=max(dot(n,u_sun),0.)*sun(n),a=lay(v_o.xy,u_which)*.985;
  vec3 L=lux(n,lit,v_w),ink=u_ink[u_which].rgb,r=reflect(-view,n);
  vec4 d=texelFetch(u_behind,ivec2(gl_FragCoord.xy),0);
  // Where nothing lies behind the film the ink stands on white.
  vec3 base=mix(vec3(1.),d.rgb/max(d.a,.01),d.a);
  vec3 c=pow(pow(mix(base*ink,ink,u_ink[u_which].a),vec3(2.2))*mix(vec3(1.),L,u_out),vec3(1./2.2));
  // The film itself: a veil, brighter where it mirrors the soft box, with a fine rim
  float nv=max(dot(n,view),0.),gloss=smoothstep(.4,.97,dot(r,normalize(vec3(-.62,.42,.66))))*.16+smoothstep(.84,.99,dot(r,normalize(vec3(.74,.1,.66))))*.10+.3*pow(1.-nv,4.);
  vec2 f=min(v_o.xy,1.-v_o.xy)*vec2(${SHEET.w.toFixed(1)},${SHEET.h.toFixed(1)});
  float rim=1.-smoothstep(.0,.035,min(f.x,f.y)),k=clamp((mix(.13,.05,u_night)+gloss+rim*.35)*u_out,0.,.85);
  vec3 skin=mix(vec3(.66,.75,.80),vec3(1.),clamp(gloss*4.,0.,1.))*mix(1.,.7,u_night);
  vec4 p=vec4(mix(d.rgb,c,a),mix(d.a,1.,a));
  o=vec4(mix(p.rgb,skin,k*(1.-a*.55)),mix(p.a,1.,k*(1.-a*.55)));
}`;

/** Shadow on the floor by day, light by night, printed in dots. */
const FLOOR_VS = `${HEAD}
uniform mat4 u_vp,u_light;uniform vec4 u_area;
out vec3 v_w;out vec4 v_s;
void main(){
  vec2 q=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1));
  v_w=vec3(mix(u_area.x,u_area.y,q.x),${SHEET.floor.toFixed(2)},mix(u_area.z,u_area.w,q.y));
  v_s=u_light*vec4(v_w,1.);gl_Position=u_vp*vec4(v_w,1.);
}`;
const FLOOR_FS = `${HEAD}
in vec3 v_w;in vec4 v_s;
uniform highp sampler2DShadow u_shadow;
uniform float u_night,u_px;
uniform vec3 u_lamp;
out vec4 o;
void main(){
  vec3 q=v_s.xyz/v_s.w*.5+.5;
  float s=0.;vec2 t=9./vec2(textureSize(u_shadow,0));
  for(int i=0;i<16;i++){float r=sqrt((float(i)+.5)/16.),g=float(i)*2.39996;s+=texture(u_shadow,vec3(q.xy+t*r*vec2(cos(g),sin(g)),q.z-.001));}
  s/=16.;
  vec2 e=min(q.xy,1.-q.xy);
  s=mix(1.,s,smoothstep(0.,.06,min(e.x,e.y)));
  float far=smoothstep(-25.,-9.,v_w.z)*smoothstep(5.5,1.5,v_w.z);
  vec2 d=(v_w.xz-vec2(u_lamp.x+1.2,-2.))/vec2(6.2,4.4);
  float k=mix((1.-s)*.62,s*max(0.,exp(-dot(d,d)*1.5)-.06)*.6,u_night)*far;
  vec2 c=mat2(.7071,-.7071,.7071,.7071)*gl_FragCoord.xy/(u_px*mix(4.6,6.,u_night));
  float r=length(fract(c)-.5),m=smoothstep(r-.09,r+.09,sqrt(k)*.74-.06);
  vec3 ink=mix(vec3(.10,.12,.14),vec3(.40,.47,.52),u_night);
  o=vec4(ink,1.)*m*mix(.8,.62,u_night);
}`;

export interface State {
  /** How far the line has moved: a whole number puts that poster in front. */
  at: number;
  /** Each poster's own slider, 0–1. */
  values: number[];
  /** 0–1: the inks of the front poster are off the paper. */
  apart: number;
}
export const START: State = { at: 0, values: POSTERS.map((p) => FIRST[p.id]), apart: 0 };

interface Sheet { poster: Poster; i: number; paper: Paper; picture: WebGLTexture; size: number; ready: boolean; inks: Float32Array }
type Uniforms = (name: string) => WebGLUniformLocation | null;

export class Show {
  readonly sheets: Sheet[];
  readonly passes: Passes;
  private parts: { bar: Part; clips: Part; chosen: Part };
  private grid: { vao: WebGLVertexArrayObject; count: number };
  private front;
  private shades;
  private films;
  private floor;
  private plates: Plates;
  private strokes = new Strokes(4);
  private glows = new Glows(4);
  private list: { s: Sheet; q: number; at: Mat4 }[] = [];
  private behind: { w: number; h: number; buffer: WebGLFramebuffer; color: WebGLTexture } | null = null;
  private time = 0;
  private state: State = START;
  private main = 0;

  constructor(private studio: Studio, model: Model) {
    const { gl } = studio;
    this.parts = { bar: studio.part(model.bar), clips: studio.part(model.clips), chosen: studio.part(model.chosen) };
    // A sheet is a grid of 18 × 30.
    const p: number[] = [], nx = 18, ny = 30;
    for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) p.push((i + a) / nx, (j + b) / ny);
    this.grid = { vao: studio.vao(() => studio.attribute(0, new Float32Array(p), 2, gl.FLOAT, false)), count: p.length / 2 };
    this.front = studio.program(SHEET_VS, paint(PRINT));
    // Ink on a film throws a shadow, the film does not.
    this.shades = studio.program(SHEET_VS, DEPTH_FS.replace('//DECLARE', `uniform int u_which;${INKS}`).replace('//CUT', 'bool cutaway(){return u_which>=0&&lay(v_o.xy,u_which)<mix(.9,.45,u_ink[u_which].a);}'));
    this.films = studio.program(SHEET_VS, FILM_FS);
    this.floor = studio.program(FLOOR_VS, FLOOR_FS);
    const canvas = document.createElement('canvas');
    canvas.width = LARGE;
    canvas.height = (LARGE * H) / W;
    this.plates = new Plates(canvas.getContext('2d', { alpha: false })!);
    this.sheets = POSTERS.map((poster, i) => ({ poster, i, paper: new Paper(), picture: this.blank(), size: 0, ready: false, inks: new Float32Array(12) }));
    for (const s of this.sheets) s.poster.inks.forEach((k, i) => s.inks.set([...rgb(k.color), k.cover], i * 4));
    this.passes = { under: ({ camera, shot }) => this.draw(camera, shot), over: ({ camera, shot, px }) => this.over(camera, shot, px), shade: (light) => this.cast(light) };
  }

  /** What moves the line. */
  static line(at: number) {
    return new Spring(at, 0.62, 0.92);
  }

  /** An empty set of plates: the sheet stays blank until its picture is there. */
  private blank() {
    const { gl } = this.studio, t = gl.createTexture()!, sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number));
    gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  }

  /** Draw the plates of one poster and send them to its sheet. */
  ink(i: number, value: number, time: number, size: number) {
    const s = this.sheets[i], { gl } = this.studio, { g } = this.plates, high = Math.round((size * H) / W);
    if (g.canvas.width !== size || g.canvas.height !== high) {
      g.canvas.width = size;
      g.canvas.height = high;
    }
    this.plates.begin(size);
    s.poster.draw(this.plates, clamp(value), time);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, s.picture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, g.canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    s.size = size;
    s.ready = true;
  }

  /** Uniforms every picture of a sheet needs, whoever asks. */
  private sheet(u: Uniforms, { s, at }: { s: Sheet; at: Mat4 }, on: [number, number, number], slip: number, curl = 1) {
    const { gl } = this.studio, { paper, poster } = s;
    gl.activeTexture(gl.TEXTURE0 + 4);
    gl.bindTexture(gl.TEXTURE_2D, s.picture);
    gl.uniform1i(u('u_plates'), 4);
    gl.uniformMatrix4fv(u('u_model'), false, at);
    gl.uniform4f(u('u_bend'), paper.swing, paper.bend + 0.035 * curl, paper.twist, (0.75 + 0.5 * Math.sin(s.i * 2.4)) * curl);
    gl.uniform3fv(u('u_paper'), rgb(poster.paper));
    gl.uniform4fv(u('u_ink[0]'), s.inks);
    gl.uniform3fv(u('u_on'), on);
    // No two plates ever sat exactly on top of each other.
    const a = s.i * 1.9 + 0.6, k = slip / W;
    gl.uniform2fv(u('u_slip[0]'), [Math.cos(a) * k, Math.sin(a) * k * 0.7, -Math.cos(a) * k * 0.4, -Math.sin(a) * k * 0.4, 0, 0]);
    gl.bindVertexArray(this.grid.vao);
  }
  /** Film `n` of the front sheet, off the paper by the state's `apart`. */
  film(n: number): Mat4 {
    const k = smooth(0, 1, this.state.apart);
    return multiply(this.home(), pose(0.16 * (n + 1) * k, 0, GAP * (n + 1) * k + 0.004 * (n + 1), 0.03 * (n + 1) * k));
  }
  private split() {
    return this.state.apart > 0.0015;
  }
  private cast(light: Mat4) {
    const { gl } = this.studio, { p, u } = this.shades;
    gl.useProgram(p);
    gl.uniformMatrix4fv(u('u_vp'), false, light);
    gl.uniformMatrix4fv(u('u_light'), false, light);
    gl.uniform1f(u('u_time'), this.time);
    gl.uniform1f(u('u_stir'), 1);
    gl.uniform1i(u('u_which'), -1);
    for (const e of this.list) {
      this.sheet(u, e, [1, 1, 1], 0);
      gl.drawArrays(gl.TRIANGLES, 0, this.grid.count);
    }
    if (!this.split()) return;
    const s = this.sheets[this.main];
    s.poster.inks.forEach((_, n) => {
      this.sheet(u, { s, at: this.film(n) }, [1, 1, 1], 0, 0.4);
      gl.uniform1i(u('u_which'), n);
      gl.drawArrays(gl.TRIANGLES, 0, this.grid.count);
    });
  }
  private light(u: Uniforms, camera: Camera, shot: Shot) {
    const { gl, shadowMap, lightMatrix } = this.studio;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, shadowMap);
    gl.uniform1i(u('u_shadow'), 0);
    gl.uniformMatrix4fv(u('u_vp'), false, camera.vp);
    gl.uniformMatrix4fv(u('u_light'), false, lightMatrix);
    gl.uniform3fv(u('u_sun'), normalize(shot.sun.dir));
    gl.uniform3fv(u('u_sunlight'), shot.sun.light);
    gl.uniform3fv(u('u_eye'), camera.eye);
    gl.uniform1f(u('u_soft'), shot.sun.soft ?? 2);
    gl.uniform1f(u('u_night'), shot.night);
    gl.uniform1f(u('u_time'), shot.time);
    gl.uniform1f(u('u_stir'), 1);
    gl.uniform3f(u('u_lamp'), 0.2, 0.3, 0);
  }
  private draw(camera: Camera, shot: Shot) {
    const { gl } = this.studio, { p, u } = this.front, apart = this.split();
    gl.useProgram(p);
    this.light(u, camera, shot);
    gl.uniform1f(u('u_clip'), 0);
    gl.uniform4f(u('u_tint'), 0, 0, 0, 0);
    for (const e of this.list) {
      const on = apart && e.s.i === this.main ? 0 : 1;
      this.sheet(u, e, [on, on, on], 0.55);
      gl.drawArrays(gl.TRIANGLES, 0, this.grid.count);
    }
  }
  private over(camera: Camera, shot: Shot, px: number) {
    const { gl, shadowMap, lightMatrix, empty } = this.studio;
    {
      const { p, u } = this.floor;
      gl.useProgram(p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, shadowMap);
      gl.uniform1i(u('u_shadow'), 0);
      gl.uniformMatrix4fv(u('u_vp'), false, camera.vp);
      gl.uniformMatrix4fv(u('u_light'), false, lightMatrix);
      gl.uniform4f(u('u_area'), -14, 22, -26, 6);
      gl.uniform1f(u('u_night'), shot.night);
      gl.uniform1f(u('u_px'), px);
      gl.uniform3f(u('u_lamp'), 0.2, 0.3, 0);
      gl.bindVertexArray(empty);
      gl.depthMask(false);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.depthMask(true);
    }
    if (!this.split()) return;
    // Each ink is laid over a copy of what is there so far: ink on ink darkens, light does not add up.
    const { p, u } = this.films, s = this.sheets[this.main], target = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING) as WebGLFramebuffer;
    gl.disable(gl.BLEND);
    s.poster.inks.forEach((_, n) => {
      const copy = this.copy(target);
      gl.useProgram(p);
      this.light(u, camera, shot);
      gl.activeTexture(gl.TEXTURE0 + 5);
      gl.bindTexture(gl.TEXTURE_2D, copy);
      gl.uniform1i(u('u_behind'), 5);
      gl.uniform1i(u('u_which'), n);
      gl.uniform1f(u('u_out'), smooth(0, 0.12, this.state.apart));
      this.sheet(u, { s, at: this.film(n) }, [1, 1, 1], 0.55, mix(1, 0.4, smooth(0, 0.6, this.state.apart)));
      gl.drawArrays(gl.TRIANGLES, 0, this.grid.count);
    });
    gl.enable(gl.BLEND);
  }
  /** The picture so far, without its samples, as a texture. */
  private copy(target: WebGLFramebuffer) {
    const { gl, texture } = this.studio, [w, h] = this.studio.size;
    if (!this.behind || this.behind.w !== w || this.behind.h !== h) {
      if (this.behind) {
        gl.deleteTexture(this.behind.color);
        gl.deleteFramebuffer(this.behind.buffer);
      }
      gl.activeTexture(gl.TEXTURE0 + 5);
      const color = texture(w, h, gl.RGBA8, gl.NEAREST), buffer = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
      this.behind = { w, h, buffer, color };
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, target);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.behind.buffer);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    return this.behind.color;
  }

  /** The front sheet's own place, and that of any other. */
  home() {
    return this.list.find((e) => e.s.i === this.main)!.at;
  }
  where(i: number) {
    return this.list.find((e) => e.s.i === i);
  }
  /** Sheets on the stage, the nearest first. */
  order() {
    return [...this.list].sort((a, b) => b.at[14] - a.at[14]).map((e) => e.s.i);
  }
  /** The poster that is in front, or on its way there. */
  current(at: number) {
    return ((Math.round(at) % N) + N) % N;
  }
  /** Where a sheet's upper edge hangs. */
  private top(i: number, at: number, apart: number): { at: Vec3; turn: number } {
    const spot = place(turnOf(i, at, N), N);
    // While the inks are apart, the others wait above.
    if (i !== this.current(at)) spot.at[1] += 13 * smooth(0, 0.8, apart) ** 2;
    return { at: [spot.at[0], spot.at[1] + SHEET.h / 2, spot.at[2]], turn: spot.turn };
  }
  /** Let the paper follow. */
  step(state: State, dt: number, time: number, quiet: boolean) {
    for (const { paper, i } of this.sheets) {
      if (quiet) paper.rest();
      else paper.step(this.top(i, state.at, state.apart), dt, Math.sin(time * 0.6 + i * 1.7) + 0.5 * Math.sin(time * 1.13 + i));
    }
  }
  get moving() {
    return this.sheets.some((s) => s.paper.moving);
  }

  frame(state: State, time: number, night: number, view: View, fade: Fade, shadow: boolean, shift = 0.5): Shot {
    this.state = state;
    this.time = time;
    this.main = this.current(state.at);
    const items: Item[] = [], k = smooth(0, 1, state.apart);
    this.list = this.sheets.map((s) => {
      const { at, turn } = this.top(s.i, state.at, state.apart);
      return { s, q: turnOf(s.i, state.at, N), at: pose(at[0], at[1], at[2], turn) };
    }).filter((e) => e.at[13] < 17);
    for (const { s, at } of this.list) {
      const mine = s.i === this.main;
      items.push({ part: this.parts.bar, at, ink: 0.4 }, { part: mine ? this.parts.chosen : this.parts.clips, at, ink: 0.5 });
      if (mine && k > 0.02) s.poster.inks.forEach((_, n) => {
        const film = this.film(n);
        items.push({ part: this.parts.bar, at: film, ink: 0.4 }, { part: this.parts.chosen, at: film, ink: 0.5 });
      });
    }
    const sun = night ? 0.5 : 1;
    return {
      view, fade, time, night, items, shadow, shift, strokes: this.strokes.clear(), glows: this.glows.clear(),
      sun: { dir: normalize([-0.55, 0.72, 1]), light: [sun, sun * 0.965, sun * 0.89], at: [3.2, 0, -4], reach: 13.5, deep: 30, soft: 2.2 },
      reach: 0.7, ao: 0.55, line: night ? 0.35 : 0.7, edge: 0.8,
    };
  }
}
