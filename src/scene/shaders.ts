// All drawing happens in two looks that share one model: a white clay model in
// the light theme, and a chart drawn in light on dark in the dark theme.
// `u_night` moves between them.

// Samplers default to low precision. Phones honour that, and a depth texture read
// at eleven bits turns every flat face into stripes, so ask for high precision.
const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
`;

export const MODEL_VS = `${HEAD}
layout(location=0) in vec3 a_pos;
layout(location=1) in vec4 a_nrm;
layout(location=2) in vec4 a_col;
uniform mat4 u_vp,u_model,u_light;
uniform float u_time;
out vec3 v_w,v_n,v_c;
out vec4 v_s;
flat out int v_m;
void main(){
  v_m=int(a_col.a*255.+.5);
  vec3 p=a_pos;
  if(v_m==6){
    float k=a_nrm.w*a_nrm.w;
    p.x+=k*(.075*sin(u_time*.8+p.z*2.+p.x)+.03*sin(u_time*1.7+p.x*5.));
    p.z+=k*.05*sin(u_time*.6+p.x*3.);
  }
  vec4 w=u_model*vec4(p,1.);
  v_w=w.xyz;
  // Dividing by the squared axis lengths keeps normals true when a model is squashed.
  mat3 m=mat3(u_model);v_n=m*(a_nrm.xyz/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
  v_c=a_col.rgb;v_s=u_light*w;
  gl_Position=u_vp*w;
}`;

export const MODEL_FS = `${HEAD}
in vec3 v_w,v_n,v_c;
in vec4 v_s;
flat in int v_m;
uniform vec3 u_sun,u_sunlight,u_eye;
uniform vec4 u_ping;
uniform float u_night,u_time,u_clip,u_cut,u_cast;
uniform highp sampler2DShadow u_shadow;
out vec4 o;
${NOISE}
float sun(vec3 n){
  vec3 q=v_s.xyz/v_s.w*.5+.5;
  if(q.x<0.||q.y<0.||q.x>1.||q.y>1.||q.z>1.)return 1.;
  float b=.0009+.0016*(1.-max(dot(n,u_sun),0.));
  vec2 t=1./vec2(textureSize(u_shadow,0));
  float s=0.;
  s+=texture(u_shadow,vec3(q.xy+t*vec2(-.9,-.4),q.z-b));
  s+=texture(u_shadow,vec3(q.xy+t*vec2(.4,-.9),q.z-b));
  s+=texture(u_shadow,vec3(q.xy+t*vec2(.9,.4),q.z-b));
  s+=texture(u_shadow,vec3(q.xy+t*vec2(-.4,.9),q.z-b));
  return mix(1.,s*.25,u_cast);
}
float rule(float v,float w){float f=fwidth(v);float d=abs(fract(v-.5)-.5)/max(f,1e-5);return (1.-smoothstep(w-.5,w+.5,d))*(1.-smoothstep(.22,.5,f));}
vec4 section(){
  float x=v_w.x,y=v_w.y,depth=v_c.r*12.;
  float s=y+.32*sin(x*.33+1.1)+.17*sin(x*.81+.4)-x*.055;
  float k=s/1.12,id=floor(k),f=fract(k);
  float kind=mod(id*1.7+9.,4.);
  vec2 p=vec2(x,y);
  float ink=0.;
  if(depth<.34){
    vec2 g=p*13.;g.x+=.5*mod(floor(g.y),2.);
    ink=1.-smoothstep(.1,.2,length(fract(g)-.5)-.16*(1.-depth/.34));
  }else if(kind<1.){
    vec2 g=p*6.2;g.x+=.5*mod(floor(g.y),2.);
    ink=(1.-smoothstep(.07,.13,length(fract(g)-.5)))*.85;
  }else if(kind<2.){
    float row=floor(p.y*7.);
    ink=rule(p.y*7.,.55)*step(.34,fract(p.x*1.6+row*.37));
  }else if(kind<3.){
    ink=rule((p.x+p.y)*4.4,.55);
  }else{
    float row=floor(p.y*4.);
    ink=max(rule(p.y*4.,.55),rule(p.x*2.+row*.5,.55)*.9);
  }
  float bed=1.-smoothstep(.6,1.7,min(f,1.-f)*1.12/max(fwidth(s),1e-5));
  vec3 day=mix(vec3(.885,.895,.895),vec3(.80,.822,.832),mod(id,2.));
  day=mix(day,vec3(.44,.49,.53),ink*.42);
  day=mix(day,vec3(.2,.24,.28),bed*.62);
  vec3 dark=mix(vec3(.066,.082,.099),vec3(.085,.105,.126),mod(id,2.));
  dark=mix(dark,vec3(.42,.50,.56),ink*.34);
  dark=mix(dark,vec3(.62,.70,.75),bed*.5);
  // The profile line: the one stroke a section drawing cannot do without.
  float lip=1.-smoothstep(1.4,2.6,depth/max(fwidth(depth),1e-5));
  vec3 c=mix(day,dark,u_night);
  c=mix(c,mix(vec3(.075,.09,.105),vec3(1.,.9,.12),u_night),lip);
  return vec4(c,1.);
}
void main(){
  if(u_clip>.5&&v_w.y<-.012)discard;
  // Far water is drawn thin, so nothing may stand below it.
  if(v_w.z<-14.&&v_w.y<0.)discard;
  // The range rises out of a flat sheet; seen from above, its edge would show as a band.
  if(v_m==1&&v_w.z<-50.&&v_w.y<.03)discard;
  if(v_m==5){o=section();return;}
  vec3 view=normalize(u_eye-v_w);
  vec3 n=normalize(v_n);
  if(dot(n,view)<0.)n=-n;
  vec3 tint=pow(v_c,vec3(2.2));
  float ndl=max(dot(n,u_sun),0.);
  float lit=ndl*(ndl>0.?sun(n):0.);
  float up=n.y*.5+.5;
  vec3 amb=mix(vec3(.175,.19,.205),vec3(.335,.365,.395),up);
  amb+=vec3(.052,.05,.046)*max(dot(n,normalize(vec3(.8,-.15,.5))),0.);
  vec3 light=u_sunlight*lit+amb;
  float fres=pow(1.-max(dot(n,view),0.),4.);
  vec3 r=reflect(-view,n);
  float spark=pow(max(dot(r,u_sun),0.),36.)*step(.001,lit);
  vec3 day=tint*light;
  vec3 dark;
  float lum=dot(tint,vec3(.3,.59,.11));
  // Night: faces sink to graphite, so lines and signal colour carry the drawing.
  dark=vec3(.011,.0145,.019)+lum*vec3(.052,.066,.082)*(light*1.25);
  if(v_m==1){
    float h=v_w.y;
    float steep=1.-n.y;
    float dist=length(u_eye-v_w);
    bool range=v_w.z<-50.;
    float far=range?max(smoothstep(60.,85.,dist),.62):0.;
    float gap=range?1.15:5.;
    float a=rule(h*gap,.5),b=rule(h*gap*.2,.95);
    float grain=vn(v_w.xz*9.)*.5+vn(v_w.xz*23.)*.5;
    day*=.93+.12*grain;
    float hatch=rule((v_w.x*.7+v_w.y*1.3+v_w.z*.5)*6.,.5)*smoothstep(.3,.75,steep)*(1.-lit)*.35*(1.-far);
    day=mix(day,vec3(.07,.095,.12),max(a*.25,max(b*.5,hatch))*(1.-far*.5));
    dark=mix(dark,vec3(.20,.27,.33),max(a*.34,b*.8)*(1.-far*.45));
    if(h<.16&&h>-.02){float foam=smoothstep(.16,.02,h+.05*vn(v_w.xz*7.+u_time*.2));day=mix(day,vec3(.93),foam*.5);}
    vec3 haze=mix(vec3(.80,.83,.845),vec3(.028,.036,.045),u_night);
    day=mix(day,haze,far*.8);dark=mix(dark,haze,far*.55);
  }else if(v_m==2){
    day+=vec3(.5,.54,.58)*(spark*.5+fres*.14)+vec3(.02)*up;
    dark+=vec3(.06,.075,.09)*(fres+.25*up);
  }else if(v_m==3){
    day=tint*(light*.86+.2)+spark*.12;
    dark=tint*(.4+.34*light)+vec3(.02,.012,0.);
  }else if(v_m==4){
    float sky=smoothstep(-.1,.55,r.y+.1*sin(r.x*7.));
    day=mix(vec3(.018,.035,.052),vec3(.38,.49,.58),sky*.5+fres*.5)+spark*.4;
    dark=vec3(1.,.72,.16)*(.5+.22*sin(v_w.x*9.+v_w.y*5.));
  }else if(v_m==8){
    float sky=smoothstep(0.,.8,r.y);
    day=mix(vec3(.012,.03,.055),vec3(.16,.26,.36),sky*.6+fres*.6)+spark*.5;
    dark=vec3(.012,.024,.038)+vec3(.05,.08,.11)*sky;
  }else if(v_m==7){
    day=tint*(light*.8+.3);dark=tint*.9;
  }else if(v_m==0){
    float grain=h21(floor(v_w.xy*90.)+floor(v_w.z*90.));
    day*=.975+.05*grain;
  }
  vec3 c=mix(day,dark,u_night);
  // Air: whatever stands across the water is paler from here than from close by.
  if(v_m!=1){
    float air=smoothstep(50.,92.,1./gl_FragCoord.w);
    c=mix(c,mix(vec3(.80,.83,.845),vec3(.028,.036,.045),u_night),air*mix(.78,.6,u_night));
  }
  // Seen through the cut face: the water takes colour with distance and depth.
  if(v_w.y<0.&&u_clip<.5){
    float behind=max(u_cut-v_w.z,0.),deep=-v_w.y;
    float k=1.-exp(-(behind*.115+deep*.035));
    vec3 sea=mix(mix(vec3(.60,.70,.755),vec3(.40,.51,.58),smoothstep(0.,7.,deep)),vec3(.012,.03,.042),u_night);
    c=mix(c,sea,k*mix(.86,.8,u_night)*(v_m==3?.42:1.));
    float ca=vn(v_w.xz*2.3+vec2(u_time*.13,-u_time*.1))-vn(v_w.xz*2.1-vec2(u_time*.1,u_time*.09)+4.);
    float caustic=(1.-smoothstep(.0,.055,abs(ca)))*exp(-deep*.42)*up;
    c+=caustic*mix(vec3(.11,.115,.11),vec3(.02,.034,.042),u_night);
    if(u_ping.w>0.){
      float q=distance(v_w,u_ping.xyz)-u_ping.w;
      float ring=smoothstep(-.42,0.,q)*(1.-smoothstep(0.,.035,q));
      float fade=exp(-u_ping.w*.17);
      bool own=v_m==3;
      c=mix(c,mix(vec3(1.,.76,.0),vec3(1.,.84,.06),u_night),ring*fade*(own?.95:.6));
    }
  }
  o=vec4(pow(max(c,0.),vec3(1./2.2)),1.);
}`;

export const DEPTH_FS = `${HEAD}void main(){}`;

export const INK_VS = `${HEAD}
layout(location=0) in vec3 a_pos;
layout(location=1) in vec4 a_col;
uniform mat4 u_vp,u_model;
out vec4 v_c;out vec3 v_w;
void main(){vec4 w=u_model*vec4(a_pos,1.);v_w=w.xyz;v_c=a_col;gl_Position=u_vp*w;}`;

export const INK_FS = `${HEAD}
in vec4 v_c;in vec3 v_w;
uniform float u_night,u_cut;
out vec4 o;
void main(){
  if(v_w.z<-14.&&v_w.y<0.)discard;
  float a=v_c.a*mix(.62,.78,u_night);
  if(v_w.y<0.)a*=exp(-max(u_cut-v_w.z,0.)*.16);
  a*=1.-smoothstep(48.,84.,1./gl_FragCoord.w)*.72;
  vec3 c=mix(v_c.rgb,vec3(.80,.88,.92),u_night);
  o=vec4(c*a,a);
}`;

/** Water: one program for the open surface and for the cut face. */
export const WATER_VS = `${HEAD}
layout(location=0) in vec3 a_pos;
uniform mat4 u_vp;
out vec3 v_w;
void main(){v_w=a_pos;gl_Position=u_vp*vec4(a_pos,1.);}`;

export const WATER_FS = `${HEAD}
in vec3 v_w;
uniform vec3 u_eye;
uniform vec4 u_ping;
uniform vec2 u_size;
uniform float u_night,u_time,u_face,u_cut;
uniform sampler2D u_mirror;
out vec4 o;
${NOISE}
float rule(float v,float w){float f=fwidth(v);float d=abs(fract(v-.5)-.5)/max(f,1e-5);return 1.-smoothstep(w-.5,w+.5,d);}
void main(){
  vec3 c;float a;
  if(u_face>.5){
    float deep=-v_w.y;
    vec3 day=mix(vec3(.66,.755,.80),vec3(.43,.54,.61),smoothstep(0.,6.5,deep));
    vec3 dark=mix(vec3(.10,.17,.21),vec3(.03,.055,.075),smoothstep(0.,6.5,deep));
    c=mix(day,dark,u_night);
    a=mix(.2,.32,u_night)+.12*smoothstep(0.,6.5,deep);
    float level=rule(v_w.y,.5);
    float dash=step(.5,fract(v_w.x*2.5));
    c=mix(c,mix(vec3(.16,.21,.25),vec3(.62,.75,.82),u_night),level*dash*.55);a=max(a,level*dash*.36);
    if(u_ping.w>0.){
      float q=distance(v_w,u_ping.xyz)-u_ping.w;
      float w=fwidth(q);
      float ring=1.-smoothstep(w*.6,w*1.7,abs(q));
      ring=max(ring,(1.-smoothstep(w*.4,w*1.2,abs(q+.34)))*.45);
      float fade=exp(-u_ping.w*.2);
      c=mix(c,mix(vec3(.10,.12,.13),vec3(1.,.9,.1),u_night),ring*fade);a=max(a,ring*fade*.85);
    }
    float lip=1.-smoothstep(1.,2.1,deep/max(fwidth(deep),1e-5));
    c=mix(c,mix(vec3(.10,.13,.16),vec3(.86,.94,.97),u_night),lip);a=max(a,lip*.92);
  }else{
    vec3 view=u_eye-v_w;float dist=length(view);view/=dist;
    vec2 p=v_w.xz;
    float w1=vn(p*vec2(1.1,3.6)+vec2(u_time*.16,u_time*.3));
    float w2=vn(p*vec2(2.4,8.2)-vec2(u_time*.22,-u_time*.36)+7.);
    float wave=w1*.62+w2*.38;
    vec2 uv=gl_FragCoord.xy/u_size;
    float far=smoothstep(16.,62.,dist);
    uv.x+=(wave-.5)*.013*(1.-far*.7);
    uv.y+=(w2-.5)*.02*(1.-far*.8);
    vec4 m=texture(u_mirror,uv);
    vec3 open=mix(mix(vec3(.865,.895,.91),vec3(.94,.95,.95),far),mix(vec3(.052,.075,.092),vec3(.04,.055,.068),far),u_night);
    c=mix(open,m.rgb,m.a*mix(.5,.62,u_night));
    float line=rule(wave*5.,.55)*(1.-far);
    c=mix(c,mix(vec3(.45,.54,.60),vec3(.50,.64,.72),u_night),line*mix(.3,.26,u_night));
    float glint=smoothstep(.80,.9,w2)*(1.-far);
    c=mix(c,mix(vec3(1.),vec3(.8,.9,.95),u_night),glint*mix(.6,.28,u_night));
    a=1.-smoothstep(30.,78.,dist)*.96;
  }
  o=vec4(c*a,a);
}`;

/** Screen-facing strokes: tether, acoustic links, radio hop. One instance per segment. */
export const STROKE_VS = `${HEAD}
layout(location=0) in vec3 a_a;
layout(location=1) in vec3 a_b;
layout(location=2) in vec4 a_p;
uniform mat4 u_vp;
uniform vec2 u_size;
uniform float u_px;
out float v_u,v_side;flat out float v_kind;out vec3 v_w;
void main(){
  float e=float(gl_VertexID&1),s=float((gl_VertexID>>1)&1)*2.-1.;
  vec4 A=u_vp*vec4(a_a,1.),B=u_vp*vec4(a_b,1.);
  vec2 d=normalize((B.xy/B.w-A.xy/A.w)*u_size+1e-6);
  vec4 q=mix(A,B,e);
  q.xy+=vec2(-d.y,d.x)*s*a_p.z*u_px/u_size*q.w;
  v_u=mix(a_p.x,a_p.y,e);v_side=s;v_kind=a_p.w;v_w=mix(a_a,a_b,e);
  gl_Position=q;
}`;

export const STROKE_FS = `${HEAD}
in float v_u,v_side;flat in float v_kind;in vec3 v_w;
uniform float u_night,u_time;
out vec4 o;
void main(){
  vec3 y=mix(vec3(1.,.82,0.),vec3(1.,.9,.12),u_night),ink=mix(vec3(.09,.11,.13),vec3(.72,.83,.88),u_night);
  float edge=1.-smoothstep(.55,1.,abs(v_side));
  vec3 c;float a;
  if(v_kind<.5){c=y*(1.-.28*smoothstep(0.,1.,-v_side));a=edge;}
  else{
    float flow=fract(v_u*1.-u_time*(v_kind<1.5?.17:.22));
    float dash=step(.42,fract(v_u*(v_kind<1.5?26.:34.)));
    float pulse=smoothstep(.1,0.,flow)*step(0.,flow);
    c=mix(ink,y,pulse);
    a=max(dash*mix(.46,.5,u_night)*(1.-smoothstep(.25,.5,abs(v_side))),pulse*edge);
  }
  o=vec4(c*a,a);
}`;

/** Light: the lamp beams and the vehicle's floodlight. */
export const BEAM_VS = `${HEAD}
uniform mat4 u_vp;
uniform vec3 u_from,u_dir,u_eye;
uniform vec2 u_span;
uniform float u_len;
out vec2 v_q;
void main(){
  float e=float(gl_VertexID&1),s=float((gl_VertexID>>1)&1)*2.-1.;
  vec3 p=u_from+u_dir*u_len*e;
  vec3 side=normalize(cross(u_dir,u_eye-p));
  p+=side*s*mix(u_span.x,u_span.y,e);
  v_q=vec2(e,s*mix(u_span.x,u_span.y,e)/u_span.y);
  gl_Position=u_vp*vec4(p,1.);
}`;

export const BEAM_FS = `${HEAD}
in vec2 v_q;
uniform vec2 u_span;
uniform float u_gain;
out vec4 o;
void main(){
  float w=mix(u_span.x,u_span.y,v_q.x)/u_span.y;
  float side=1.-smoothstep(.1,1.,abs(v_q.y)/max(w,1e-3));
  float a=side*pow(1.-v_q.x,1.5)*u_gain;
  o=vec4(vec3(1.,.87,.3)*a,a*.12);
}`;

export const QUAD_VS = `${HEAD}out vec2 v_uv;void main(){v_uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(v_uv*2.-1.,0.,1.);}`;

/** Final pass: contact shade, silhouettes, a slightly loose colour register, dot fade. */
export const PRINT_FS = `${HEAD}
in vec2 v_uv;
uniform sampler2D u_color,u_depth;
uniform mat4 u_inverse;
uniform vec2 u_size,u_clipz;
uniform float u_cut;
uniform vec4 u_fadeX;
uniform vec4 u_fadeY;
uniform float u_px,u_unit,u_dist,u_night,u_shift;
out vec4 o;
float raw(vec2 p){return texture(u_depth,p).r;}
float view(float d){return u_clipz.x*u_clipz.y/(u_clipz.y-d*(u_clipz.y-u_clipz.x));}
void main(){
  vec2 t=1./u_size;
  // The hero's camera stands so far off that one scale does for the whole depth. A near one needs its own.
  float d=raw(v_uv),z=view(d),unit=u_dist>0.?u_unit*u_dist/z:u_unit;
  vec2 off=vec2(.93,.36)*t*u_px*u_shift;
  vec4 c=texture(u_color,v_uv);
  vec4 l4=texture(u_color,v_uv-off),r4=texture(u_color,v_uv+off);
  c.r=mix(c.r,l4.r+max(c.a-l4.a,0.)*c.r,.85);c.b=mix(c.b,r4.b+max(c.a-r4.a,0.)*c.b,.85);
  // Silhouettes. Raw depth is linear in screen space on any plane, so the
  // second difference is zero on faces and jumps only where the form breaks.
  vec2 e=t*u_px*.72;
  float dr=raw(v_uv+vec2(e.x,0.)),dl=raw(v_uv-vec2(e.x,0.)),du=raw(v_uv+vec2(0.,e.y)),dd=raw(v_uv-vec2(0.,e.y));
  float k=abs(dr+dl-2.*d)+abs(du+dd-2.*d);
  // Creases weigh more as pixels grow, so a coarse canvas needs a higher bar.
  float bar=max(1.,72./unit);
  float line=smoothstep(.05*bar,.22*bar,k*z*z/u_clipz.x);
  line*=1.-smoothstep(46.,74.,z)*.72;
  // Out there sea and sky are one: the far end of the water draws no line.
  line*=1.-smoothstep(107.,111.,view(min(d,min(min(dr,dl),min(du,dd)))));
  // Lines lose weight with the water in front of them.
  vec4 wp=u_inverse*vec4(v_uv*2.-1.,d*2.-1.,1.);wp/=wp.w;
  if(d<.9999&&wp.y<-.02)line*=mix(.34,1.,exp(-max(u_cut-wp.z,0.)*.3));
  // Contact shade from opposite pairs, which cancels the slope of the surface.
  float ao=0.;
  if(d<.9999){
    // Eight pairs at eight distances, so no single one shows up as a shifted copy.
    // The far shore is a smaller model and takes a smaller reach.
    float reach=wp.z<-14.?.6:1.;
    for(int i=0;i<8;i++){
      float g=float(i)*.3927+.15,R=mix(.06,.28,fract(float(i)*.625+.1))*reach;
      vec2 q=vec2(cos(g),sin(g))*R*unit*t;
      float a=z-view(raw(v_uv+q)),b=z-view(raw(v_uv-q));
      // Both sides nearer means a real recess; one side only is just a thin part passing in front.
      float s=min(a,b)*1.7+clamp(max(a,b),0.,R)*.24;
      ao+=smoothstep(R*.1,R*1.25,s)*(1.-smoothstep(R*1.8,R*4.2,max(abs(a),abs(b))));
    }
    ao*=.125;
  }
  vec3 rgb=c.rgb;
  rgb*=1.-ao*mix(.62,.5,u_night);
  vec3 pen=mix(vec3(.085,.105,.125),vec3(.74,.84,.89),u_night);
  float al=max(c.a,line*.8);
  rgb=mix(rgb,pen*al,line*mix(.58,.58,u_night));
  // Light adds colour without cover. Premultiplied colour above alpha is undefined: Safari wraps it to blue.
  al=max(al,max(rgb.r,max(rgb.g,rgb.b)));
  // Dot fade towards the type and the page edges.
  float m=smoothstep(u_fadeX.x,u_fadeX.y,v_uv.x)*(1.-smoothstep(u_fadeX.z,u_fadeX.w,v_uv.x))*smoothstep(u_fadeY.x,u_fadeY.y,v_uv.y)*(1.-smoothstep(u_fadeY.z,u_fadeY.w,v_uv.y));
  if(m<.999){
    vec2 g=mat2(.7071,-.7071,.7071,.7071)*gl_FragCoord.xy/(u_px*4.6);
    float r=length(fract(g)-.5);
    m=smoothstep(r-.09,r+.09,m*.92-.1);
  }
  o=vec4(rgb,al)*m;
}`;
