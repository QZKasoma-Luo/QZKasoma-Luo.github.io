// The floor: one polished plane with rings, scales and lanes drawn into it, a mirror
// image of everything that stands on it, and the car's shadow.
import { HEAD, FILM, NOISE, SUN } from '../../kit/shaders';
import { HALL, LIGHT_DECLARE, SPACE } from './light';
import { RIM, TABLE, WALL } from './plan';

const f = (v: number) => (Number.isInteger(v) ? `${v}.` : String(Number(v.toFixed(4))));

export const DECK_FS = `${HEAD}
in vec3 v_w,v_n,v_c,v_o,v_on;in vec4 v_s;in float v_k;flat in int v_m;
uniform vec3 u_eye,u_sun,u_sunlight;
uniform float u_night,u_time,u_soft,u_spin,u_lane,u_px,u_polish;
uniform vec2 u_size;
/** Middle of the car on the floor and the way its nose points. */
uniform vec4 u_car;
uniform float u_beam;
uniform highp sampler2DShadow u_shadow;
uniform sampler2D u_mirror;
out vec4 o;
${NOISE}${LIGHT_DECLARE}${SUN}${SPACE}${HALL}${FILM}
float ln(float d,float w){float e=max(fwidth(d),1e-5);return (1.-smoothstep(w-e*.3,w+e,abs(d)))*min(1.,(w*2.+e*.25)/e);}
float fill(float d){float e=max(fwidth(d),1e-5);return 1.-smoothstep(-e*.6,e*.6,d);}
float rbox(vec2 p,vec2 s,float r){vec2 q=abs(p)-s+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float plus(vec2 p,float s,float w){return min(rbox(p,vec2(s,w),0.),rbox(p,vec2(w,s),0.));}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
void main(){
  vec2 p=v_w.xz;vec3 stand=berth(p);
  // The deck ends at the hull.
  if(stand.y>(stand.z>-.5&&stand.z<5.5&&abs(stand.x)<3.55?15.35:11.55))discard;
  float r=length(p),a=atan(p.x,p.y),er=fwidth(r);
  vec3 view=normalize(u_eye-v_w);
  vec3 ink=mix(vec3(.66,.69,.71),vec3(.30,.35,.39),u_night),sign=vec3(1.,.80,.015),dark=mix(vec3(.052,.056,.061),vec3(.0135,.0165,.020),u_night),plate=mix(vec3(.56,.575,.585),vec3(.040,.046,.053),u_night);
  vec3 tint=dark,glow=vec3(0.);float gloss=1.,rough=.25;
  if(r<${f(TABLE)}){
    // The turntable: grooves, a scale round its edge, guides for the wheels and a mark at the nose
    vec2 t=rot(u_spin)*p;float ta=atan(t.x,t.y);
    float g=abs(fract(r*7.)-.5);
    tint=dark*mix(1.5,1.15,smoothstep(.30,.36,g)*(1.-smoothstep(.2,.6,er*7.)));
    gloss=.72;rough=.5;
    float s=ln((fract(ta*${f(72 / Math.PI / 2)}+.5)-.5)*${f((Math.PI * 2) / 72)}*r,.007)*step(2.42,r)*step(r,2.58);
    float m=ln((fract(ta*${f(12 / Math.PI / 2)}+.5)-.5)*${f((Math.PI * 2) / 12)}*r,.013)*step(2.30,r)*step(r,2.58);
    float rails=ln(abs(t.x)-1.13,.011)*step(abs(t.y),2.02)+ln(abs(t.x)-1.13,.03)*step(abs(abs(t.y)-2.02),.1);
    float cross=fill(plus(vec2(abs(t.x)-1.13,abs(t.y)-1.36),.09,.008));
    tint=mix(tint,ink,clamp(max(max(s,m),max(rails,cross)),0.,1.)*.9);
    glow+=ink*(rails+cross)*.22*u_night;
    // A chevron ahead of the nose
    vec2 e=vec2(abs(t.x),t.y-2.40);float v=fill(abs(e.y+e.x*.8)-.045)*step(e.x,.20);
    tint=mix(tint,sign,v);glow+=sign*v*.35;
  }else if(r<3.02){
    float lit=band(r,2.86,.038,er);
    tint=dark*.5;glow+=vec3(.30,.92,1.)*lit*mix(1.0,1.4,u_night)+vec3(.12,.5,.6)*exp(-abs(r-2.86)*22.)*.35;gloss=.6;
  }else if(r<3.28){
    tint=dark*2.4;float k=ln((fract(a*${f(120 / Math.PI / 2)}+.5)-.5)*${f((Math.PI * 2) / 120)}*r,.006);
    tint=mix(tint,ink,k*step(3.1,r)*step(r,3.22)*.8);gloss=.8;
  }else if(r<3.66){
    // The ring of light, in nine lengths
    float k=abs(fract(a*${f(9 / Math.PI / 2)})-.5)*${f((Math.PI * 2) / 9)}*r,gap=smoothstep(.05,.05+er,k),lit=band(r,3.46,.072,er)*gap;
    tint=dark*.45;glow+=vec3(.93,.97,1.)*(lit*3.+exp(-abs(r-3.46)*16.)*gap*.16);gloss=.5;
  }else if(r<4.72){
    // Outlined fields with ticks
    float n=18.,k=a*n/6.28318,id=floor(k+.5);vec2 g=vec2((k-id)*6.28318/n*r,r-4.2);
    float d=rbox(g,vec2(3.14159/n*r-.07,.40),.06),l=ln(d,.0085);
    float ticks=ln((fract(a*${f(180 / Math.PI / 2)}+.5)-.5)*${f((Math.PI * 2) / 180)}*r,.0055)*step(4.40,r)*step(r,4.50)*step(d,-.02);
    float plusses=fill(plus(g-vec2(0.,-.06),.055,.0065));
    float on=step(.5,mod(id,3.))*.6+.4;
    tint=mix(dark*mix(1.35,1.,step(0.,d)),ink,max(max(l*on,ticks*.8),plusses)*.85);
    glow+=ink*max(l*on,plusses)*.12*u_night;
    // A light that runs round
    float run=fract(a/6.28318-u_time*.035);
    glow+=vec3(.95,.98,1.)*ln(r-3.78,.008)*smoothstep(.86,1.,run)*.8;
  }else if(r<5.92){
    float n=36.,k=a*n/6.28318,id=floor(k+.5);vec2 g=vec2((k-id)*6.28318/n*r,r-5.32);
    float d=rbox(g,vec2(3.14159/n*r-.018,.56),.03);
    tint=mix(dark*.6,mix(vec3(.20,.208,.215),vec3(.028,.033,.039),u_night)*(.9+.2*h21(vec2(id,3.))),fill(d));
    float bolt=fill(length(abs(g)-vec2(3.14159/n*r-.10,.48))-.016);
    tint=mix(tint,dark*.5,bolt);rough=.42;gloss=.75;
  }else if(r<${f(RIM)}){
    float l=band(r,6.08,.028,er);
    tint=dark*.7;tint=mix(tint,sign*.75,l);glow+=vec3(.86,.92,.06)*l*mix(.55,.95,u_night);gloss=.7;
  }else{
    // The deck, and six lanes that lead to the cabins
    vec3 at=stand;
    float lane=at.z>-.5&&at.z<5.5?1.:0.,n=72.,k=a*n/6.28318;
    vec2 g=vec2(at.x,at.y-8.62);
    float step_=band(r,${f(RIM + 0.14)},.14,er);
    vec2 tile=vec2(fract(at.x/1.6+.5)-.5,fract((at.y-${f(RIM)})/1.17)-.5)*vec2(1.6,1.17);
    float seam=max(ln(abs(tile.x)-.8,.006),ln(abs(tile.y)-.585,.006));
    tint=plate*(.93+.1*h21(floor(vec2(at.x/1.6+.5,(at.y-${f(RIM)})/1.17))+at.z*7.));
    tint=mix(tint,plate*.45,seam*.8);rough=.5;gloss=.62;
    tint=mix(tint,dark*.8,step_);
    if(at.y>${f(WALL)}){
      // Cabin floors: pale, with a fine grid
      vec2 c=abs(fract(vec2(at.x,at.y)*1.25+.5)-.5)/1.25;
      tint=mix(vec3(.60,.615,.62),vec3(.30,.31,.32),u_night);tint=mix(tint,tint*.7,max(ln(c.x,.004),ln(c.y,.004)));gloss=.6;rough=.35;
    }
    if(lane>.5){
      float d=rbox(g,vec2(1.45,1.92),.16),in_=fill(d);
      tint=mix(tint,dark,in_);gloss=mix(gloss,.95,in_);rough=mix(rough,.2,in_);
      float l=ln(d+.12,.014)*step(.55,max(abs(g.x)/1.45,abs(g.y)/1.92));
      float on=abs(at.z-u_lane)<.5?1.:0.;
      tint=mix(tint,sign*.8,l);glow+=sign*l*mix(.28,.8,on)*mix(.6,1.,u_night);
      float c=fill(plus(vec2(abs(g.x)-1.14,abs(g.y)-1.6),.07,.0085));
      tint=mix(tint,ink,c*.8);
      // Arrows run ahead of the car
      vec2 e=vec2(abs(g.x),fract((g.y*1.6-u_time*1.1*on))-.5);
      float v=fill(abs(e.y+e.x*.9-.12)-.085)*step(e.x,.26)*step(abs(g.y),1.45);
      glow+=sign*v*on*.9*(.35+.65*fract((g.y+1.9)/3.8-u_time*.35));
      tint=mix(tint,ink*.35,v*(1.-on)*.7);
      // What a lit cabin throws out of its door
      float out_=cabin(at.z)*(1.-smoothstep(2.4,3.6,abs(at.x)+(11.-at.y)*-.25))*exp(-(max(11.-at.y,0.))*.55);
      glow+=vec3(1.,.98,.94)*out_*tint*.9;
    }
  }
  // Dust and wear take a little of the shine, unevenly
  float worn=vn(p*2.3)*.6+vn(p*9.1+3.)*.4;
  gloss*=.86+.2*worn;
  // Under the car it is dark
  vec2 q=p-u_car.xy;vec2 c=vec2(dot(q,u_car.zw),dot(q,vec2(-u_car.w,u_car.z)));
  float under=rbox(c,vec2(2.22,.83),.35),ao=mix(.10,1.,smoothstep(-.38,.42,under))*mix(.75,1.,smoothstep(0.,1.6,under));
  vec3 n=vec3(0.,1.,0.);
  float lit=max(u_sun.y,0.)*sun(n);
  vec3 day=u_sunlight*lit*1.1+bounce(n);
  // Headlights on the floor
  vec2 h=c-vec2(2.2,0.);float way=length(h-vec2(0.,clamp(h.y,-.6,.6)));
  day+=vec3(1.,.97,.9)*u_beam*3.2*smoothstep(.15,1.3,h.x)*smoothstep(.62,.18,abs(h.y)/(h.x*.55+1.05))*exp(-way*.26);
  // Light from the rings lies on the floor beside them
  day+=vec3(.9,.96,1.)*.55*exp(-abs(r-3.46)*3.2);
  vec3 col=tint*day*ao+glow;
  col=pow(film(col),vec3(1./2.2));
  // The mirror image, softer where the floor is rough
  float nv=max(view.y,0.),F=.05+.95*pow(1.-nv,5.);
  vec2 uv=gl_FragCoord.xy/u_size,s=vec2(1.,2.3)*u_px*(1.2+rough*9.)/u_size;
  vec4 m=vec4(0.);
  float spin=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  for(int i=0;i<8;i++){float k=sqrt((float(i)+.5)/8.),g=spin+float(i)*2.39996;m+=texture(u_mirror,uv+s*k*vec2(cos(g),sin(g)));}
  m*=.125;
  vec3 back=pow(film(space(reflect(-view,n))),vec3(1./2.2));
  vec3 refl=m.rgb+back*(1.-m.a);
  col=mix(col,refl,F*gloss*mix(.82,.95,u_night)*u_polish);
  o=vec4(clamp(col,0.,1.),1.);
}`;

/** Space and the earth, on a triangle that covers the canvas. */
export const VIEW_VS = `${HEAD}out vec2 v_q;void main(){v_q=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.;gl_Position=vec4(v_q,1.,1.);}`;
export const VIEW_FS = `${HEAD}
in vec2 v_q;
uniform mat4 u_back;
uniform vec3 u_eye;
uniform float u_time,u_night;
out vec4 o;
${NOISE}${LIGHT_DECLARE}${SPACE}${FILM}
void main(){
  vec4 a=u_back*vec4(v_q,1.,1.);
  o=vec4(pow(film(space(normalize(a.xyz/a.w-u_eye))),vec3(1./2.2)),1.);
}`;
