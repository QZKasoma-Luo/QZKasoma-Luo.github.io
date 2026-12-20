// Surfaces that two pages draw: the exhibits in their own room, and some of them in the hangar.
export const hash = `float h1(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
`;

export const TIMBER = `// Wood and bark of unit radius: rings on the ends, grain along the side.
void timber(inout Surf s,inout vec3 n){
  float end=step(1.499,abs(v_o.z)),r=length(v_o.xy),a=atan(v_o.y,v_o.x);
  if(v_c.b<.3){
    float g=vn(vec2(a*16.,v_o.z*3.2))*.65+vn(vec2(a*44.,v_o.z*9.))*.35;
    s.tint=mix(vec3(.035,.024,.017),vec3(.22,.145,.09),smoothstep(.25,.8,g));
    n=normalize(n+vec3(dFdx(g),dFdy(g),0.)*-3.);
    s.rough=.95;
  }else if(end>.5){
    float g=r*13.+.5*vn(v_o.xy*5.);
    s.tint=mix(vec3(.60,.40,.20),vec3(.80,.60,.35),smoothstep(.2,.8,abs(fract(g)-.5)*2.));
    s.tint*=1.-.35*smoothstep(.03,.0,abs(sin(a*3.)*r))*step(r,.7);
  }else{
    float g=vn(vec2(a*14.,v_o.z*1.6))+.5*vn(vec2(a*40.,v_o.z*3.));
    s.tint=mix(vec3(.62,.42,.21),vec3(.86,.67,.42),clamp(g*.8,0.,1.));
    s.tint*=1.-.2*smoothstep(.6,.9,vn(vec2(a*4.+3.,v_o.z*2.4)));
    s.rough=.5;
  }
}
`;

/** `work`: how busy the chip is, 0–1. */
export const SILICON = `// Copper tracks on the board, cells on the chip. The lit cells are the ones at work.
void silicon(inout Surf s,inout vec3 n,float work){
  if(abs(v_on.z)<.5)return;
  if(v_c.r>.2){
    vec2 q=(v_o.xy-vec2(-.71,-.51))/1.02*vec2(32.,32.),c=floor(q),f=fract(q);
    float edge=step(.12,f.x)*step(.12,f.y)*step(abs(v_o.x+.2),.48)*step(abs(v_o.y),.48);
    // Work comes in rows: one row of cells per digit that is compared
    float row=h1(c.y*7.3+floor(u_time*3.+h1(c.y)*5.)),busy=step(h21(c+floor(u_time*(4.+6.*h1(c.y))+c.x*.11)),work*1.15-.08)*edge;
    s.tint=mix(vec3(.05,.07,.10),vec3(.16,.2,.27),edge);s.metal=.8;s.rough=.28;
    s.glow+=mix(vec3(1.,.62,.02),vec3(1.,.9,.45),row)*busy*1.6;
  }else{
    vec2 q=v_o.xy*9.;vec2 c=floor(q);
    float k=h21(c),line=0.;vec2 f=fract(q)-.5;
    // Tiles of straight and slanted tracks
    for(int i=0;i<3;i++){float o=(float(i)-1.)*.28;float g=k<.45?f.y-o:k<.7?f.x-o:(k<.85?(f.x+f.y)*.707-o:(f.x-f.y)*.707-o);line=max(line,smoothstep(.07,.04,abs(g)));}
    float via=smoothstep(.16,.12,length(f))*step(.8,h21(c+7.));
    s.tint=mix(s.tint*1.1,vec3(.10,.30,.22),line*.75);
    s.tint=mix(s.tint,vec3(.75,.52,.18),via);s.rough=.42;s.coat=.4;
  }
}
`;
