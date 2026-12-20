// Everything between the model and the film: the sky behind it, water that mirrors
// that sky, haze, a lens that keeps one distance sharp, an exposure that can last,
// and four kinds of film. It works on the print and the depth a stand hands over.
import { invert } from '../../scene/math';
import { HEAD, NOISE, QUAD_VS } from '../kit/shaders';
import type { Hour } from './hours';
import type { Raw } from './stands';

export interface Glass {
  /** Focal length in millimetres, f-number, distance in focus in units of the scene. */
  mm: number;
  stop: number;
  focus: number;
}
export interface Back {
  /** 'sky' with sun and clouds, 'deep' water, or the plain wall of a 'room'. */
  kind: 'sky' | 'deep' | 'room';
  /** Distance at which the haze has taken half of a thing, in units. 0 for clear air. */
  haze: number;
  /** Water lies at height 0 and mirrors the sky. */
  water: boolean;
  /** Millimetres of the tabletop to a unit: how small the model is under the lens. */
  size: number;
  clouds: number;
}
export const FILMS = ['colour', 'silver', 'blueprint', 'inks'] as const;
export type Film = (typeof FILMS)[number];
/** How large a sharp point may become, as a part of the canvas height. */
const WIDEST = 0.034;
const TAPS = { live: 72, print: 220 };

const FIELD = `
uniform mat4 u_inverse;
uniform vec3 u_eye;
vec3 ray(vec2 uv){vec4 p=u_inverse*vec4(uv*2.-1.,.9,1.);return normalize(p.xyz/p.w-u_eye);}`;

/** Sky, haze, mirror. Writes linear light, and in alpha how far out of focus a point is. */
const SCENE_FS = `${HEAD}${NOISE}${FIELD}
in vec2 v_uv;
uniform sampler2D u_flat,u_depth;
uniform vec2 u_clipz,u_size;
uniform vec3 u_top,u_mid,u_low,u_disc,u_glow,u_tint,u_orb;
uniform vec4 u_focus;
uniform float u_night,u_time,u_moon,u_haze,u_water,u_kind,u_clouds,u_px;
out vec4 o;
vec3 lin(vec3 c){return pow(max(c,0.),vec3(2.2));}
vec3 eye(vec3 c){return pow(max(c,0.),vec3(1./2.2));}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.62,1.18,-1.18,1.62)*p+11.3;a*=.5;}return s;}
vec3 heaven(vec3 d){
  float h=max(d.y,0.),n=max(dot(d,u_orb),0.);
  vec3 c=mix(u_low,u_mid,smoothstep(0.,.2,h));
  c=mix(c,u_top,smoothstep(.1,.72,h));
  // After dark the glow keeps to the horizon under the sun.
  return c+u_glow*(pow(n,5.)*.22+pow(n,26.)*.4)*mix(1.,.35,u_moon);
}
vec3 back(vec3 d){
  if(u_kind>1.5){
    // A wall, lighter where the lamps reach it
    float p=smoothstep(.75,-.1,abs(d.y-.12));
    return mix(mix(vec3(.50,.53,.55),vec3(.86,.865,.85),p),mix(vec3(.0035,.005,.007),vec3(.018,.025,.033),p),u_night);
  }
  if(u_kind>.5){
    float up=smoothstep(-.55,.75,d.y);
    vec3 c=mix(vec3(.0025,.006,.009),vec3(.018,.058,.078),up*up);
    return c+vec3(.02,.06,.075)*pow(up,5.);
  }
  vec3 c=heaven(d);
  if(d.y<0.)return c;
  // Stars, as small crosses like the ones on a chart
  if(u_night>.6){
    vec2 q=vec2(atan(d.x,-d.z)*11.,asin(clamp(d.y,0.,1.))*11.),i=floor(q),f=fract(q)-.5;
    float id=h21(i+3.7),s=.5+.5*h21(i+9.1);f-=(vec2(h21(i+1.3),h21(i+5.9))-.5)*.6;
    float w=fwidth(q.y)*.8,arm=.075*s,a=max(step(abs(f.x),w)*step(abs(f.y),arm),step(abs(f.y),w)*step(abs(f.x),arm));
    c+=vec3(.55,.66,.72)*a*step(.62,id)*smoothstep(.6,1.,u_night)*smoothstep(.04,.3,d.y)*(.6+.4*sin(u_time*1.3+id*40.));
  }
  // The disc
  float r=u_moon>.5?.034:.05,g=acos(clamp(dot(d,u_orb),-1.,1.)),e=fwidth(g);
  float disc=1.-smoothstep(r-e,r+e,g);
  if(u_moon>.5){
    vec3 side=normalize(cross(u_orb,vec3(0.,1.,0.)));
    vec3 bite=normalize(u_orb+side*r*.72+vec3(0.,r*.5,0.));
    disc*=smoothstep(r*.94-e,r*.94+e,acos(clamp(dot(d,bite),-1.,1.)));
  }
  c=mix(c,u_disc*1.6,disc);
  // Clouds lie on a ceiling, so they run together towards the horizon.
  if(u_clouds>0.){
    vec2 p=d.xz/(d.y+.14)*1.15+vec2(u_time*.006,u_time*.003);
    float n=fbm(p*vec2(1.,1.5)),edge=.62-.2*u_clouds,m=smoothstep(edge,edge+.26,n)*smoothstep(.015,.16,d.y);
    float shade=clamp((n-fbm(p*vec2(1.,1.5)+u_orb.xz*.22))*3.2+.5,0.,1.);
    vec3 lit=mix(mix(u_mid,u_top,.4)*.9,mix(mix(u_low,u_disc,.12),vec3(1.),.35*(1.-u_night))*1.06,shade);
    c=mix(c,lit,m*mix(.85,.5,u_night));
  }
  return c;
}
void main(){
  vec3 d=ray(v_uv);
  vec4 f=texture(u_flat,v_uv);
  float raw=texture(u_depth,v_uv).r,z=raw>.99999?1e5:u_clipz.x*u_clipz.y/(u_clipz.y-raw*(u_clipz.y-u_clipz.x));
  vec3 sky=back(d),c=f.a>.004?lin(f.rgb/f.a):vec3(0.);
  // Lamps are far brighter than film can show. Out of focus that is what makes them discs.
  float top=max(f.r,max(f.g,f.b)),low=min(f.r,min(f.g,f.b));
  vec3 lamps=c*smoothstep(.62,1.,top)*smoothstep(.08,.45,top-low)*5.*u_night;
  // Under water only the messages are lamps: not the rings on the floor, and not yellow paint.
  if(u_kind>.5&&u_kind<1.5)lamps*=smoothstep(.7,.92,dot(f.rgb,vec3(.3,.55,.15)))*smoothstep(.3,.6,f.b/max(f.r,.01));
  c*=mix(u_tint,vec3(1.),u_kind>.5?1.:0.);
  if(u_water>.5&&f.a>.05&&raw<.99999){
    vec4 q=u_inverse*vec4(v_uv*2.-1.,raw*2.-1.,1.);vec3 w=q.xyz/q.w;
    float flat_=1.-smoothstep(.012,.03+z*.0012,abs(w.y));
    if(flat_>0.){
      vec2 p=w.xz;
      float calm=1./(1.+z*.06),a=vn(p*vec2(1.3,3.1)+vec2(u_time*.2,u_time*.34)),b=vn(p*vec2(5.2,11.)-vec2(u_time*.5,-u_time*.42));
      vec3 n=normalize(vec3((a-.5)*.10+(b-.5)*.12*calm,1.,(a-.5)*.16+(b-.5)*.18*calm));
      vec3 r=reflect(d,n);r.y=abs(r.y)+.02;r=normalize(r);
      vec3 up=heaven(r);
      // By day the print holds the shape of the water and the sky its colour.
      vec3 day=c/vec3(.70,.78,.83)*up,dark=c*.8+up*.55;
      float glint=pow(max(dot(r,u_orb),0.),u_moon>.5?420.:260.);
      c=mix(c,mix(day,dark,u_night)+u_disc*glint*mix(2.2,.8,u_night),flat_*.92);
    }
  }
  if(u_haze>0.&&raw<.99999){
    float h=1.-exp(-.693*pow(z/u_haze,2.));
    c=mix(c,u_kind>.5?back(d):heaven(normalize(vec3(d.x,.015,d.z))),h*mix(1.,.82,u_night));
  }
  // The print was made to lie on a page, so it is laid over the sky the way a page would do it.
  c=lin(eye(c)*f.a+eye(sky)*(1.-f.a))+lamps*f.a;
  if(u_kind>.5&&u_kind<1.5)c+=max(f.rgb+(h21(gl_FragCoord.xy)-.5)/255.,0.)*1.5*smoothstep(.45,.15,f.a);
  // Radius of the disc a point turns into, in pixels: behind the focus above 0, in front below
  float k=clamp(u_focus.y*(z-u_focus.x)/z,-u_focus.z,u_focus.z);
  o=vec4(min(c,vec3(9.)),k/u_focus.z*.5+.5);
}`;

/** One gather at half size: a spiral of points inside the shape of the opening. */
const BLUR_FS = (taps: number) => `${HEAD}${NOISE}
in vec2 v_uv;
uniform sampler2D u_scene;
uniform vec2 u_size;
uniform float u_most,u_round,u_turn;
out vec4 o;
// Seven blades. Wide open they are out of the way and the hole is round.
float hole(float a){const float n=.8975979;return mix(cos(n*.5)/cos(mod(a+.3,n)-n*.5),1.,u_round);}
void main(){
  vec4 c=texture(u_scene,v_uv);
  // On an edge the mean of near and far would pass for sharp, so take the softest of the four.
  ivec2 p=ivec2(v_uv*vec2(textureSize(u_scene,0))-.5);float own=0.;
  for(int i=0;i<4;i++){float k=texelFetch(u_scene,p+ivec2(i&1,i>>1),0).a-.5;if(abs(k)>abs(own))own=k;}
  own*=2.*u_most;
  float turn=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))+u_turn),near=0.,n=1.;
  vec3 sum=c.rgb;
  for(int i=0;i<${taps};i++){
    float q=sqrt((float(i)+.5)/${taps}.),r=q*u_most,a=turn+float(i)*2.39996;
    vec4 s=textureLod(u_scene,v_uv+vec2(cos(a),sin(a))*r*hole(a)/u_size,0.);
    float k=(s.a*2.-1.)*u_most,size=abs(k);
    // What lies behind a sharp edge may not spill over it.
    if(k>own)size=min(size,abs(own)*1.6);
    float m=smoothstep(r-1.1,r+.9,size);
    sum+=mix(sum/n,s.rgb,m);n+=1.;
    near+=m*step(k,-1.)*step(k,own-1.);
  }
  o=vec4(sum/n,clamp(near/${taps}.*2.6,0.,1.));
}`;

/** Sharp and soft together, at full size. */
const JOIN_FS = `${HEAD}
in vec2 v_uv;
uniform sampler2D u_scene,u_blur;
uniform float u_most,u_gain;
out vec4 o;
void main(){
  vec4 c=texture(u_scene,v_uv),b=vec4(0.);
  float own=abs(c.a*2.-1.)*u_most;
  // The spiral of every point is turned its own way. Nine neighbours together hide that again.
  vec2 e=1./vec2(textureSize(u_blur,0));
  for(int i=0;i<9;i++)b+=texture(u_blur,v_uv+(vec2(float(i%3),float(i/3))-1.)*e);
  b/=9.;
  o=vec4(mix(c.rgb,b.rgb,max(smoothstep(.5,1.7,own),b.a))*u_gain,1.);
}`;

/** The film. */
const FILM_FS = `${HEAD}${NOISE}
in vec2 v_uv;
uniform sampler2D u_light,u_peak;
uniform vec2 u_size;
uniform vec4 u_crop;
uniform float u_film,u_long,u_night,u_deep,u_seed,u_px,u_grain,u_vignette;
out vec4 o;
float screen(vec2 p,float a,float size){
  float c=cos(a),s=sin(a);vec2 q=fract(mat2(c,-s,s,c)*p/size)-.5;
  return length(q)*1.12;
}
void main(){
  vec3 c=texture(u_light,v_uv).rgb;
  // A long exposure adds up light. Lamps burn in, so their brightest moment stays.
  if(u_long>.5){
    vec3 p=texture(u_peak,v_uv).rgb*4.;
    float lamp=smoothstep(.45,1.1,dot(p,vec3(.3,.55,.15)))*mix(1.,smoothstep(.3,.6,p.b/max(p.r,.01)),u_deep);
    c=mix(c,max(c,p),lamp*smoothstep(.25,.6,u_night)*.86);
  }
  vec2 q=(v_uv-u_crop.xy)/u_crop.zw-.5;
  c*=1.-u_vignette*smoothstep(.22,1.05,dot(q,q)*1.9);
  // What is brighter than film can take keeps its colour for a while before it burns white.
  float m=max(c.r,max(c.g,c.b));
  if(m>.78){c*=(.78+.22*(1.-exp(-(m-.78)/.22)))/m;c=mix(c,vec3(1.),smoothstep(1.2,7.,m)*.55);}
  vec3 g=pow(max(c,0.),vec3(1./2.2));
  float l=dot(g,vec3(.3,.55,.15)),grain=h21(gl_FragCoord.xy/max(1.,u_px*.8)+u_seed)-.5;
  vec2 at=gl_FragCoord.xy;
  if(u_film<.5){
    g=mix(g,g*g*(3.-2.*g),.3);
    g=mix(vec3(dot(g,vec3(.3,.55,.15))),g,1.08)+grain*.03*u_grain;
  }else if(u_film<1.5){
    l=mix(l,l*l*(3.-2.*l),.75);
    g=mix(vec3(.052,.056,.06),vec3(.965,.96,.945),l)+grain*.085*u_grain*(1.-abs(l-.5));
  }else if(u_film<2.5){
    // Iron and light: white paper at one end, Prussian blue at the other
    l=smoothstep(.06,.96,l)+grain*.04*u_grain;
    g=l<.5?mix(vec3(.022,.085,.21),vec3(.14,.385,.62),l*2.):mix(vec3(.14,.385,.62),vec3(.925,.955,.95),l*2.-1.);
  }else{
    // Two inks on paper, each through a screen of its own angle
    vec3 paper=vec3(.955,.945,.91),blue=vec3(.085,.235,.43),coral=vec3(1.,.36,.22);
    float s=4.8*u_px,warm=clamp((g.r-g.b)*1.9+.02,0.,1.),dark=clamp(1.02-l*1.16,0.,1.);
    float a=screen(at,.26,s),b=screen(at,1.31,s),w=.9/s*1.6;
    float B=smoothstep(a-w-.03,a+w+.03,pow(dark,1.2)*.88-.04),C=smoothstep(b-w-.03,b+w+.03,(warm*.78+dark*.2)*.84-.05);
    g=paper*mix(vec3(1.),coral,C)*mix(vec3(1.),blue,B)+grain*.03*u_grain;
  }
  o=vec4(clamp(g,0.,1.),1.);
}`;
/** Reads one distance out of the depth map. */
const PROBE_FS = `${HEAD}
uniform sampler2D u_depth;
uniform vec2 u_at;
out vec4 o;
void main(){
  float d=1.;
  for(int i=0;i<9;i++)d=min(d,texture(u_depth,u_at+vec2(float(i%3)-1.,float(i/3)-1.)*2.5/vec2(textureSize(u_depth,0))).r);
  // Exactly 1 is the sky, and has no digits after the point.
  vec4 e=fract(d*vec4(1.,255.,65025.,16581375.));
  o=d>.99999?vec4(1.):e-vec4(e.yzw/255.,0.);
}`;

interface Target { buffer: WebGLFramebuffer; map: WebGLTexture; w: number; h: number }

export class Lens {
  private programs;
  private empty;
  private maps: Record<'flat' | 'scene' | 'blur' | 'light' | 'peak', Target> | null = null;
  private dot: Target;
  private half: number;
  private seen: Raw | null = null;
  /** Frames in the running exposure; 0 while the shutter is shut. */
  private frames = 0;
  private open = false;

  constructor(private gl: WebGL2RenderingContext) {
    this.parallel = gl.getExtension('KHR_parallel_shader_compile');
    // Light adds up to more than eight bits can hold, where the machine allows it.
    this.half = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float') ? gl.RGBA16F : gl.RGBA8;
    const shader = (type: number, source: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      return s;
    };
    const program = (fs: string) => {
      const p = gl.createProgram()!, a = shader(gl.VERTEX_SHADER, QUAD_VS), b = shader(gl.FRAGMENT_SHADER, fs), at = new Map<string, WebGLUniformLocation | null>();
      gl.attachShader(p, a);
      gl.attachShader(p, b);
      gl.linkProgram(p);
      return {
        p,
        u(name: string) {
          if (!at.has(name)) at.set(name, gl.getUniformLocation(p, name));
          return at.get(name) ?? null;
        },
        check() {
          if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(b) || gl.getProgramInfoLog(p) || 'link failed');
        },
      };
    };
    this.programs = { scene: program(SCENE_FS), blur: program(BLUR_FS(TAPS.live)), fine: program(BLUR_FS(TAPS.print)), join: program(JOIN_FS), film: program(FILM_FS), probe: program(PROBE_FS) };
    this.empty = gl.createVertexArray()!;
    this.dot = this.target(1, 1, gl.RGBA8);
  }
  private parallel: KHR_parallel_shader_compile | null;
  private ready = false;
  /** Where the stand puts its print. */
  get into() {
    return this.maps!.flat.buffer;
  }
  get compiled() {
    if (this.ready) return true;
    const all = Object.values(this.programs);
    if (this.parallel && !all.every((x) => this.gl.getProgramParameter(x.p, this.parallel!.COMPLETION_STATUS_KHR))) return false;
    all.forEach((x) => x.check());
    return (this.ready = true);
  }

  private target(w: number, h: number, format: number): Target {
    const { gl } = this, map = gl.createTexture()!, buffer = gl.createFramebuffer()!;
    gl.bindTexture(gl.TEXTURE_2D, map);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, map, 0);
    return { buffer, map, w, h };
  }
  resize(w: number, h: number) {
    if (this.maps?.flat.w === w && this.maps.flat.h === h) return;
    const { gl, half } = this;
    for (const t of Object.values(this.maps ?? {})) {
      gl.deleteTexture(t.map);
      gl.deleteFramebuffer(t.buffer);
    }
    const a = Math.max(2, Math.round(w / 2)), b = Math.max(2, Math.round(h / 2));
    this.maps = { flat: this.target(w, h, gl.RGBA8), scene: this.target(w, h, half), blur: this.target(a, b, half), light: this.target(w, h, half), peak: this.target(w, h, gl.RGBA8) };
    this.frames = 0;
  }

  /** From now on frames add up until `shut`. */
  expose() {
    this.frames = 0;
    this.open = true;
  }
  shut() {
    this.open = false;
  }
  /** Back to the running picture. */
  clear() {
    this.frames = 0;
    this.open = false;
  }
  private held = { hour: null as Hour | null, film: 0, ratio: 1, deep: 0, crop: [0, 0, 1, 1] };

  /** Take a frame from the stand to the canvas. `fine` takes three times the samples, for a picture that is kept. */
  draw(raw: Raw, depth: WebGLTexture, o: { hour: Hour; back: Back; glass: Glass; film: Film; time: number; ratio: number; perMm: number; crop: [number, number, number, number]; grain?: number; fine?: boolean }) {
    const { gl, maps, programs } = this, { hour, back, glass } = o;
    if (!maps || !this.compiled) return false;
    this.seen = raw;
    const { w, h } = maps.flat, inverse = invert(raw.vp), most = WIDEST * h;
    const pass = (p: { p: WebGLProgram; u(n: string): WebGLUniformLocation | null }, to: Target | null, textures: Record<string, WebGLTexture>) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, to?.buffer ?? null);
      gl.viewport(0, 0, to?.w ?? w, to?.h ?? h);
      gl.useProgram(p.p);
      Object.entries(textures).forEach(([name, t], i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.uniform1i(p.u(name), i);
      });
      return p.u;
    };
    const go = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(this.empty);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);

    // The opening in millimetres, then how fast a point grows as it leaves the focus, in pixels of radius
    const zf = Math.max(glass.focus * back.size, glass.mm * 1.2), grow = ((glass.mm / glass.stop) * glass.mm) / (zf - glass.mm) * 0.5 * o.perMm;
    let u = pass(programs.scene, maps.scene, { u_flat: maps.flat.map, u_depth: depth });
    gl.uniformMatrix4fv(u('u_inverse'), false, inverse);
    gl.uniform3fv(u('u_eye'), raw.eye);
    gl.uniform2f(u('u_clipz'), raw.near, raw.far);
    gl.uniform2f(u('u_size'), w, h);
    for (const k of ['top', 'mid', 'low', 'disc', 'glow', 'tint', 'orb'] as const) gl.uniform3fv(u(`u_${k}`), hour[k]);
    gl.uniform4f(u('u_focus'), glass.focus, grow, most, 0);
    for (const [k, v] of Object.entries({ night: hour.night, time: o.time, moon: hour.moon, haze: back.haze, water: back.water ? 1 : 0, kind: ['sky', 'deep', 'room'].indexOf(back.kind), clouds: back.clouds, px: o.ratio })) gl.uniform1f(u(`u_${k}`), v);
    go();

    const blur = o.fine ? programs.fine : programs.blur;
    u = pass(blur, maps.blur, { u_scene: maps.scene.map });
    gl.uniform2f(u('u_size'), maps.blur.w, maps.blur.h);
    gl.uniform1f(u('u_most'), most / 2);
    gl.uniform1f(u('u_round'), Math.min(1, Math.max(0, (2.4 - glass.stop) / 0.9)));
    gl.uniform1f(u('u_turn'), this.open ? (this.frames * 0.618) % 1 : 0);
    go();

    u = pass(programs.join, maps.light, { u_scene: maps.scene.map, u_blur: maps.blur.map });
    gl.uniform1f(u('u_most'), most / 2);
    gl.uniform1f(u('u_gain'), 1);
    if (this.open) {
      // A running mean: every frame counts as much as all before it did.
      this.frames += 1;
      gl.enable(gl.BLEND);
      gl.blendColor(0, 0, 0, 1 / this.frames);
      gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
    }
    go();
    if (this.open) {
      // The brightest moment of every point, at a quarter so that lamps fit in
      gl.disable(gl.BLEND);
      u = pass(programs.join, maps.peak, { u_scene: maps.scene.map, u_blur: maps.blur.map });
      gl.uniform1f(u('u_most'), most / 2);
      gl.uniform1f(u('u_gain'), 0.25);
      if (this.frames === 1) {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.MAX);
      gl.blendFunc(gl.ONE, gl.ONE);
      go();
      gl.blendEquation(gl.FUNC_ADD);
    }
    gl.disable(gl.BLEND);
    this.held = { hour, film: FILMS.indexOf(o.film), ratio: o.ratio, deep: back.kind === 'deep' ? 1 : 0, crop: o.crop };
    this.show(o.time, o.grain ?? 1);
    return true;
  }
  /** Put the light on film, and the film on the canvas. */
  show(time = 0, grain = 1) {
    const { gl, maps, programs, held } = this;
    if (!maps || !held.hour) return;
    gl.bindVertexArray(this.empty);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, maps.flat.w, maps.flat.h);
    const { p, u } = programs.film;
    gl.useProgram(p);
    [maps.light.map, maps.peak.map].forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(u(i ? 'u_peak' : 'u_light'), i);
    });
    gl.uniform2f(u('u_size'), maps.flat.w, maps.flat.h);
    gl.uniform4fv(u('u_crop'), held.crop);
    for (const [k, v] of Object.entries({ film: held.film, long: this.frames > 1 ? 1 : 0, night: held.hour.night, deep: held.deep, seed: (time * 24) % 61, px: held.ratio, grain, vignette: 0.3 })) gl.uniform1f(u(`u_${k}`), v);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Distance of what is under a point of the canvas (fractions from the top left), or null for the sky. */
  probe(x: number, y: number, depth: WebGLTexture): number | null {
    const { gl, seen, programs } = this;
    if (!seen || !this.compiled) return null;
    gl.bindVertexArray(this.empty);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.dot.buffer);
    gl.viewport(0, 0, 1, 1);
    gl.useProgram(programs.probe.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, depth);
    gl.uniform1i(programs.probe.u('u_depth'), 0);
    gl.uniform2f(programs.probe.u('u_at'), x, 1 - y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const b = new Uint8Array(4);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b);
    const d = b[0] / 255 + b[1] / 255 / 255 + b[2] / 255 / 65025 + b[3] / 255 / 16581375;
    return d > 0.9999 ? null : (seen.near * seen.far) / (seen.far - d * (seen.far - seen.near));
  }
}
