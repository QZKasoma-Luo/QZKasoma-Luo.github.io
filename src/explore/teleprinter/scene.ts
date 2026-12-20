// What the teleprinter looks like at a moment. The machine says what has been printed and
// punched; the sheet and the tape are two bands of paper that a shader lays along their way.
import { TAU, add, cross, length, mix, normalize, pose, scale, sub } from '../../scene/math';
import type { Mat4, Vec3 } from '../../scene/math';
import { DEPTH_FS, HEAD, model as paint } from '../kit/shaders';
import { Glows, Strokes } from '../kit/studio';
import type { Chunk, Fade, Item, Passes, Shot, Studio, View } from '../kit/studio';
import { ROW, Ribbon, lettering } from './ink';
import { LINES, ROWS, WIDTH } from './machine';
import type { Machine } from './machine';
import { KEYS, LAMPS, PAGE, PUNCH, REEL, ROLL, SLOPE, TAPE } from './model';
import type { Model } from './model';
import { sheet, tape } from './paths';
import type { Band } from './paths';

const f = (v: number) => v.toFixed(4);
/** The solids: lettering on keys and plate, lamps. */
export const CHUNK: Chunk = {
  declare: 'uniform highp sampler2D u_type;',
  dress: `
void dress(inout Surf s,inout vec3 n,vec3 view){
  if(v_m==21){
    float k=floor(v_c.b*255.+.5);
    vec2 p=vec2(v_c.r,1.-v_c.g),at=k>31.5?vec2(512.,8.)+p*vec2(512.,80.):(vec2(mod(k,8.),floor(k/8.))+p)*128.+vec2(0.,512.);
    vec2 q=at/1024.;
    float ink=texture(u_type,q).r;
    bool pale=k==27.||k==31.;
    vec3 under=k>31.5||k==8.||k==2.?vec3(.96,.70,.0):pale?vec3(.093,.125,.15):vec3(.955,.955,.93);
    s.tint=mix(mix(under,pow(u_tint.rgb,vec3(2.2)),u_tint.a),pale?vec3(.9):vec3(.012,.016,.02),ink);
    s.rough=.6;
    // By night the keys are dark and their signs give light. The yellow ones stay yellow.
    if(k>31.5||k==8.||k==2.){s.glow+=s.tint*.82*u_night;s.tint*=1.-.85*u_night;}
    else s.glow+=u_night*vec3(.52,.60,.64)*ink*(1.-u_tint.a);
    return;
  }
  if(v_m==15){s.glow+=s.tint*(.25+.95*u_tint.a);s.tint*=.5;return;}
  float lit=u_tint.a*u_night;
  s.glow+=pow(u_tint.rgb,vec3(2.2))*lit*1.05;
  s.tint*=1.-.85*lit;
}`,
};

/** The page itself is the floor. It only takes the shadow by day, and some light by night. */
const FLOOR_VS = `${HEAD}
uniform mat4 u_vp,u_light;
out vec3 v_w;out vec4 v_s;
void main(){vec2 q=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1));v_w=vec3(mix(-15.,16.,q.x),0.,mix(-13.,14.,q.y));v_s=u_light*vec4(v_w,1.);gl_Position=u_vp*vec4(v_w,1.);}`;
const FLOOR_FS = `${HEAD}
in vec3 v_w;in vec4 v_s;
uniform highp sampler2DShadow u_shadow;
uniform float u_night,u_px,u_even;
out vec4 o;
void main(){
  vec3 q=v_s.xyz/v_s.w*.5+.5;
  vec2 t=mix(1.6,7.,u_night)/vec2(textureSize(u_shadow,0)),e=min(q.xy,1.-q.xy);
  float s=0.,a=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  for(int i=0;i<12;i++){float r=sqrt((float(i)+.5)/12.),g=a+float(i)*2.39996;s+=texture(u_shadow,vec3(q.xy+t*r*vec2(cos(g),sin(g)),q.z-.0008));}
  s=mix(1.,s/12.,smoothstep(0.,.04,min(e.x,e.y))*step(abs(q.z-.5),.5));
  // By night a pool of light in dots, with the shadow cut out of it
  vec2 c=mat2(.7071,-.7071,.7071,.7071)*gl_FragCoord.xy/(u_px*6.),d=(v_w.xz-vec2(.4,3.4))/vec2(9.5,7.);
  float pool=s*max(0.,exp(-dot(d,d)*1.3)-.07)*.62,r=length(fract(c)-.5),m=smoothstep(r-.09,r+.09,sqrt(pool)*.74-.06);
  o=mix(vec4(.135,.165,.19,1.)*((1.-s)*.42),vec4(.40,.47,.52,1.)*mix(m,pool*1.1,u_even)*.46,u_night);
}`;

/** A band of paper: two edges along the points of its way. */
const BAND_VS = `${HEAD}
uniform highp sampler2D u_way;
uniform mat4 u_vp,u_light;
uniform float u_half;
uniform int u_kind;
out vec3 v_w,v_n,v_c,v_o,v_on;
out vec4 v_s;
out float v_k;
flat out int v_m;
void main(){
  int i=gl_VertexID>>1;
  float e=float(gl_VertexID&1)*2.-1.;
  vec4 c=texelFetch(u_way,ivec2(i,0),0);
  vec3 side=texelFetch(u_way,ivec2(i,1),0).xyz,face=texelFetch(u_way,ivec2(i,2),0).xyz;
  vec3 p=c.xyz+side*e*u_half;
  v_w=p;v_s=u_light*vec4(p,1.);v_n=face;v_on=face;v_c=vec3(1.);v_o=vec3(c.w,e,0.);v_k=0.;v_m=u_kind;
  gl_Position=u_vp*vec4(p,1.);
}`;
const PAPER: Chunk = {
  declare: `
uniform highp sampler2D u_type,u_text,u_codes;
uniform float u_pull,u_feed;
uniform int u_count;
// Row of the tape under this point, how far into it in the direction of reading, height over the lower edge.
vec3 spot(){float k=u_pull-v_o.x/${f(TAPE.row)};return vec3(floor(k),fract(k),(v_o.y*.5+.5)*${f(TAPE.wide)});}
int code(int row){return row>=u_count||v_o.x<0.?0:int(texelFetch(u_codes,ivec2(row&${ROWS - 1},0),0).r*255.+.5);}
float blur(){return max(fwidth(v_o.x),fwidth(v_o.y)*${f(TAPE.wide / 2)});}
float hole(){
  float w=blur();
  vec3 q=spot();
  int c=code(int(q.x));
  float k=(${f(TAPE.wide - 0.42)}-q.z)/${f(TAPE.row)},j=floor(k);
  if(j<0.||j>5.||v_o.x<-.02)return 0.;
  // Three holes on one side of the small one that moves the tape, two on the other
  bool feed=j==2.,on=feed||((c>>int(j>2.?j-1.:j))&1)==1;
  if(!on)return 0.;
  float r=feed?.046:.074,d=length(vec2(q.y-.5,fract(k)-.5))*${f(TAPE.row)};
  return mix(1.-smoothstep(r-w*.75,r+w*.75,d),r*r*78.,smoothstep(.06,.14,w));
}`,
  cut: 'bool cutaway(){return u_kind==22&&hole()>.96;}',
  veil: 'float veil(){return u_kind==22?1.-hole():1.;}',
  dress: `
void dress(inout Surf s,inout vec3 n,vec3 view){
  bool front=dot(v_n,view)>0.;
  float grain=vn(v_o.xy*vec2(26.,40.))*.6+vn(v_o.xy*vec2(90.,120.))*.4;
  if(v_m==22){
    float w=blur(),ink=0.;
    vec3 q=spot();
    int c=code(int(q.x));
    float y=(q.z-${f(TAPE.wide - 0.385)})/.34;
    if(front&&y>0.&&y<1.&&v_o.x>0.){
      vec2 at=vec2((q.y-.5)*${f(TAPE.row / 0.34)}+.5,1.-y);
      ink=textureLod(u_type,(vec2(float(c&7),float(c>>3))+at)/16.,max(0.,log2(w*188.))).r;
    }
    float rim=smoothstep(.97,1.,abs(v_o.y));
    s.tint=pow(vec3(1.,.855,.0),vec3(2.2))*(.93+.07*grain)*(front?1.:.86)*(1.-.25*rim);
    s.tint=mix(s.tint,vec3(.012,.015,.02),ink*.94);
    // Yellow stays yellow on the side away from the sun.
    s.glow+=s.tint*mix(.2,.88,u_night);
    s.tint*=1.-.88*u_night;
    return;
  }
  float q=u_feed-v_o.x/${f(PAGE.line)}+.5,j=floor(q);
  vec2 at=vec2(v_o.y*.5+.5,(float(int(j)&${LINES - 1})+fract(q))/${LINES}.),k=vec2(.5,-1./${f(PAGE.line * LINES)});
  vec2 t=front?textureGrad(u_text,at,dFdx(v_o.yx)*k,dFdy(v_o.yx)*k).rg:vec2(0.);
  t.r=smoothstep(.02,.7,t.r)*(.9+.1*smoothstep(.2,.6,grain));
  vec3 sheet=vec3(.955,.955,.935)*(.975+.025*grain)*(front?1.:.93);
  s.tint=mix(mix(sheet,vec3(.022,.027,.035),t.r*.95),vec3(.62,.05,.02),t.g*.94);
  s.glow+=u_night*(vec3(.60,.68,.72)*t.r+vec3(1.,.33,.16)*t.g*.85);
}`,
};

const YELLOW: [number, number, number] = [1, 0.85, 0];
/** Middle of a column on the sheet. */
export const columnAt = (c: number) => ((Math.min(c, WIDTH) + 0.5) / WIDTH) * 2 * PAGE.text - PAGE.text;
/** A box one unit long laid from a to b. */
function span(a: Vec3, b: Vec3): Mat4 {
  const x = sub(b, a), l = length(x) || 1, z = normalize(cross(x, [0, 1, 0])), y = cross(z, scale(x, 1 / l));
  return new Float32Array([...x, 0, ...y, 0, ...z, 0, ...a, 1]);
}

interface Ribbons { n: number; half: number; kind: number; way: WebGLTexture }

export class Show {
  readonly passes: Passes;
  /** The light on the floor as an even glow. Its many small dots would make the file of a still three times as large. */
  even = false;
  private parts;
  private caps;
  private ribbon = new Ribbon();
  private text: WebGLTexture;
  private codes: WebGLTexture;
  private type: WebGLTexture;
  private bands: Ribbons[];
  private front;
  private shades;
  private floor;
  private strokes = new Strokes(4);
  private glows = new Glows(12);
  private machine: Machine | null = null;
  private held = -1;

  constructor(private studio: Studio, model: Model) {
    const { gl } = studio, { caps, ...rest } = model;
    this.parts = Object.fromEntries(Object.entries(rest).map(([k, s]) => [k, studio.part(s)])) as Record<keyof typeof rest, ReturnType<Studio['part']>>;
    this.caps = caps.map((s) => studio.part(s));
    this.type = studio.picture(lettering(), { mip: true });
    studio.textures.set('u_type', this.type);
    this.text = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.text);
    gl.texStorage2D(gl.TEXTURE_2D, 3, gl.RGBA8, ROW.w, ROW.h * LINES);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number));
    this.codes = studio.texture(ROWS, 1, gl.R8, gl.NEAREST);
    this.bands = ([[sheet(), PAGE.half, 23], [tape(), TAPE.wide / 2, 22]] as [Band, number, number][]).map(([b, half, kind]) => {
      const way = studio.texture(b.n, 3, gl.RGBA32F, gl.NEAREST);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, b.n, 3, gl.RGBA, gl.FLOAT, b.data);
      return { n: b.n, half, kind, way };
    });
    const kind = 'uniform int u_kind;';
    this.front = studio.program(BAND_VS, paint({ ...PAPER, declare: kind + PAPER.declare }));
    this.shades = studio.program(BAND_VS, DEPTH_FS.replace('//DECLARE', kind + PAPER.declare!).replace('//CUT', PAPER.cut!));
    this.floor = studio.program(FLOOR_VS, FLOOR_FS);
    this.passes = { under: ({ camera, shot, px }) => this.draw(camera.vp, camera.eye, shot, px), shade: (light) => this.cast(light) };
  }

  /** Bring the pictures of the sheet and the tape up to date. */
  private ink(m: Machine) {
    const { gl } = this.studio;
    if (m !== this.machine) {
      this.machine = m;
      this.held = -1;
      for (let i = 0; i < LINES; i += 1) m.fresh.add(i);
    }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    if (m.fresh.size) {
      gl.bindTexture(gl.TEXTURE_2D, this.text);
      for (const i of m.fresh) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, i * ROW.h, gl.RGBA, gl.UNSIGNED_BYTE, this.ribbon.row(m.marks[i]));
      gl.generateMipmap(gl.TEXTURE_2D);
      m.fresh.clear();
    }
    if (this.held !== m.count) {
      this.held = m.count;
      gl.bindTexture(gl.TEXTURE_2D, this.codes);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ROWS, 1, gl.RED, gl.UNSIGNED_BYTE, m.tape);
    }
  }

  private lay(u: (name: string) => WebGLUniformLocation | null) {
    const { gl } = this.studio, m = this.machine!;
    ([['u_type', this.type], ['u_text', this.text], ['u_codes', this.codes]] as const).forEach(([name, t], i) => {
      gl.activeTexture(gl.TEXTURE0 + 5 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(u(name), 5 + i);
    });
    gl.uniform1f(u('u_pull'), m.pull);
    gl.uniform1f(u('u_feed'), m.feed);
    gl.uniform1i(u('u_count'), m.count);
    gl.uniform1i(u('u_way'), 4);
    gl.bindVertexArray(this.studio.empty);
    for (const b of this.bands) {
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, b.way);
      gl.uniform1f(u('u_half'), b.half);
      gl.uniform1i(u('u_kind'), b.kind);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, b.n * 2);
    }
  }
  private cast(light: Mat4) {
    const { gl } = this.studio, { p, u } = this.shades;
    gl.useProgram(p);
    gl.uniformMatrix4fv(u('u_vp'), false, light);
    gl.uniformMatrix4fv(u('u_light'), false, light);
    this.lay(u);
  }
  private draw(vp: Mat4, eye: number[], shot: Shot, px: number) {
    const { gl, shadowMap, lightMatrix, empty } = this.studio, { p, u } = this.front, floor = this.floor;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, shadowMap);
    gl.useProgram(floor.p);
    gl.uniform1i(floor.u('u_shadow'), 0);
    gl.uniformMatrix4fv(floor.u('u_vp'), false, vp);
    gl.uniformMatrix4fv(floor.u('u_light'), false, lightMatrix);
    gl.uniform1f(floor.u('u_night'), shot.night);
    gl.uniform1f(floor.u('u_px'), px);
    gl.uniform1f(floor.u('u_even'), Number(this.even));
    gl.depthMask(false);
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.depthMask(true);
    gl.useProgram(p);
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
    this.lay(u);
  }

  frame(m: Machine, time: number, night: number, view: View, fade: Fade, shadow: boolean, shift = 0.5): Shot {
    this.ink(m);
    const P = this.parts, still = pose(0, 0, 0), g = this.glows.clear(), x = columnAt(m.carriage), hit = m.strike, { last } = m, code = last && m.busy ? last.code : 0;
    const items: Item[] = [
      { part: P.dots, at: still, shade: false }, { part: P.shell, at: still }, { part: P.punch, at: still },
      { part: P.roller, at: pose(0, ROLL.y, ROLL.z, 0, (-m.feed * PAGE.line) / ROLL.r) },
      { part: P.reel, at: pose(PUNCH.x, REEL.y, REEL.z, 0, (m.pull * TAPE.row) / REEL.r) },
      // The needles are down while the tape stands still.
      { part: P.needles, at: pose(PUNCH.x, PUNCH.y + 0.04 + 0.16 * (1 - hit), PUNCH.z) },
      { part: P.head, at: pose(x, 0, 0) },
      { part: P.wheel, at: pose(x, ROLL.y, ROLL.z + ROLL.r + 0.42 - hit * 0.05, ((last?.code ?? 0) / 32) * TAU) },
    ];
    // The ink ribbon runs from one spool past the head to the other.
    const high = ROLL.y - 0.04 + hit * 0.05, near = ROLL.z + ROLL.r + 0.045;
    for (const s of [-1, 1]) {
      items.push({ part: P.spool, at: pose(s * 4.1, 2.35, 0.98, m.count * 0.05 * s) });
      const a: Vec3 = [s * 4.1 - s * 0.34, 2.5, 0.98], b: Vec3 = [x + s * 0.56, high, near + 0.1];
      items.push({ part: P.band, at: span(a, b), ink: 0.4 }, { part: P.band, at: span(b, [x, high, near]), ink: 0.4 });
    }
    KEYS.forEach((k, i) => {
      const down = m.key(k.code) * 0.13;
      items.push({ part: this.caps[i], at: pose(k.x, k.y - Math.cos(SLOPE) * down, k.z - Math.sin(SLOPE) * down, 0, SLOPE), tint: [...YELLOW, m.key(k.code) * 0.9] });
    });
    for (let i = 0; i < 5; i += 1) {
      // One lamp for every hole, and a gap where the small one is
      const at: Vec3 = [LAMPS.x + (i + (i > 1 ? 1 : 0)) * LAMPS.gap, LAMPS.y, LAMPS.z + 0.04], on = (code >> i) & 1;
      items.push({ part: P.lamp, at: pose(...at), tint: on ? [1, 0.8, 0.12, 1] : [0.34, 0.37, 0.4, 0.04], shade: false, ink: 0.6 });
      if (on) g.add(add(at, [0, 0, 0.1]), 0.34, [1, 0.72, 0.1], mix(0.5, 1, night));
    }
    const sun = mix(1, 0.2, night);
    return {
      view, fade, time, night, items, shadow, shift, strokes: this.strokes.clear(), glows: g,
      sun: { dir: normalize([-0.52, 1, 0.62]), light: [sun, sun * 0.965, sun * 0.89], at: [0, 2.6, 1.6], reach: 13.4, deep: 30, soft: 1.8 },
      reach: 0.8, ao: 0.95, line: 0.85, edge: 0.85,
    };
  }
}
