// Prints the dots: one point each, round and sharp, in a handful of inks.
import type { Camera } from '../kit/studio';
import { camera } from '../kit/studio';
import type { View } from '../kit/studio';
import type { Screen } from '../kit/player';
import type { Swarm } from './swarm';

export interface Print {
  view: View;
  swarm: Swarm;
  night: number;
}

/** ink, yellow, coral, blue, green, sea */
const INKS = {
  day: ['171819', 'f0b400', 'ff5a3c', '2f84bd', '1f8a5b', '7d8b96'],
  night: ['e3eaec', 'ffef00', 'ff6a4c', '62b4e8', '57cf95', '6d8494'],
};
const rgb = (list: string[]) => new Float32Array(list.flatMap((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)));

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 a_at;
layout(location=1) in vec4 a_tint;
uniform mat4 u_vp;
uniform float u_unit;
uniform vec3 u_ink[6];
out vec3 v_c;
out float v_r,v_a,v_w;
void main(){
  vec4 p=u_vp*vec4(a_at.xyz,1.);
  float r=a_at.w*u_unit/p.w;
  if(r<.08){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;v_c=vec3(0.);v_r=v_a=v_w=0.;return;}
  // A dot finer than the pixels keeps its size and gets paler instead.
  v_r=max(r,.62);v_a=min(1.,r*r/(v_r*v_r));
  v_w=ceil(v_r*2.+2.);
  v_c=mix(u_ink[int(a_tint.x+.5)],u_ink[int(a_tint.y+.5)],smoothstep(0.,1.,a_tint.z/255.));
  gl_Position=p;gl_PointSize=v_w;
}`;
const FS = `#version 300 es
precision highp float;
in vec3 v_c;
in float v_r,v_a,v_w;
out vec4 o;
void main(){
  float a=clamp(v_r-length(gl_PointCoord-.5)*v_w+.5,0.,1.)*v_a;
  if(a<.004)discard;
  o=vec4(v_c*a,a);
}`;

export function createPress(canvas: HTMLCanvasElement, capture = false): Screen<Print> {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, preserveDrawingBuffer: capture });
  if (!context) throw new Error('WebGL2 is not available');
  const gl: WebGL2RenderingContext = context, program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'link failed');
  const u = (name: string) => gl.getUniformLocation(program, name), places = { vp: u('u_vp'), unit: u('u_unit'), ink: u('u_ink') };
  const inks = { day: rgb(INKS.day), night: rgb(INKS.night) }, at = gl.createBuffer(), tint = gl.createBuffer();
  gl.bindVertexArray(gl.createVertexArray());
  gl.bindBuffer(gl.ARRAY_BUFFER, at);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, tint);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, false, 0, 0);
  let W = 0, H = 0;
  return {
    resize(width, height, ratio) {
      const w = Math.max(2, Math.round(width * ratio)), h = Math.max(2, Math.round(height * ratio));
      if (w === W && h === H) return;
      W = canvas.width = w;
      H = canvas.height = h;
    },
    render({ view, swarm, night }): Camera {
      const cam = camera(view, W / H);
      gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(program);
      gl.uniformMatrix4fv(places.vp, false, cam.vp);
      gl.uniform1f(places.unit, (H / view.span) * cam.dist);
      gl.uniform3fv(places.ink, night > 0.5 ? inks.night : inks.day);
      gl.bindBuffer(gl.ARRAY_BUFFER, at);
      gl.bufferData(gl.ARRAY_BUFFER, swarm.at as Float32Array<ArrayBuffer>, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, tint);
      gl.bufferData(gl.ARRAY_BUFFER, swarm.tint as Uint8Array<ArrayBuffer>, gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.POINTS, 0, swarm.n);
      return cam;
    },
    dispose() {
      if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
