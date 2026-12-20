// What there is to see from inside the hall: space and the earth behind the window, the
// lights of the ceiling, the walls, the floor. A surface mirrors all of it from where it
// stands, so the lights slide over the car when it turns or drives. Pasted into the model
// shader, the floor, the glass and the view through the window.
import { DEEP, FLAT, HIGH, LINTEL, RIM, SIDE, TOP, WALL } from './plan';

const f = (v: number) => (Number.isInteger(v) ? `${v}.` : String(Number(v.toFixed(4))));

/**
 * u_gx, u_gy, u_gz: right, up and middle of the earth's disc, as directions. u_disc: its radius as a tangent.
 * u_dawn: the sun as seen on the disc. u_far: how soft the earth is. u_stars, u_shine: light of the stars and of the earth. u_hoop: middle of the hoop and its light. u_arch: how far along the car's
 * axis the arch stands, that axis (x, z), its light. u_lit: light in the six cabins. u_rings: light of the ceiling.
 */
export const LIGHT_DECLARE = `
uniform sampler2D u_clouds,u_ground;
uniform vec3 u_gx,u_gy,u_gz,u_dawn;
uniform float u_disc,u_far,u_rings,u_lit[6];
uniform vec4 u_hoop,u_arch;
uniform float u_stars,u_shine;
// The wall a place belongs to: how far along it, how far out, and its number
vec3 berth(vec2 p){
  float k=floor(atan(p.x,p.y)/${f(SIDE)}+3.),a=(k-2.5)*${f(SIDE)};vec2 u=vec2(sin(a),cos(a));
  return vec3(dot(p,vec2(-u.y,u.x)),dot(p,u),5.-k);
}
float cabin(float k){return k<-.5||k>5.5?0.:u_lit[int(k+.5)];}
// Behind a cabin's door, not merely beside it, and not yet outside the ship
float inside(vec3 at,float y){return step(11.02,at.y)*step(at.y,${f(WALL + DEEP + 0.02)})*step(abs(at.x),3.37)*step(y,3.77)*max(step(abs(at.x)+y,6.3),step(11.51,at.y))*step(-.5,at.z)*step(at.z,5.5);}
`;

/** The earth as it looks from a geostationary orbit, 6.61 radii from its middle. */
export const SPACE = `
// q: place on the disc, its edge at 1. Returns colour and cover. lod below 0: as fine as needed.
vec4 earth(vec2 q,float lod){
  float r=length(q),side=smoothstep(-.75,.8,dot(q/max(r,1e-4),u_dawn.xy)+u_dawn.z*.55);
  // The air above the edge
  float halo=exp(-max(r-1.,0.)*34.)*.5+exp(-max(r-1.,0.)*9.)*.13;
  vec4 c=vec4(vec3(.17,.46,1.)*halo*side*1.35,0.);
  if(r>=1.)return c;
  vec3 v=normalize(vec3(q*.1531,-1.));
  float b=6.61*v.z,h=b*b-42.6921;
  vec3 n=vec3(0.,0.,6.61)+v*(-b-sqrt(max(h,0.)));
  vec2 uv=vec2(atan(n.x,n.z)*.31831+.5,.5-asin(clamp(n.y,-1.,1.))*.31831),drift=vec2(.0012*sin(u_time*.03),0.);
  float w;vec3 g;
  if(lod<0.){w=texture(u_clouds,uv+drift,u_far).r;g=texture(u_ground,uv,u_far).rgb;}
  else{w=textureLod(u_clouds,uv,lod).r;g=textureLod(u_ground,uv,max(lod-1.,0.)).rgb;}
  g*=g;
  float sea=smoothstep(.02,0.,g.r-g.b*.55),high=dot(n,u_dawn),day=smoothstep(-.16,.5,high),low=1.-smoothstep(.1,.75,high),rim=1.-max(dot(n,-v),0.);
  vec3 ground=mix(g*1.5+.012,vec3(.010,.052,.135)+g*.5,sea);
  ground+=vec3(.75,.72,.62)*pow(max(dot(n,normalize(u_dawn-v)),0.),140.)*.22*sea;
  vec3 cloud=mix(vec3(.93,.96,1.),vec3(1.,.74,.5),low*day*.8);
  vec3 body=mix(ground,cloud,w*w*(3.-2.*w)*.94)*day;
  body+=vec3(.10,.34,.86)*pow(rim,2.6)*day*1.1+vec3(.02,.05,.10)*rim*rim*.25;
  return mix(c,vec4(body,1.),lod<0.?1.-smoothstep(1.-fwidth(r)*1.5,1.,r):1.);
}
vec4 disc(vec3 d,float lod){
  float z=dot(d,u_gz);
  return z<.02?vec4(0.):earth(vec2(dot(d,u_gx),dot(d,u_gy))/(z*u_disc),lod);
}
vec3 stars(vec3 d){
  // The size of a pixel comes from the direction itself, which has no seams, unlike the six faces.
  vec3 a=abs(d),c=vec3(0.);vec2 q;float face,e=length(fwidth(d))*.78;
  if(a.x>a.y&&a.x>a.z){q=d.yz/a.x;face=1.+step(0.,d.x);}else if(a.y>a.z){q=d.xz/a.y;face=3.+step(0.,d.y);}else{q=d.xy/a.z;face=5.+step(0.,d.z);}
  for(int i=0;i<2;i++){
    vec2 p=q*(i==0?34.:78.)+face*17.,id=floor(p);
    float k=h21(id+float(i)*3.1);
    vec2 at=vec2(h21(id+5.),h21(id+9.))*.7+.15;
    float w=max(e*(i==0?34.:78.),.012),s=smoothstep(w*1.6,w*.2,length(fract(p)-at));
    k=max(k-.7,0.)*3.3;c+=mix(vec3(.75,.86,1.),vec3(1.,.9,.74),h21(id+2.))*s*k*k*(i==0?1.1:.5);
  }
  return c;
}
// Straight out of the window
vec3 space(vec3 d){
  vec4 e=disc(d,-1.);
  return (vec3(.0035,.0055,.0105)+stars(d)*u_stars)*(1.-e.a)+e.rgb*u_shine;
}
`;

/** env(): what a surface mirrors. bounce(): what falls on it from all sides. */
export const HALL = `
float band(float v,float c,float w,float b){return smoothstep(c-w-b,c-w+b,v)*(1.-smoothstep(c+w-b,c+w+b,v));}
vec3 env(vec3 d,float rough){
  vec3 p=v_w;
  float b=.012+rough*1.15;
  float A=max(dot(d.xz,d.xz),1e-5),B=dot(p.xz,d.xz),C=dot(p.xz,p.xz)-${f(WALL * WALL)};
  float t=min((-B+sqrt(max(B*B-A*C,0.)))/A,60.);
  vec2 q=p.xz+d.xz*t;
  float h=p.y+d.y*t,w=b*t,ang=atan(q.x,q.y),aa=abs(ang);
  vec3 wall=mix(vec3(.62,.645,.665),vec3(.052,.06,.07),u_night)*mix(.72,1.12,smoothstep(0.,4.5,h));
  // Cabins: an open door, lit or not
  float k=ang/${f(SIDE)}+.5,c0=floor(k+.5),m=abs(k-c0)*${f(SIDE * WALL)};
  wall=mix(wall,mix(vec3(.30,.32,.34),vec3(.05,.058,.068),u_night)+vec3(1.,.98,.94)*cabin(3.-c0)*1.15,band(m,0.,2.85,w)*(1.-smoothstep(${f(LINTEL)}-w,${f(LINTEL)}+w,h)));
  // The posts between the walls carry a light each, the lintel a long one
  float post=${f((SIDE * WALL) / 2)}-m;
  wall+=vec3(1.,.99,.96)*3.2*band(post,0.,.10,w)*band(h,2.3,1.75,w);
  wall+=vec3(1.,.99,.96)*2.2*band(h,3.98,.09,w)+vec3(1.,.83,.05)*1.1*band(h,.14,.07,w);
  // The window, three walls wide, and the night behind it
  float far=smoothstep(-w*.09,w*.09,aa-${f(SIDE * 3)}),pane=far*band(h,3.05,2.3,w);
  if(pane>0.){
    vec3 night=vec3(.004,.006,.012)+disc(d,min(3.+rough*5.,7.)).rgb*u_shine*1.25;
    wall=mix(wall,mix(night,vec3(.06),band(post,0.,.16,w)),pane);
  }
  wall+=vec3(.93,.97,1.)*2.4*band(h,5.42,.05,w)*far;
  // The ceiling: rings of light over the table
  float tc=(${f(TOP)}-p.y)/max(d.y,1e-3),rc=length(p.xz+d.xz*tc),wc=b*tc;
  vec3 top=mix(vec3(.50,.52,.54),vec3(.03,.035,.041),u_night)*mix(1.,.6,smoothstep(2.,${f(FLAT)},rc));
  top+=vec3(1.,.985,.955)*u_rings*(4.6*band(rc,1.55,.34,wc)+3.4*band(rc,3.55,.15,wc)+2.6*band(rc,5.75,.22,wc));
  vec3 c=mix(wall,top,smoothstep(-w,w,h-${f((HIGH + TOP) / 2)}));
  // The floor: dark round the table, a ring of light under the car's sills
  float tf=p.y/max(-d.y,1e-3),rf=length(p.xz+d.xz*tf),wf=b*tf,deck=smoothstep(${f(RIM)}-wf,${f(RIM)}+wf,rf);
  vec3 low=mix(mix(vec3(.10,.105,.11),vec3(.44,.455,.465),deck),mix(vec3(.012,.015,.018),vec3(.05,.056,.064),deck),u_night);
  low+=vec3(.9,.96,1.)*1.9*band(rf,3.46,.09,wf)+vec3(.35,.9,1.)*.8*band(rf,2.86,.04,wf)+vec3(1.,.86,.05)*.5*band(rf,${f(RIM - 0.22)},.05,wf);
  c=mix(low,c,smoothstep(-w,w,h));
  // The hoop that floats above the car
  float th=(u_hoop.y-p.y)/(abs(d.y)<1e-4?1e-4:d.y);
  if(u_hoop.w>.01&&th>0.)c+=vec3(1.,.98,.94)*2.6*u_hoop.w*band(length(p.xz+d.xz*th-u_hoop.xz),3.05,.045,b*th);
  // The arch that runs along the car: half a ring of light, upright across its axis
  if(u_arch.w>.01){
    vec3 n=vec3(u_arch.y,0.,u_arch.z);
    float ta=(u_arch.x-dot(p,n))/dot(d,n);
    if(ta>0.){vec3 s=p+d*ta;c+=vec3(1.,.97,.88)*5.5*u_arch.w*band(length(s-n*u_arch.x),2.2,.07,b*ta)*smoothstep(-b*ta,b*ta,s.y);}
  }
  return c/(1.+rough*.35);
}
vec3 bounce(vec3 n){
  float up=n.y*.5+.5,r=length(v_w.xz);
  vec3 c=mix(mix(vec3(.19,.195,.20),vec3(.56,.575,.59),up),mix(vec3(.030,.034,.040),vec3(.125,.137,.152),up),u_night);
  // Blue light from the window
  c+=vec3(.10,.22,.42)*pow(max(dot(n,vec3(0.,.12,-.99)),0.),1.5)*mix(.35,.62,u_night);
  // The ring in the floor lights what stands over it from below
  c+=vec3(.55,.62,.66)*max(.35-n.y*.5,0.)*exp(-abs(r-3.2)*.8)*exp(-v_w.y*.9)*mix(.4,.55,u_night);
  vec3 at=berth(v_w.xz);
  float in_=inside(at,v_w.y)*smoothstep(${f(WALL - 0.05)},${f(WALL + 0.25)},at.y);
  if(in_>0.){float l=cabin(at.z);c=mix(c,mix(c*.35,vec3(.62,.63,.63)*(.55+.6*up),l),in_);}
  if(u_arch.w>.01){
    vec3 a=vec3(u_arch.y,0.,u_arch.z),q=v_w-a*u_arch.x;float s=dot(q,a);vec3 f=q-s*a;
    vec3 l=normalize(f+vec3(0.,1e-3,0.))*max(2.2-length(f),.1)-s*a;
    float k=dot(l,l);c+=vec3(1.,.95,.82)*u_arch.w*1.5*max(dot(n,l/sqrt(k)),0.)/(.35+k);
  }
  return c;
}
`;

/** Where the earth stands: bearing and height of its middle as seen from the hall, its tilt, its radius as a tangent. */
export function globe(yaw: number, pitch: number, roll: number, radius: number) {
  const z = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)], l = Math.hypot(z[0], z[2]), x = [-z[2] / l, 0, z[0] / l];
  const y = [x[1] * z[2] - x[2] * z[1], x[2] * z[0] - x[0] * z[2], x[0] * z[1] - x[1] * z[0]], c = Math.cos(roll), s = Math.sin(roll);
  return { u_gx: x.map((v, i) => v * c + y[i] * s), u_gy: y.map((v, i) => v * c - x[i] * s), u_gz: z, u_disc: radius };
}
