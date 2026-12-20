// Materials of the hall, after those of the car (../car/matter.ts), and how they take the light.
import { picture } from '../../kit/atlas';
import { SILICON, TIMBER, hash } from '../../machines/skins';
import { FIRST, OWN, ROOM } from './boards';
import { SCREENS } from './screens';

/** sign: lettering on a panel. board: a printed picture. screen: a picture that glows, with something moving on it. */
export const HALL_M = { panel: 34, dark: 35, strip: 36, amber: 37, board: 38, metal: 39, red: 40, cool: 41, sign: 42, screen: 43, notes: 44 } as const;

export const MATTER_DECLARE = `${picture(ROOM)}
uniform vec4 u_log;
uniform float u_cut;
${hash}`;

/** Logs end with the machine; their bark goes no further than the ring. u_log: the middle of the machine and the way through it. */
export const CUT = `
bool cutaway(){
  if(v_m!=23)return false;
  vec3 at=berth(v_w.xz);
  if(abs(at.z-1.)>.5)return false;
  float z=dot(v_w.xz-u_log.xy,u_log.zw);
  return abs(z)>u_cut+.004||(v_c.b<.3&&z>.34+.16*(h1(floor(atan(v_o.y,v_o.x)*9.)+floor(v_o.z*3.))-.5));
}`;

export const MATTER = `${SCREENS}${TIMBER}${SILICON}
void hall(inout Surf s,inout vec3 n,vec3 view){
  vec3 at=berth(v_w.xz);float in_=inside(at,v_w.y),power=mix(1.,.06+.94*cabin(at.z),in_);
  if(v_m==34||v_m==42){
    // Painted panels: pale by day, slate by night. Cabins stay paler, for they have their own light.
    if(v_m==42)s.tint=vec3(.84,.86,.86);
    float g=vn(v_w.xy*1.7+v_w.z*2.3);
    s.tint*=(.94+.1*g)*mix(1.,mix(.085,.72,in_),u_night);s.tint+=vec3(.0,.0015,.004)*u_night;s.rough=.42;s.coat=.18;
    if(v_m==42){
      float a=picture(v_c.rg,int(v_c.b*255.+.5)).a,on=abs(at.z-u_lane)<.5?1.:0.;
      vec3 ink=mix(mix(vec3(.022,.026,.030),vec3(.62,.68,.71),u_night),vec3(1.,.70,.01),on*u_night);
      s.tint=mix(s.tint,ink,a);s.glow+=ink*a*u_night*mix(.35,1.1,on);
    }
  }
  else if(v_m==35){s.tint*=mix(1.,.55,u_night);s.rough=.36;s.coat=.3;}
  else if(v_m==36){s.tint=vec3(.02);s.glow=vec3(1.,.985,.955)*3.*power;}
  else if(v_m==37){s.tint=vec3(.02);s.glow=vec3(1.,.74,.015)*1.6*power;}
  else if(v_m==38){vec4 p=picture(v_c.rg,int(v_c.b*255.+.5));if(p.a<.5)discard;s.tint=pow(p.rgb,vec3(2.2));s.rough=.6;s.coat=0.;}
  else if(v_m==39){s.metal=1.;s.rough=.3;s.tint*=mix(1.,.7,u_night);}
  else if(v_m==40){s.tint=vec3(.02);s.glow=vec3(1.,.07,.03)*2.4;}
  else if(v_m==41){s.tint=vec3(.02);s.glow=vec3(.30,.92,1.)*1.7*power;}
  else if(v_m==43){
    int k=int(v_c.b*255.+.5);vec3 c=pow(picture(v_c.rg,k).rgb,vec3(2.2));
    s.tint=vec3(.004);s.rough=.22;s.coat=.5;s.glow=live(k-${FIRST.screen},v_c.rg,c)*1.25*(.12+.88*power);
  }
  else if(v_m==44){
    float lift;vec3 c=pow(picture(v_c.rg,int(v_c.b*255.+.5)).rgb,vec3(2.2));
    s.tint=notes(v_c.rg,c,lift);s.rough=mix(.25,.8,lift);s.coat=.35*(1.-lift);
  }
}
// What stands in the cabins comes from other pages, with the materials of their own rooms.
void stock(inout Surf s,inout vec3 n,vec3 view){
  float k=berth(v_w.xz).z;
  if(v_m==15)s.glow=pow(v_c,vec3(2.2))*2.4;
  else if(v_m==0)s.tint*=.94+.1*vn(v_o.xy*26.+v_o.z*19.);
  else if(v_m==9)s.tint*=.9+.2*vn(v_o.xy*40.+v_o.z*31.);
  else if(v_m==23&&k<.5){
    // The campus road: a dashed line in the middle
    float r=length(v_o.xz)-7.7,w=fwidth(r);
    s.tint=mix(vec3(1.,.62,.0),vec3(.02),(1.-smoothstep(.012,.012+w,abs(r)))*step(.45,fract(atan(v_o.x,v_o.z)*40.)));
    s.glow+=vec3(1.,.62,.0)*.35*cabin(k);
  }
  else if(v_m==23&&k<1.5)timber(s,n);
  else if(v_m==23)silicon(s,n,.6);
  else if(v_m==13&&k>2.5){
    vec2 q=v_c.rg,c=abs((q-.5)*vec2(3.16,6.76))-vec2(1.1,2.9);
    if(length(max(c,0.))>.48)discard;
    s.tint=vec3(.004);s.glow=pow(picture(q,${OWN.phone}).rgb,vec3(2.2))*.8;s.rough=.2;s.coat=.6;
  }
  else if(v_m==13){
    float y=v_o.y*38.,row=floor(y),on=step(.22,fract(y))*step(h21(vec2(row,floor(u_time*.5+row*.37))),.75)*step(fract(v_o.x*2.+.5),.25+.7*h21(vec2(row,3.+floor(u_time*.5+row*.37))));
    s.glow+=vec3(.04,.12,.17)+vec3(.35,.62,.74)*on*.8;s.tint=vec3(.02);
  }
  else if(v_m==12)s.coat=min(s.coat,.6);
}`;
