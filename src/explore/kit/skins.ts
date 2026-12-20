// Layers of earth for the cut faces, the way a section drawing marks them.
export const STRATA = `
vec3 strata(vec2 p,float seam){
  float s=p.y+.05*sin(p.x*1.3)+.035*sin(p.x*3.1+1.);
  float k=s/seam,id=floor(k),q=fract(k),kind=mod(id,4.);
  float ink=0.;
  if(kind<1.){vec2 g=p*13.;g.x+=.5*mod(floor(g.y),2.);float w=fwidth(g.x);ink=(1.-smoothstep(.12,.12+max(w,.06),length(fract(g)-.5)))*(1.-smoothstep(.3,.7,w));}
  else if(kind<2.){ink=rule((p.x+p.y)*9.,.5);}
  else if(kind<3.){float row=floor(p.y*16.);ink=rule(p.y*16.,.5)*step(.34,fract(p.x*3.+row*.37));}
  else{float row=floor(p.y*10.);ink=max(rule(p.y*10.,.5),rule(p.x*5.+row*.5,.5)*.9);}
  float bed=1.-smoothstep(.6,1.6,min(q,1.-q)*seam/max(fwidth(s),1e-5));
  vec3 day=mix(mix(vec3(.80,.81,.81),vec3(.70,.73,.75),mod(id,2.)),vec3(.36,.41,.45),ink*.45);
  day=mix(day,vec3(.16,.19,.22),bed*.6);
  vec3 dark=mix(mix(vec3(.066,.082,.099),vec3(.085,.105,.126),mod(id,2.)),vec3(.42,.50,.56),ink*.34);
  return mix(day,mix(dark,vec3(.62,.70,.75),bed*.5),u_night);
}`;

/** Rows of windows on a raised outline. `cell`: windows a unit, height of a floor. `lit`: 0–1, lamps on. */
export const FACADE = `
void facade(inout Surf s,vec3 n,vec3 view,vec2 cell,float lit){
  if(abs(v_on.y)>.5)return;
  vec3 t=normalize(vec3(-v_on.z,0.,v_on.x));
  vec2 g=vec2(dot(v_o,t)*cell.x,v_o.y/cell.y),c=floor(g),q=fract(g),w=fwidth(g);
  float far=smoothstep(.25,.8,max(w.x,w.y*.8));
  float m=smoothstep(.12-w.x,.12+w.x,q.x)*smoothstep(.88+w.x,.88-w.x,q.x)*smoothstep(.3-w.y,.3+w.y,q.y)*smoothstep(.8+w.y,.8-w.y,q.y);
  m=mix(m,.38,far);
  float id=h21(c+floor(v_on.xz*7.)*3.1);
  float on=mix(step(.52,id)*(.45+.55*h21(c.yx+3.)),.3,far);
  vec3 r=reflect(-view,n);
  vec3 glass=mix(vec3(.02,.035,.05),vec3(.30,.39,.46),smoothstep(-.1,.6,r.y+.12*sin(r.x*6.+id*4.)));
  s.tint=mix(s.tint,glass,m*.86*(1.-u_night));
  s.glow+=vec3(1.,.66,.22)*m*on*max(lit,u_night*.9)*mix(.75,.62,u_night);
  s.tint*=1.-m*lit*.6;
}`;
