// What moves on the six screens. Each is a small drawing laid over its picture (boards.ts).
// Everything here is a sketch of a kind of work: no real figures, no real data.
export const SCREENS = `
float area(vec2 p,vec2 c,vec2 s,float w){vec2 q=abs(p-c)-s;return 1.-smoothstep(-w,w,max(q.x,q.y));}
float way(float t,float hold){return smoothstep(hold,1.,t);}
// k: which screen, q: place on it (0–1, y up), c: what its picture shows there
vec3 live(int k,vec2 q,vec3 c){
  const vec3 yellow=vec3(1.,.62,.0),ink=vec3(.62,.77,.83),red=vec3(1.,.09,.04),green=vec3(.10,.72,.34);
  vec2 p=vec2(q.x,1.-q.y)*vec2(640.,400.);
  float w=max(fwidth(p.x),.6),t=u_time;
  if(k==0){
    // A light runs along the months; the second bar is still growing.
    float run=40.+560.*fract(t*.07),bar=step(.4,c.r)*step(c.b,.3);
    c+=bar*vec3(.5,.45,.3)*exp(-abs(p.x-run)*.035);
    c+=ink*area(p,vec2(run,232.),vec2(1.2,132.),w)*.7;
  }else if(k==1){
    for(int i=0;i<7;i++){
      float r=float(i),a=t*(.055+.02*h1(r*3.1))+h1(r)*4.,s=floor(mod(a,4.)),f=way(fract(a),.72),x=110.+140.*(s+f),y=130.+r*35.;
      float fade=s>2.5?1.-f:1.;
      vec2 d=p-vec2(min(x,530.),y);
      float card=area(d,vec2(0.),vec2(54.,13.),w)*fade;
      vec3 face=s>2.5?yellow:s>1.5?yellow*.8:vec3(.10,.22,.28);
      face=mix(face,s>1.5?vec3(.02):ink,max(area(d,vec2(-12.,-4.),vec2(30.,1.8),w),area(d,vec2(-20.,5.),vec2(22.,1.8),w)*.7));
      face=mix(face,s>1.5?vec3(.02):yellow,area(d,vec2(40.,0.),vec2(5.,5.),w));
      c=mix(c,face,card);
    }
  }else if(k==2){
    // Six lines, how each is doing
    for(int i=0;i<6;i++){
      float r=float(i),v=h1(r*7.+floor(t*.16+r*.21));vec3 tone=v<.72?green:v<.92?yellow:red;
      vec2 d=p-vec2(206.+r*70.,62.);
      c=mix(c,tone*(.75+.25*sin(t*(v<.72?0.:6.)+r)),area(d,vec2(0.),vec2(26.,17.),w));
    }
    for(int i=0;i<8;i++){
      float r=float(i),g=t*.22+r*.13,a=h1(r*5.+floor(g)),b=h1(r*5.+floor(g)+1.),h=mix(40.,146.,mix(a,b,way(fract(g),.6)));
      vec2 d=p-vec2(62.+r*33.,284.-h*.5);
      c=mix(c,i==7?yellow:ink*.62,area(d,vec2(0.),vec2(10.,h*.5),w));
    }
    // Changeover: the gauge runs down, then the next one starts
    vec2 d=p-vec2(470.,206.);float r=length(d),an=atan(d.x,-d.y)/6.2832+.5,left=1.-fract(t*.045);
    float ring=smoothstep(86.+w,86.-w,r)*smoothstep(62.-w,62.+w,r);
    c=mix(c,mix(vec3(.02,.06,.08),yellow,smoothstep(left+.003,left-.003,an)),ring);
    c+=ink*smoothstep(.05,.02,abs(fract(an*12.+.5)-.5))*smoothstep(102.,100.,r)*smoothstep(90.,92.,r);
    // What the lines have put out, minute by minute
    float u=p.x*.018-t*.9,v=.5+.28*sin(u*1.3)+.14*sin(u*3.1+2.)+.08*sin(u*7.7),y=366.-v*50.;
    float on=step(40.,p.x)*step(p.x,600.);
    c+=on*(ink*smoothstep(w*1.6+1.,w*.4,abs(p.y-y))+ink*.10*step(y,p.y)*step(p.y,371.));
  }else if(k==3){
    // The question goes from picture to picture; the nearest ones light up.
    vec2 id=floor(p/40.),f=fract(p/40.)-.5;
    float turn=floor(t*.22),at=fract(t*.22),i=id.x+id.y*16.,seen=step(i,at*260.),near=step(.90,h21(id+turn*3.7));
    float edge=smoothstep(.40,.40+w/40.,max(abs(f.x),abs(f.y)))*step(max(abs(f.x),abs(f.y)),.475);
    float head=exp(-abs(i-at*260.)*.35);
    c*=.35+.4*seen*(1.-near)+1.1*near*seen;
    c=mix(c,c*vec3(1.,.72,.12)*1.6,near*seen);
    c+=(yellow*edge*near*seen+ink*edge*head*.8);
  }else if(k==5){
    for(int i=0;i<9;i++){
      float r=float(i),speed=70.+60.*h1(r*2.3),y=122.+r*30.;
      if(abs(p.y-y)>26.)continue;
      float u=p.x-t*speed,n=floor(u/46.),x=(n+.5)*46.+t*speed,bad=step(.74,h1(n*1.7+r*13.));
      // Bad ones go red at the gate and drop out of the line
      float past=smoothstep(372.,470.,x),fall=bad*past*past*24.;
      vec2 d=p-vec2(x,y+fall);
      float long_=10.+8.*h1(n+r*5.),m=area(d,vec2(0.),vec2(long_,5.),w)*step(40.,x-18.)*step(x+18.,602.);
      vec3 tone=mix(ink*.8,red,bad*smoothstep(330.,372.,x));
      if(bad<.5)tone=mix(tone,yellow,smoothstep(400.,412.,x));
      c=mix(c,tone,m*(1.-bad*past));
    }
  }
  return c;
}
// Paper notes on a white board, always on their way to the next column
vec3 notes(vec2 q,vec3 c,out float lift){
  vec2 p=vec2(q.x,1.-q.y)*vec2(640.,400.);float w=max(fwidth(p.x),.6);lift=0.;
  for(int i=0;i<12;i++){
    float r=float(i),a=u_time*.045+h1(r*1.9)*4.+r*.33,s=floor(mod(a,4.)),f=way(fract(a),.82),row=mod(r,4.);
    float x=80.+160.*(s+f)+(h1(r*3.)-.5)*44.,y=130.+row*70.+(h1(r*5.)-.5)*16.-sin(f*3.1416)*26.;
    float size=24.*(s>2.5?1.-f:1.)*(s<.5?smoothstep(0.,.12,fract(a)):1.);
    if(size<.5)continue;
    float tilt=(h1(r*7.+s)-.5)*.22;vec2 d=p-vec2(x,y);d=mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*d;
    float m=area(d,vec2(0.),vec2(size*1.15,size),w),shade=area(d,vec2(3.,5.),vec2(size*1.15,size),7.);
    c*=1.-.35*shade*(1.-m);
    float tone=mod(r,3.);
    vec3 face=tone<.5?vec3(1.,.72,.02):tone<1.5?vec3(1.,.88,.45):vec3(.80,.86,.88);
    float pen=0.;for(int j=0;j<3;j++)pen=max(pen,area(d,vec2(-3.+float(j)*-2.5,-8.+float(j)*8.)*size/24.,vec2(14.-float(j)*3.,1.5)*size/24.,w));
    face=mix(face,vec3(.03,.035,.04),pen*.85);
    c=mix(c,face,m);lift=max(lift,m);
  }
  return c;
}
`;
