// How the car's materials take the light. Pasted into the model shader of this page
// (see kit/shaders.ts for the hooks it uses) and into the shader for its glass.
import { HEAD } from '../../kit/shaders';

export const COAT_DECLARE = `
// The paint as it is, and the one that replaces it; u_coat: from where on it has, and how bright that edge is;
// u_ruler: how far along the car a point in the hall lies
uniform vec3 u_paint,u_deep,u_paint2,u_deep2;
uniform float u_metal,u_metal2,u_lamps,u_brake;
uniform vec2 u_coat;
uniform vec4 u_ruler;`;

export const COAT = `
void coat(inout Surf s,inout vec3 n,vec3 view){
  float nv=max(dot(n,view),0.);
  if(v_m==24){
    // From inside, the panels are trim.
    if(dot(v_n,view)<0.){s=Surf(vec3(.011),.9,0.,0.,vec3(0.),1.);return;}
    // Clear coat over a layer that glows when faced and sinks into the dark at the edges
    float edge=dot(u_ruler,vec4(v_w,1.))-u_coat.x+(h21(floor(v_o.yz*46.)+floor(v_o.x*46.)*3.)-.5)*.16*u_coat.y,new=step(0.,edge);
    s.tint=mix(mix(u_deep,u_paint,pow(nv,1.25)),mix(u_deep2,u_paint2,pow(nv,1.25)),new);s.metal=mix(u_metal,u_metal2,new);s.rough=.36;s.coat=1.;
    // In the dark hall a pale paint would turn grey, so it gets more of the light there is.
    s.tint*=1.+u_night*smoothstep(.45,.72,dot(s.tint,vec3(.3,.59,.11)));
    s.glow+=vec3(1.,.86,.55)*u_coat.y*(exp(-abs(edge)*38.)*2.2+exp(-max(edge,0.)*5.)*new*.10);
    vec3 q=v_o*1400.,c=floor(q);
    float near=1.-smoothstep(.25,.9,length(fwidth(q)));
    if(near>0.){vec3 j=vec3(h21(c.xy+c.z*3.7),h21(c.yz+c.x*5.1),h21(c.zx+c.y*7.3))-.5;s.tint*=1.+near*.55*(pow(max(dot(normalize(n+j*.9),normalize(view+u_sun)),0.),12.)*3.-.35);}
  }
  else if(v_m==25){s.rough=.07;s.coat=1.;}
  else if(v_m==26){s.metal=1.;s.rough=.26;s.coat=.5;s.tint*=.8;}
  else if(v_m==27){
    // Rubber: a ribbed ring on the side wall
    float r=length(v_o.xy);
    s.rough=.82;s.tint*=1.+.35*smoothstep(.2,.8,abs(fract(atan(v_o.y,v_o.x)*70.)-.5)*2.)*step(.2985,r)*step(r,.3006);
  }
  else if(v_m==28){s.metal=1.;s.rough=.17;s.tint*=.72;}
  else if(v_m==29){s.rough=.58;s.coat=.06;}
  else if(v_m==30){s.metal=0.;s.rough=.3;s.tint*=.55;s.glow+=pow(v_c,vec3(2.2))*u_lamps*5.;}
  else if(v_m==31){s.rough=.3;s.glow+=pow(v_c,vec3(2.2))*(.35+u_lamps*6.5+u_brake*9.);}
  else if(v_m==32){s.rough=1.;}
  else if(v_m==33){s.tint=vec3(.02,.026,.03);s.rough=.06;s.coat=1.;s.glow+=vec3(1.,.98,.94)*u_lamps*9.*pow(nv,6.);}
}`;

/** Windows and lamp covers, drawn over everything else. Needs env() and film(). */
export const glassShader = (sky: string, declare = '') => `${HEAD}
in vec3 v_w,v_n,v_c,v_o,v_on;in vec4 v_s;in float v_k;flat in int v_m;
uniform vec3 u_eye,u_sun;
uniform float u_time,u_night,u_lamps,u_brake;
out vec4 o;
${declare}
${sky}
void main(){
  vec3 view=normalize(u_eye-v_w),n=normalize(v_n);
  float inner=step(dot(n,view),0.);
  if(inner>.5)n=-n;
  float nv=max(dot(n,view),0.),f=.04+.96*pow(1.-nv,5.);
  if(v_c.b>.8&&v_c.r<.2){
    // Water behind glass: a blue that takes a little of what is in it, and light that wanders through
    vec2 q=v_o.xy*2.6+v_o.z*1.9;float k=abs(vn(q+u_time*.22)+vn(q*1.7-u_time*.17)-1.);
    vec3 w=vec3(.02,.24,.34)*(.75+.35*v_o.y)+vec3(.30,.62,.66)*pow(max(1.-k*3.2,0.),3.)*smoothstep(.4,2.,v_o.y)*.35;
    o=vec4(w*.55,.30);return;
  }
  vec3 tint=pow(v_c,vec3(2.2)),c=env(reflect(-view,n),.0)*f*mix(1.5,.25,inner);
  float a;
  if(v_c.r>.9){a=.03+f*.5;c*=1.1;}
  else if(v_c.r>.4){a=.66+f*.3;c+=tint*(.05+.55*(1.-nv)*(1.-nv)+.75*u_brake+.4*u_lamps);}
  else{a=mix(.56,.42,inner)+f*.3;c+=tint*.35;}
  c=pow(film(c),vec3(1./2.2))-.12;
  o=vec4(max(c,0.),clamp(a,0.,1.));
}`;
