// The slab itself: two height fields that share one grid, split by the gantry, with
// cut faces all round, water on top and the sheet of light that reads the profile.
import { HEAD, NOISE } from '../kit/shaders';
import { STRATA } from '../kit/skins';
import type { Pass, Studio } from '../kit/studio';
import { BASE, DEEP, KM, TALL, WIDE } from './places';
import { NX, NY, SUN } from './relief';
import type { Relief } from './relief';

const n = (v: number) => v.toFixed(4);
const COMMON = `
uniform sampler2D u_a,u_b;
uniform float u_gate,u_level;
const vec2 SIZE=vec2(${n(WIDE)},${n(DEEP)});
const float TALL=${n(TALL)},BASE=${n(BASE)};
vec2 place(vec2 p){return p/SIZE+.5;}
/** Height in km, slopes, distance to the coast. West of the gantry lies one coast, east of it the other. */
vec4 land(vec2 p){return p.x<u_gate?texture(u_a,place(p)):texture(u_b,place(p));}`;

// The grid needs no buffers of its own: the vertex number says where it belongs.
const TOP_VS = `${HEAD}
uniform mat4 u_vp,u_light;
uniform ivec2 u_grid;
out vec3 v_w;out vec4 v_s;
${COMMON}
void main(){
  vec2 q=vec2(gl_VertexID%u_grid.x,gl_VertexID/u_grid.x)/vec2(u_grid-1);
  vec2 p=(q-.5)*SIZE;
  v_w=vec3(p.x,land(p).r*TALL,p.y);
  v_s=u_light*vec4(v_w,1.);
  gl_Position=u_vp*vec4(v_w,1.);
}`;

/** Cut faces: four sides, two triangles a step. u_water picks the glass above the sea bed. */
const SIDE_VS = `${HEAD}
uniform mat4 u_vp,u_light;
uniform int u_steps;
uniform float u_water;
out vec3 v_w;out vec4 v_s;flat out vec3 v_n;
${COMMON}
void main(){
  int cell=gl_VertexID/6,corner=gl_VertexID%6,side=cell/u_steps;
  float t=(float(cell%u_steps)+(corner==1||corner==2||corner==4?1.:0.))/float(u_steps);
  bool top=corner==2||corner==4||corner==5;
  vec2 p=side==0?vec2(t,1.):side==1?vec2(1.,1.-t):side==2?vec2(1.-t,0.):vec2(0.,t);
  v_n=side==0?vec3(0.,0.,1.):side==1?vec3(1.,0.,0.):side==2?vec3(0.,0.,-1.):vec3(-1.,0.,0.);
  p=(p-.5)*SIZE;
  float h=land(p-v_n.xz*.01).r*TALL,lid=u_level*TALL;
  float y=u_water>.5?(top?max(lid,h):h):(top?h:BASE);
  v_w=vec3(p.x,y,p.y)+v_n*(u_water*.002);
  v_s=u_light*vec4(v_w,1.);
  gl_Position=u_vp*vec4(v_w,1.);
}`;

const SHADE = `
uniform highp sampler2DShadow u_shadow;
uniform vec3 u_sun,u_eye;
uniform float u_night,u_time,u_scan;
float fallen(){
  vec3 q=v_s.xyz/v_s.w*.5+.5;
  if(q.x<0.||q.y<0.||q.x>1.||q.y>1.||q.z>1.)return 1.;
  vec2 t=1.6/vec2(textureSize(u_shadow,0));
  float s=0.,a=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  for(int i=0;i<7;i++){float r=sqrt((float(i)+.5)/7.),g=a+float(i)*2.39996;s+=texture(u_shadow,vec3(q.xy+t*r*vec2(cos(g),sin(g)),q.z-.0012));}
  return s/7.;
}`;

const TOP_FS = `${HEAD}
in vec3 v_w;in vec4 v_s;
uniform sampler2D u_la,u_lb;
out vec4 o;
${NOISE}${COMMON}${SHADE}
void main(){
  vec4 g=land(v_w.xz);
  vec2 uv=place(v_w.xz),l=v_w.x<u_gate?texture(u_la,uv).rg:texture(u_lb,uv).rg;
  float m=g.r*1000.,away=abs(v_w.x-u_gate),px=max(fwidth(v_w.x),fwidth(v_w.z));
  vec3 n=normalize(vec3(-g.g*${n(TALL * KM)},1.,-g.b*${n(TALL * KM)}));
  // Where the two coasts meet the surface stands upright: that wall is a cut, too.
  float wall=smoothstep(.02,.06,abs(v_w.y-g.r*TALL));
  float lit=max(dot(n,u_sun),0.)*l.r*fallen(),sky=l.g;
  // Land starts at 2 m and the sea ends at -1 m, so the coast is where the height passes 0.5.
  float edge=(m-.5)/max(fwidth(m),1e-4),dry=smoothstep(-.7,.7,edge);
  // Paper white, a shade greyer in the plains; the sea bed gets cooler with depth.
  vec3 day=mix(mix(vec3(.50,.585,.635),vec3(.73,.775,.80),smoothstep(-140.,-4.,m)),mix(vec3(.905,.905,.89),vec3(.965,.96,.945),smoothstep(20.,420.,m)),dry);
  vec3 shade=vec3(.40,.43,.465)*sky+vec3(.86,.83,.76)*lit;
  day=pow(day,vec3(2.2))*shade;
  vec3 dark=mix(vec3(.010,.0165,.022),vec3(.0185,.0235,.029),dry)*(.35+.75*sky)+vec3(.034,.043,.052)*lit*mix(.4,1.,dry);
  vec3 c=mix(day,dark,u_night);
  // Contours: every 50 m, every fifth one heavy. Below the sea every 10 m.
  float rung=dry>.5?m/50.:m/20.;
  float thin=rule(rung,.5),bold=rule(rung*.2,.85);
  float ink=max(thin*mix(.42,.36,u_night),bold*mix(.74,.66,u_night))*mix(.4,1.,dry);
  if(abs(m)<4.)ink=0.;
  vec3 pen=mix(vec3(.028,.036,.045),vec3(.36,.46,.52),u_night);
  c=mix(c,pen,ink);
  float shore=1.-smoothstep(.55,1.5,abs(edge));
  c=mix(c,mix(vec3(.012,.017,.022),vec3(.52,.64,.70),u_night),shore*.85);
  // Near the gantry the fresh print still shows its grid.
  float near=smoothstep(1.5,.0,away)*u_scan;
  float net=max(rule(v_w.x*4.,.5),rule(v_w.z*4.,.5));
  c=mix(c,mix(vec3(.02,.026,.032),vec3(1.,.78,0.),u_night),net*near*mix(.5,.75,u_night));
  c=mix(c,vec3(1.,.80,0.)*mix(.9,.5,u_night),near*near*mix(.42,.22,u_night));
  c=mix(c,mix(vec3(.05,.06,.07),vec3(.05,.06,.07),u_night),wall);
  o=vec4(pow(max(c,0.),vec3(1./2.2)),1.);
}`;

const SIDE_FS = `${HEAD}
in vec3 v_w;in vec4 v_s;flat in vec3 v_n;
uniform float u_water;
out vec4 o;
${NOISE}${COMMON}${SHADE}${STRATA}
void main(){
  float along=abs(v_n.x)>.5?v_w.z:v_w.x;
  if(u_water>.5){
    float deep=(u_level*TALL-v_w.y);
    vec3 c=mix(mix(vec3(.60,.71,.77),vec3(.34,.46,.55),smoothstep(0.,.4,deep)),mix(vec3(.10,.17,.21),vec3(.03,.06,.08),smoothstep(0.,.4,deep)),u_night);
    float lip=1.-smoothstep(1.,2.2,deep/max(fwidth(v_w.y),1e-5)),a=mix(.42,.5,u_night);
    c=mix(c,mix(vec3(.10,.13,.16),vec3(.86,.94,.97),u_night),lip);a=max(a,lip*.9);
    if(deep<=.0005)discard;
    o=vec4(c*a,a);return;
  }
  vec3 e=mix(strata(vec2(along*1.1,v_w.y*1.5),.46),mix(vec3(.86,.87,.865),vec3(.10,.122,.144),u_night),.34+.4*smoothstep(-.5,BASE,v_w.y));
  float lit=max(dot(v_n,u_sun),0.)*fallen();
  e=pow(e,vec3(2.2))*mix(.62+.5*lit,1.,u_night);
  o=vec4(pow(e,vec3(1./2.2)),1.);
}`;

const WATER_VS = `${HEAD}
uniform mat4 u_vp;
out vec3 v_w;
${COMMON}
void main(){vec2 q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);v_w=vec3((q.x-.5)*SIZE.x,u_level*TALL,(q.y-.5)*SIZE.y);gl_Position=u_vp*vec4(v_w,1.);}`;
const WATER_FS = `${HEAD}
in vec3 v_w;
uniform float u_night,u_time,u_scan;
uniform vec3 u_eye;
/** Ships: x, z, heading, length of the wake. */
uniform vec4 u_ship[10];
out vec4 o;
${NOISE}${COMMON}
void main(){
  vec4 g=land(v_w.xz);
  float deep=(u_level-g.r)*1000.;
  // At sea level the drawn coast decides; lower down the ground does.
  if(u_level>-.0015?g.r>.0005:deep<=0.)discard;
  vec2 p=v_w.xz;
  float px=max(fwidth(p.x),fwidth(p.y));
  float w1=vn(p*vec2(3.1,7.)+vec2(u_time*.22,u_time*.34)),w2=vn(p*vec2(7.4,17.)-vec2(u_time*.3,-u_time*.44)+7.),wave=w1*.6+w2*.4;
  float far=1.-exp(-deep/85.);
  vec3 day=mix(vec3(.715,.80,.84),vec3(.42,.55,.635),far),dark=mix(vec3(.075,.12,.148),vec3(.024,.044,.058),far);
  vec3 c=mix(day,dark,u_night);
  float a=mix(.55,.92,far);
  // Soundings: a line every 20 m, as on a chart
  float tier=deep/20.,line20=max(rule(tier,.5)*.5,rule(tier*.2,.8)*.8)*step(6.,deep);
  c=mix(c,mix(vec3(.17,.25,.31),vec3(.36,.52,.60),u_night),line20*mix(.5,.6,u_night));
  float fine=smoothstep(.03,.012,px);
  float line=rule(wave*4.,.5)*fine;
  c=mix(c,mix(vec3(.40,.50,.57),vec3(.36,.50,.58),u_night),line*.3);
  float glint=smoothstep(.79,.9,w2)*fine;
  c=mix(c,mix(vec3(1.),vec3(.7,.85,.92),u_night),glint*mix(.55,.22,u_night));
  // Surf: rings that run ashore
  float d=u_level>-.0015?-g.a*.3125:deep*.004,run=fract(d*5.5+u_time*.14);
  float surf=smoothstep(.62,.02,d)*smoothstep(0.,.1,run)*smoothstep(.42,.12,run);
  c=mix(c,mix(vec3(1.),vec3(.72,.88,.95),u_night),surf*mix(.85,.5,u_night));a=max(a,surf*.7);
  for(int i=0;i<10;i++){
    vec4 s=u_ship[i];if(s.w<=0.)continue;
    vec2 f=vec2(cos(s.z),-sin(s.z)),r=p-s.xy;
    float back=-dot(r,f),side=abs(dot(r,vec2(-f.y,f.x)));
    if(back<-.05||back>s.w)continue;
    float arm=.03+back*.2,q=1.-smoothstep(.01,.05+back*.03,abs(side-arm));
    q=max(q,step(side,arm)*smoothstep(.55,.7,w2)*.8)*(1.-back/s.w);
    c=mix(c,mix(vec3(1.),vec3(.78,.92,1.),u_night),q*.85);a=max(a,q*.8);
  }
  float near=smoothstep(1.5,0.,abs(v_w.x-u_gate))*u_scan;
  c=mix(c,vec3(1.,.84,.1),near*near*mix(.34,.2,u_night));
  float net=max(rule(p.x*4.,.5),rule(p.y*4.,.5));
  c=mix(c,mix(vec3(.08,.1,.12),vec3(1.,.8,.1),u_night),net*near*.45);
  o=vec4(c*a,a);
}`;

/** Sheet of light from the beam down to the ground, bright where it touches. */
const SHEET_VS = `${HEAD}
uniform mat4 u_vp;
uniform int u_steps;
uniform float u_beam;
out vec2 v_q;out vec3 v_w;
${COMMON}
void main(){
  int cell=gl_VertexID/6,corner=gl_VertexID%6;
  float t=(float(cell)+(corner==1||corner==2||corner==4?1.:0.))/float(u_steps);
  bool top=corner==2||corner==4||corner==5;
  float z=(t-.5)*SIZE.y,x=clamp(u_gate,-SIZE.x*.5,SIZE.x*.5);
  float h=max(max(texture(u_a,place(vec2(x,z))).r,texture(u_b,place(vec2(x,z))).r),u_level)*TALL;
  float y=top?u_beam:h+.004;
  v_w=vec3(u_gate,y,z);v_q=vec2(t,(y-h)/(u_beam-h));
  gl_Position=u_vp*vec4(v_w,1.);
}`;
const SHEET_FS = `${HEAD}
in vec2 v_q;in vec3 v_w;
uniform float u_night,u_time,u_scan;
out vec4 o;
${NOISE}
void main(){
  float ends=smoothstep(0.,.02,v_q.x)*smoothstep(1.,.98,v_q.x);
  float foot=1.-smoothstep(1.,3.4,v_q.y/max(fwidth(v_q.y),1e-5));
  float fan=rule(v_q.x*54.,.5)*.5+.5;
  float veil=mix(.46,.2,u_night)*pow(1.-v_q.y*.8,1.5)*mix(.75,1.,fan)*(.9+.1*sin(u_time*3.+v_w.z*2.));
  float a=max(veil,foot*.95)*ends*u_scan;
  vec3 c=mix(vec3(1.,.83,0.),vec3(1.,.9,.3),foot);
  o=vec4(c*a,a*mix(1.,.55,u_night));
}`;

export interface Slab {
  under: Pass;
  over: Pass;
  ships: Float32Array;
  gate: number;
  /** Water level in metres. */
  level: number;
}

export function createSlab(studio: Studio, reliefs: [Relief, Relief], options: { fine: boolean; beam: number }): Slab {
  const { gl } = studio;
  const top = studio.program(TOP_VS, TOP_FS), side = studio.program(SIDE_VS, SIDE_FS), water = studio.program(WATER_VS, WATER_FS), sheet = studio.program(SHEET_VS, SHEET_FS);
  const field = (format: number, layout: number, type: number, data: ArrayBufferView<ArrayBuffer>, w = NX, h = NY) => {
    const t = studio.texture(w, h, format, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, layout, type, data);
    return t;
  };
  const ground = reliefs.map((r) => field(gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, r.ground)), light = reliefs.map((r) => field(gl.RG8, gl.RG, gl.UNSIGNED_BYTE, r.light));
  const [cols, rows] = options.fine ? [641, 433] : [321, 217], steps = 320;
  const index = new Uint32Array((cols - 1) * (rows - 1) * 6);
  let k = 0;
  for (let j = 0; j < rows - 1; j += 1) for (let i = 0; i < cols - 1; i += 1) {
    const a = j * cols + i, b = a + cols;
    index[k] = a; index[k + 1] = b; index[k + 2] = a + 1; index[k + 3] = a + 1; index[k + 4] = b; index[k + 5] = b + 1;
    k += 6;
  }
  const grid = studio.vao(() => {
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
  });

  const slab: Slab = { gate: 0, level: 0, ships: new Float32Array(40), under, over };
  const begin = (p: ReturnType<Studio['program']>, { camera, shot }: Parameters<Pass>[0]) => {
    gl.useProgram(p.p);
    [...ground, ...light].forEach((t, i) => { gl.activeTexture(gl.TEXTURE2 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, studio.shadowMap);
    gl.uniform1i(p.u('u_shadow'), 0);
    for (const [name, unit] of [['u_a', 2], ['u_b', 3], ['u_la', 4], ['u_lb', 5]] as const) gl.uniform1i(p.u(name), unit);
    gl.uniformMatrix4fv(p.u('u_vp'), false, camera.vp);
    gl.uniformMatrix4fv(p.u('u_light'), false, studio.lightMatrix);
    gl.uniform3fv(p.u('u_sun'), shot.sun.dir);
    gl.uniform3fv(p.u('u_eye'), camera.eye);
    gl.uniform1f(p.u('u_night'), shot.night);
    gl.uniform1f(p.u('u_time'), shot.time);
    gl.uniform1f(p.u('u_gate'), slab.gate);
    gl.uniform1f(p.u('u_level'), slab.level / 1000);
    // Off the slab the light goes out.
    gl.uniform1f(p.u('u_scan'), Math.min(1, Math.max(0, (WIDE / 2 + 0.3 - Math.abs(slab.gate)) * 4)));
  };
  function under(stage: Parameters<Pass>[0]) {
    begin(top, stage);
    gl.uniform2i(top.u('u_grid'), cols, rows);
    gl.bindVertexArray(grid);
    gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_INT, 0);
    begin(side, stage);
    gl.uniform1i(side.u('u_steps'), steps);
    gl.uniform1f(side.u('u_water'), 0);
    gl.bindVertexArray(studio.empty);
    gl.drawArrays(gl.TRIANGLES, 0, steps * 24);
  }
  function over(stage: Parameters<Pass>[0]) {
    gl.bindVertexArray(studio.empty);
    begin(water, stage);
    gl.uniform4fv(water.u('u_ship'), slab.ships);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.depthMask(false);
    begin(side, stage);
    gl.uniform1i(side.u('u_steps'), steps);
    gl.uniform1f(side.u('u_water'), 1);
    gl.drawArrays(gl.TRIANGLES, 0, steps * 24);
    begin(sheet, stage);
    gl.uniform1i(sheet.u('u_steps'), steps);
    gl.uniform1f(sheet.u('u_beam'), options.beam);
    gl.drawArrays(gl.TRIANGLES, 0, steps * 6);
    gl.depthMask(true);
  }
  return slab;
}
export const LIGHT = SUN;
