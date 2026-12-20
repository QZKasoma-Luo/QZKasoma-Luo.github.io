// Water for a model that is cut open along its front: the surface with waves and a
// soft mirror image, and the cut face you look through. Drawn after the solids.
import type { Vec3 } from '../../scene/math';
import { HEAD, NOISE } from './shaders';
import type { Pass, Studio } from './studio';

const VS = `${HEAD}
layout(location=0) in vec3 a_pos;
uniform mat4 u_vp;
out vec3 v_w;
void main(){v_w=a_pos;gl_Position=u_vp*vec4(a_pos,1.);}`;

const FS = `${HEAD}
in vec3 v_w;
uniform vec3 u_eye;
uniform vec2 u_size;
uniform float u_night,u_time,u_face,u_depth;
/** Boats: x, z, heading along x (sign) and length of the wake. */
uniform vec4 u_wake[6];
/** Shores: centre x z, half sizes. */
uniform vec4 u_shore[4];
uniform sampler2D u_mirror;
out vec4 o;
${NOISE}
/** Distance to the nearest shore, below 0 on land. */
float coast(vec2 p){
  float d=1e3;
  for(int i=0;i<4;i++){
    vec4 s=u_shore[i];if(s.z<=0.)continue;
    vec2 q=abs((p-s.xy)/s.zw);d=min(d,(pow(pow(q.x,2.6)+pow(q.y,2.6),1./2.6)-1.)*s.w);
  }
  return d;
}
void main(){
  vec3 c;float a,land=coast(v_w.xz);
  // What is dug out of an island stays dry.
  if(land<-.85)discard;
  if(u_face>.5){
    float deep=-v_w.y;
    vec3 day=mix(vec3(.66,.755,.80),vec3(.40,.52,.60),smoothstep(0.,u_depth,deep));
    vec3 dark=mix(vec3(.10,.17,.21),vec3(.03,.055,.075),smoothstep(0.,u_depth,deep));
    c=mix(day,dark,u_night);
    a=mix(.24,.34,u_night)+.16*smoothstep(0.,u_depth,deep);
    float level=rule(v_w.y*2.,.5),dash=step(.5,fract(v_w.x*2.5));
    c=mix(c,mix(vec3(.16,.21,.25),vec3(.62,.75,.82),u_night),level*dash*.55);a=max(a,level*dash*.36);
    float lip=1.-smoothstep(1.,2.1,deep/max(fwidth(deep),1e-5));
    c=mix(c,mix(vec3(.10,.13,.16),vec3(.86,.94,.97),u_night),lip);a=max(a,lip*.92);
  }else{
    vec3 view=u_eye-v_w;float dist=length(view);view/=dist;
    vec2 p=v_w.xz;
    float w1=vn(p*vec2(1.1,3.6)+vec2(u_time*.16,u_time*.3));
    float w2=vn(p*vec2(2.4,8.2)-vec2(u_time*.22,-u_time*.36)+7.);
    float wave=w1*.62+w2*.38;
    vec2 uv=gl_FragCoord.xy/u_size;
    float far=smoothstep(22.,74.,dist);
    uv.x+=(wave-.5)*.013*(1.-far*.7);
    uv.y+=(w2-.5)*.02*(1.-far*.8);
    vec4 m=texture(u_mirror,uv);
    vec3 open=mix(mix(vec3(.79,.85,.88),vec3(.93,.945,.95),far),mix(vec3(.052,.075,.092),vec3(.04,.055,.068),far),u_night);
    c=mix(open,m.rgb,m.a*mix(.46,.6,u_night));
    float line=rule(wave*5.,.55)*(1.-far);
    vec3 pen=mix(vec3(.45,.54,.60),vec3(.50,.64,.72),u_night);
    c=mix(c,pen,line*mix(.34,.28,u_night));
    float glint=smoothstep(.80,.9,w2)*(1.-far);
    c=mix(c,mix(vec3(1.),vec3(.8,.9,.95),u_night),glint*mix(.6,.28,u_night));
    // Foam: rings round a shore, a widening V behind a boat
    float foam=0.;
    float surf=land+.12*(w1-.5),run=fract(surf*1.9-u_time*.16);
    foam=smoothstep(1.5,.1,surf)*smoothstep(0.,.08,run)*smoothstep(.34,.1,run)*step(0.,surf);
    for(int i=0;i<6;i++){
      vec4 s=u_wake[i];if(s.w<=0.)continue;
      float back=(s.x-p.x)*s.z,side=abs(p.y-s.y);
      if(back<-.2||back>s.w)continue;
      float arm=.12+back*.17,q=1.-smoothstep(.02,.09+back*.02,abs(side-arm+.05*(w2-.5)));
      foam=max(foam,(q+step(side,arm)*smoothstep(.62,.72,w2)*.8)*(1.-back/s.w));
    }
    c=mix(c,mix(vec3(1.),vec3(.78,.9,.96),u_night),foam*mix(.9,.5,u_night));
    a=1.-smoothstep(52.,96.,dist)*.96;
  }
  o=vec4(c*a,a);
}`;

export interface Sea {
  pass: Pass;
  wakes: Float32Array;
}

/** `line` is the cut seen from above, left to right: x, z and the height of the ground there. */
export function createSea(studio: Studio, line: [number, number, number][], options: { back: number; depth: number; shores?: [number, number, number, number][] }): Sea {
  const { gl } = studio, water = studio.program(VS, FS);
  const strip = (make: (x: number, z: number, bed: number) => [Vec3, Vec3]) => {
    const p: number[] = [];
    for (let i = 0; i + 1 < line.length; i += 1) {
      const [a, b] = make(...line[i]), [c, d] = make(...line[i + 1]);
      p.push(...a, ...c, ...b, ...c, ...d, ...b);
    }
    const data = new Float32Array(p);
    return { vao: studio.vao(() => studio.attribute(0, data, 3, gl.FLOAT, false)), count: data.length / 3 };
  };
  const top = strip((x, z) => [[x, 0, z], [x, 0, options.back]]), face = strip((x, z, bed) => [[x, 0, z + 0.002], [x, Math.min(0, Math.max(-options.depth, bed)), z + 0.002]]);
  const shores = new Float32Array(16), wakes = new Float32Array(24);
  options.shores?.slice(0, 4).forEach((s, i) => shores.set(s, i * 4));
  return {
    wakes,
    pass({ camera, shot, width, height }) {
      gl.useProgram(water.p);
      gl.uniformMatrix4fv(water.u('u_vp'), false, camera.vp);
      gl.uniform3fv(water.u('u_eye'), camera.eye);
      gl.uniform2f(water.u('u_size'), width, height);
      gl.uniform1f(water.u('u_night'), shot.night);
      gl.uniform1f(water.u('u_time'), shot.time);
      gl.uniform1f(water.u('u_depth'), options.depth);
      gl.uniform4fv(water.u('u_wake'), wakes);
      gl.uniform4fv(water.u('u_shore'), shores);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, studio.mirror);
      gl.uniform1i(water.u('u_mirror'), 1);
      gl.uniform1f(water.u('u_face'), 0);
      studio.draw(top);
      // The face is glass: what stands behind it must keep its own depth.
      gl.depthMask(false);
      gl.uniform1f(water.u('u_face'), 1);
      studio.draw(face);
      gl.depthMask(true);
    },
  };
}
