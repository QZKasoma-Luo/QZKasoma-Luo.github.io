// Shaders shared by the Explore scenes. Same two looks as the hero: white clay on
// paper by day, a chart in light on dark by night (`u_night`). Exhibits use a third,
// STUDIO: painted metal, rubber and glass under soft boxes.
// A scene can add its own GLSL through the hooks `dress`, `air` and `veil`.

export const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;

export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float rule(float v,float w){float f=fwidth(v);float d=abs(fract(v-.5)-.5)/max(f,1e-5);return (1.-smoothstep(w-.5,w+.5,d))*(1.-smoothstep(.22,.5,f));}
`;

export const MODEL_VS = `${HEAD}
layout(location=0) in vec3 a_pos;
layout(location=1) in vec4 a_nrm;
layout(location=2) in vec4 a_col;
uniform mat4 u_vp,u_model,u_light;
uniform float u_time;
out vec3 v_w,v_n,v_c,v_o,v_on;
out vec4 v_s;
out float v_k;
flat out int v_m;
void main(){
  v_m=int(a_col.a*255.+.5);
  vec3 p=a_pos;
  if(v_m==17)p.xz+=a_nrm.w*a_nrm.w*.02*vec2(sin(u_time*1.1+p.x*3.+p.z),cos(u_time*.9+p.z*3.));
  if(v_m==6){
    float k=a_nrm.w*a_nrm.w;
    p.x+=k*(.075*sin(u_time*.8+p.z*2.+p.x)+.03*sin(u_time*1.7+p.x*5.));
    p.z+=k*.05*sin(u_time*.6+p.x*3.);
  }
  vec4 w=u_model*vec4(p,1.);
  v_w=w.xyz;v_o=a_pos;v_on=a_nrm.xyz;v_k=a_nrm.w;
  mat3 m=mat3(u_model);v_n=m*(a_nrm.xyz/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
  v_c=a_col.rgb;v_s=u_light*w;
  gl_Position=u_vp*w;
}`;

export const DEPTH_FS = `${HEAD}
in vec3 v_w,v_n,v_c,v_o,v_on;in vec4 v_s;in float v_k;flat in int v_m;
uniform float u_time;
//DECLARE
//CUT
void main(){if(cutaway())discard;}`;

/** Share of the key light that reaches a surface. Needs v_s, u_sun, u_soft and u_shadow. */
export const SUN = `
float sun(vec3 n){
  vec3 q=v_s.xyz/v_s.w*.5+.5;
  if(q.x<0.||q.y<0.||q.x>1.||q.y>1.||q.z>1.)return 1.;
  float b=.0007+.0018*(1.-max(dot(n,u_sun),0.));
  vec2 t=u_soft/vec2(textureSize(u_shadow,0));
  float s=0.,a=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  for(int i=0;i<10;i++){float r=sqrt((float(i)+.5)/10.),g=a+float(i)*2.39996;s+=texture(u_shadow,vec3(q.xy+t*r*vec2(cos(g),sin(g)),q.z-b));}
  vec2 e=min(q.xy,1.-q.xy);
  return mix(1.,s*.1,smoothstep(0.,.04,min(e.x,e.y)));
}
`;

/**
 * Light of the exhibit room: env() is what a surface mirrors, bounce() what falls on it
 * from all sides. A scene that has a room of its own brings both (`sky`).
 */
const ROOM = `
// A studio: one large box overhead, a tall strip on either side, a low bounce from the floor.
float box(vec3 d,vec3 l,vec3 u,vec2 size,float b){
  vec3 v=cross(l,u);float z=dot(d,l);if(z<=.02)return 0.;
  vec2 p=abs(vec2(dot(d,u),dot(d,v))/z);
  return smoothstep(size.x+b,size.x-b,p.x)*smoothstep(size.y+b,size.y-b,p.y);
}
vec3 env(vec3 d,float rough){
  float b=.03+rough*1.1,k=1./(1.+rough*1.6);
  vec3 c=mix(vec3(.02,.023,.028),vec3(.11,.125,.14),smoothstep(-.35,.9,d.y));
  c+=vec3(1.25,1.22,1.16)*box(d,normalize(vec3(-.25,1.,.28)),normalize(vec3(1.,.25,0.)),vec2(.74,.46),b)*k*1.35;
  c+=vec3(.78,.9,1.04)*box(d,normalize(vec3(1.,.16,.12)),vec3(0.,0.,1.),vec2(.2,1.05),b)*k*1.15;
  c+=vec3(1.,.95,.88)*box(d,normalize(vec3(-1.,.12,.42)),normalize(vec3(.42,0.,1.)),vec2(.3,.82),b)*k*.9;
  c+=vec3(.5,.56,.62)*box(d,normalize(vec3(.1,.22,-1.)),vec3(1.,0.,0.),vec2(1.3,.16),b)*k*.8;
  c+=vec3(.10,.095,.085)*smoothstep(0.,-1.,d.y);
  return c;
}
vec3 bounce(vec3 n){
  return mix(vec3(.075,.072,.07),vec3(.34,.37,.41),n.y*.5+.5)+vec3(.13,.15,.17)*pow(max(dot(n,vec3(.97,.18,.14)),0.),2.)+vec3(.16,.15,.14)*pow(max(dot(n,vec3(-.9,.1,.42)),0.),2.);
}`;
export const FILM = `
vec3 film(vec3 x){x*=.92;return clamp((x*(2.35*x+.04))/(x*(2.2*x+.62)+.12),0.,1.);}
`;
/** The same light and film for glass that a scene draws itself. */
export const SKY = ROOM + FILM;

/** rough, metal, coat per material id (see pen.ts). */
const MATERIALS = `
const vec3 MATTER[24]=vec3[24](
  vec3(.62,0.,0.),vec3(.95,0.,0.),vec3(.34,.85,0.),vec3(.42,0.,.5),vec3(.08,0.,1.),vec3(.9,0.,0.),vec3(.9,0.,0.),vec3(.4,0.,.5),
  vec3(.12,0.,1.),vec3(.78,0.,0.),vec3(.3,1.,0.),vec3(.1,1.,0.),vec3(.36,0.,1.),vec3(.2,0.,1.),vec3(.26,1.,0.),vec3(.5,0.,0.),
  vec3(.7,0.,0.),vec3(.85,0.,0.),vec3(.9,0.,0.),vec3(.05,0.,1.),vec3(.95,0.,0.),vec3(.45,0.,.3),vec3(.95,0.,0.),vec3(.6,0.,0.));
`;

export const model = (chunk: { declare?: string; cut?: string; dress?: string; air?: string; veil?: string; studio?: boolean; sky?: string } = {}) => `${HEAD}
${chunk.studio ? '#define STUDIO' : ''}
in vec3 v_w,v_n,v_c,v_o,v_on;
in vec4 v_s;
in float v_k;
flat in int v_m;
uniform vec3 u_sun,u_eye,u_sunlight;
uniform vec4 u_tint;
uniform float u_night,u_time,u_soft,u_clip,u_glow;
uniform highp sampler2DShadow u_shadow;
out vec4 o;
${NOISE}${MATERIALS}
struct Surf{vec3 tint;float rough;float metal;float coat;vec3 glow;float lit;};
${chunk.declare ?? ''}
${chunk.cut ?? 'bool cutaway(){return false;}'}
${SUN}${chunk.sky ?? ROOM}${FILM}${chunk.dress ?? 'void dress(inout Surf s,inout vec3 n,vec3 view){}'}
${chunk.air ?? 'vec3 air(vec3 c,vec3 n,float lit){return c;}'}
${chunk.veil ?? 'float veil(){return 1.;}'}
void main(){
  if(cutaway())discard;
  if(u_clip>.5&&v_w.y<-.01)discard;
  vec3 view=normalize(u_eye-v_w),n=normalize(v_n);
  if(dot(n,view)<0.)n=-n;
  vec3 raw=v_c;
  vec3 m=MATTER[min(v_m,23)];
  Surf s=Surf(pow(mix(raw,u_tint.rgb,u_tint.a),vec3(2.2)),m.x,m.y,m.z,vec3(0.),1.);
  if(v_m==0||v_m==16){float g=h21(floor(v_o.xy*90.)+floor(v_o.z*90.));s.tint*=mix(.975+.05*g,1.,u_night);}
  dress(s,n,view);
  float ndl=max(dot(n,u_sun),0.);
  float lit=ndl*(ndl>0.?sun(n):0.)*s.lit;
  float up=n.y*.5+.5,nv=max(dot(n,view),0.);
  vec3 r=reflect(-view,n),c;
#ifdef STUDIO
  vec3 F0=mix(vec3(.04),s.tint,s.metal);
  vec3 F=F0+(max(vec3(1.-s.rough),F0)-F0)*pow(1.-nv,5.);
  c=s.tint*(1.-s.metal)*(u_sunlight*lit*1.5+bounce(n));
  // Highlight of the key light
  vec3 h=normalize(view+u_sun);float a2=pow(max(s.rough,.06),4.),nh=max(dot(n,h),0.),dd=nh*nh*(a2-1.)+1.;
  float hi=a2/(3.1416*dd*dd)*.25/max(.2,nv*.5+ndl*.5);
  c+=F*min(hi,14.)*lit*u_sunlight;
  c+=env(r,s.rough)*F*mix(.9,1.15,s.metal);
  if(s.coat>0.){float f=.04+.96*pow(1.-nv,5.);c=mix(c,env(r,.05),f*s.coat*.9);c+=vec3(1.1)*pow(nh,700.)*lit*s.coat*2.;}
  c+=s.glow;
  c=air(c,n,lit);
  c=film(c);
#else
  vec3 amb=mix(vec3(.175,.19,.205),vec3(.335,.365,.395),up)+vec3(.052,.05,.046)*max(dot(n,normalize(vec3(.8,-.15,.5))),0.);
  vec3 light=u_sunlight*lit+amb;
  float fres=pow(1.-nv,4.),lum=dot(s.tint,vec3(.3,.59,.11));
  float spark=pow(max(dot(r,u_sun),0.),mix(90.,9.,s.rough))*step(.001,lit);
  vec3 day=s.tint*light;
  vec3 dark=vec3(.011,.0145,.019)+lum*vec3(.052,.066,.082)*(light*1.25);
  if(s.metal>.5||s.coat>.2){
    float sky=smoothstep(-.1,.7,r.y+.1*sin(r.x*5.));
    vec3 mirror=mix(vec3(.16,.18,.2),vec3(.82,.87,.9),sky);
    float k=mix(fres*.6+.04*s.coat,.42,s.metal)*(1.-s.rough*.6);
    day=mix(day,mirror*mix(vec3(1.),s.tint*1.6,s.metal),k)+vec3(1.)*spark*.35*(1.-s.rough);
    dark+=vec3(.06,.075,.09)*(fres+.25*up)*(s.metal+.5*s.coat);
  }
  if(v_m==3||v_m==7){day=s.tint*(light*.86+.2)+spark*.12;dark=s.tint*(v_m==7?vec3(.85):.4+.34*light);}
  c=mix(day,dark,u_night)+s.glow;
  c=air(c,n,lit);
#endif
  float a=veil();
  o=vec4(clamp(pow(max(c,0.),vec3(1./2.2)),0.,1.)*a,a);
}`;

export const INK_VS = `${HEAD}
layout(location=0) in vec3 a_pos;
layout(location=1) in vec4 a_col;
uniform mat4 u_vp,u_model;
out vec4 v_c;out vec3 v_w,v_o;
void main(){vec4 w=u_model*vec4(a_pos,1.);v_w=w.xyz;v_o=a_pos;v_c=a_col;gl_Position=u_vp*w;}`;

export const ink = (chunk: { declare?: string; inkcut?: string; inkpen?: string } = {}) => `${HEAD}
in vec4 v_c;in vec3 v_w,v_o;
uniform float u_night,u_time,u_ink;
uniform vec2 u_haze;
out vec4 o;
${chunk.declare ?? ''}
${chunk.inkcut ?? 'float thin(){return 1.;}'}
${chunk.inkpen ?? 'vec3 pen(vec3 c){return c;}'}
void main(){
  float a=v_c.a*u_ink*mix(.62,.78,u_night)*thin();
  if(a<.004)discard;
  a*=1.-smoothstep(u_haze.x,u_haze.y,1./gl_FragCoord.w)*.9;
  vec3 c=pen(mix(v_c.rgb,vec3(.80,.88,.92),u_night));
  o=vec4(c*a,a);
}`;

/** Screen-facing strokes, one instance per segment. Kinds: 0 solid, 1 dashes with a running pulse, 2 dots, 3 solid that fades along its length. */
export const STROKE_VS = `${HEAD}
layout(location=0) in vec3 a_a;
layout(location=1) in vec3 a_b;
layout(location=2) in vec4 a_p;
layout(location=3) in vec4 a_c;
uniform mat4 u_vp;
uniform vec2 u_size;
uniform float u_px;
out float v_u,v_side;out vec4 v_c;flat out float v_kind;
void main(){
  float e=float(gl_VertexID&1),s=float((gl_VertexID>>1)&1)*2.-1.;
  vec4 A=u_vp*vec4(a_a,1.),B=u_vp*vec4(a_b,1.);
  // Both ends stay in front of the lens, or the stroke would flip over.
  if(A.w<.02||B.w<.02){gl_Position=vec4(2.,2.,2.,1.);v_u=0.;v_side=0.;v_c=vec4(0.);v_kind=0.;return;}
  vec2 d=normalize((B.xy/B.w-A.xy/A.w)*u_size+1e-6);
  vec4 q=mix(A,B,e);
  q.xy+=(vec2(-d.y,d.x)*s+d*(e*2.-1.)*.35)*a_p.z*u_px/u_size*q.w;
  v_u=mix(a_p.x,a_p.y,e);v_side=s;v_kind=a_p.w;v_c=a_c;
  gl_Position=q;
}`;

export const STROKE_FS = `${HEAD}
in float v_u,v_side;in vec4 v_c;flat in float v_kind;
uniform float u_night,u_time;
out vec4 o;
void main(){
  float edge=1.-smoothstep(.5,1.,abs(v_side)),a=v_c.a;
  vec3 c=v_c.rgb;
  if(v_kind<.5)a*=edge;
  else if(v_kind<1.5){
    float flow=fract(v_u-u_time*.17),dash=step(.42,fract(v_u*26.)),pulse=smoothstep(.1,0.,flow)*step(0.,flow);
    vec3 pen=mix(vec3(.09,.11,.13),vec3(.72,.83,.88),u_night);
    c=mix(pen,c,pulse);a*=max(dash*.5*(1.-smoothstep(.25,.5,abs(v_side))),pulse*edge);
  }else if(v_kind<2.5)a*=edge*step(.5,fract(v_u*20.));
  else a*=edge*smoothstep(0.,1.,v_u);
  o=vec4(c*a,a);
}`;

/** Round lights that add colour. One instance per light: place, size, colour. */
export const GLOW_VS = `${HEAD}
layout(location=0) in vec4 a_at;
layout(location=1) in vec4 a_col;
uniform mat4 u_vp;
uniform vec2 u_size;
uniform float u_unit;
out vec2 v_q;out vec4 v_c;
void main(){
  vec2 q=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1))*2.-1.;
  vec4 p=u_vp*vec4(a_at.xyz,1.);
  v_q=q;v_c=a_col;
  p.xy+=q*a_at.w*u_unit*2./u_size;
  gl_Position=p;
}`;
export const GLOW_FS = `${HEAD}
in vec2 v_q;in vec4 v_c;
out vec4 o;
void main(){
  float d=length(v_q);if(d>1.)discard;
  float a=(pow(1.-d,2.6)+.9*smoothstep(.16,.05,d))*v_c.a;
  o=vec4(v_c.rgb*a,a*.14);
}`;

export const QUAD_VS = `${HEAD}out vec2 v_uv;void main(){v_uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(v_uv*2.-1.,0.,1.);}`;

/** Final pass: contact shade, silhouettes, a slightly loose colour register, dot fade. */
export const PRINT_FS = `${HEAD}
in vec2 v_uv;
uniform sampler2D u_color,u_depth;
uniform vec2 u_size,u_clipz,u_haze;
uniform vec4 u_fadeX,u_fadeY;
uniform float u_px,u_unit,u_dist,u_night,u_shift,u_line,u_ao,u_reach,u_pen;
out vec4 o;
float raw(vec2 p){return texture(u_depth,p).r;}
float view(float d){return u_clipz.x*u_clipz.y/(u_clipz.y-d*(u_clipz.y-u_clipz.x));}
void main(){
  vec2 t=1./u_size;
  float d=raw(v_uv),z=view(d),unit=u_unit*u_dist/z;
  vec2 off=vec2(.93,.36)*t*u_px*u_shift;
  vec4 c=texture(u_color,v_uv);
  vec4 l4=texture(u_color,v_uv-off),r4=texture(u_color,v_uv+off);
  c.r=mix(c.r,l4.r+max(c.a-l4.a,0.)*c.r,.85);c.b=mix(c.b,r4.b+max(c.a-r4.a,0.)*c.b,.85);
  vec2 e=t*u_px*.72;
  float dr=raw(v_uv+vec2(e.x,0.)),dl=raw(v_uv-vec2(e.x,0.)),du=raw(v_uv+vec2(0.,e.y)),dd=raw(v_uv-vec2(0.,e.y));
  float k=abs(dr+dl-2.*d)+abs(du+dd-2.*d),nearest=min(d,min(min(dr,dl),min(du,dd))),zn=view(nearest);
  float bar=max(1.,72./(u_unit*u_dist/zn));
  float line=smoothstep(.05*bar,.22*bar,k*zn*zn/u_clipz.x)*u_line;
  line*=1.-smoothstep(u_haze.x,u_haze.y,zn)*.85;
  // No outline where nothing but thinning water meets the sky
  line*=smoothstep(.03,.3,max(c.a,max(l4.a,r4.a)));
  float ao=0.;
  if(d<.9999&&u_ao>0.){
    for(int i=0;i<8;i++){
      float g=float(i)*.3927+.15,R=mix(.06,.28,fract(float(i)*.625+.1))*u_reach;
      vec2 q=vec2(cos(g),sin(g))*R*unit*t;
      float a=z-view(raw(v_uv+q)),b=z-view(raw(v_uv-q));
      float s=min(a,b)*1.7+clamp(max(a,b),0.,R)*.24;
      ao+=smoothstep(R*.1,R*1.25,s)*(1.-smoothstep(R*1.8,R*4.2,max(abs(a),abs(b))));
    }
    ao*=.125;
  }
  vec3 rgb=c.rgb*(1.-ao*u_ao*mix(.62,.5,u_night));
  vec3 pen=mix(vec3(.085,.105,.125),vec3(.74,.84,.89),max(u_night,u_pen));
  float al=max(c.a,line*.8);
  rgb=mix(rgb,pen*al,line*.58);
  // Light adds colour without cover. Premultiplied colour above alpha is undefined: Safari wraps it to blue.
  al=max(al,max(rgb.r,max(rgb.g,rgb.b)));
  float m=smoothstep(u_fadeX.x,u_fadeX.y,v_uv.x)*(1.-smoothstep(u_fadeX.z,u_fadeX.w,v_uv.x))*smoothstep(u_fadeY.x,u_fadeY.y,v_uv.y)*(1.-smoothstep(u_fadeY.z,u_fadeY.w,v_uv.y));
  if(m<.999){
    vec2 g=mat2(.7071,-.7071,.7071,.7071)*gl_FragCoord.xy/(u_px*4.6);
    float r=length(fract(g)-.5);
    m=smoothstep(r-.09,r+.09,m*.92-.1);
  }
  o=vec4(rgb,al)*m;
}`;
