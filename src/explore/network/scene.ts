// What the sea floor looks like at a moment. Every message is a ring that grows at the
// speed of sound. The rings are drawn into a map of the floor first, and the floor then
// takes its light from that map, so they lie on every slope and stone.
import { TAU, clamp, lerp3, mix, normalize, pose, smooth } from '../../scene/math';
import type { Vec3 } from '../../scene/math';
import { HEAD, NOISE } from '../kit/shaders';
import { Glows, Strokes } from '../kit/studio';
import type { Chunk, Fade, Item, Pass, Shot, Studio, View } from '../kit/studio';
import { HEADS, MID, SEATS, SIZE, TOP, TUFTS, bed } from './model';
import type { Model } from './model';
import { BUOY, BURST, NEXT, PLACES, SEND, SOUND, SPAN, shipAt } from './sim';
import type { Sim } from './sim';

export interface State {
  sim: Sim;
  /** 0–1 for each sensor: how far its fence is up, and how red it is. */
  fence: number[];
  anger: number[];
  /** The sensor under the pointer, or -1. */
  hot: number;
}
/** The part of the floor the map covers: corner and size. */
const MAP = [-9.6, -9.4, 23.2, 18.4];
/** How far a ring is drawn. */
const FAR = 4.5;

export const CHUNK: Chunk = {
  declare: `
uniform sampler2D u_sound;
uniform vec4 u_map,u_rov;
const vec3 READING=vec3(.07,.42,.86),FALSE=vec3(1.,.17,.06),SHIP=vec3(.42,.52,.56);
float off(){return length((v_w.xz-vec2(${MID[0].toFixed(1)},${MID[1].toFixed(1)}))*vec2(.86,1.));}`,
  dress: `
float ripple(vec2 p,float t){
  float a=0.;
  for(int i=0;i<3;i++){p=mat2(.8,.6,-.6,.8)*p*1.22+vec2(sin(p.y*1.3+t),cos(p.x*1.2-t*.8))*.55;a+=1./(abs(sin(p.x+t*.4)+cos(p.y))+.22);}
  return pow(a*.1,3.2);
}
void dress(inout Surf s,inout vec3 n,vec3 view){
  vec3 w=texture(u_sound,(v_w.xz-u_map.xy)/u_map.zw).rgb;
  s.glow+=pow(u_tint.rgb,vec3(2.2))*u_tint.a*.5;
  if(v_m==1){
    float h=v_w.y,grain=vn(v_w.xz*7.)*.55+vn(v_w.xz*19.)*.45;
    s.tint*=.6+.5*grain;
    s.glow+=vec3(.0005,.0085,.0145)*(.5+.9*grain)*smoothstep(12.5,2.,off());
    s.glow+=vec3(.026,.06,.08)*rule(h*7.,.5)+vec3(.05,.115,.15)*rule(h*1.4,.8);
    s.glow+=vec3(.035,.095,.12)*ripple(v_w.xz*.85,u_time*.42)*smoothstep(11.,3.,off());
    s.glow+=(READING*w.r+FALSE*w.g+SHIP*w.b)*(.62+.5*grain);
    // The vehicle's lamps
    vec2 q=v_w.xz-u_rov.xy;float f=dot(q,u_rov.zw),c=dot(q,vec2(-u_rov.w,u_rov.z));
    s.glow+=vec3(.5,.56,.5)*smoothstep(.1,.9,f)*exp(-f*.75)*smoothstep(.2+.42*f,.02*f,abs(c))*(.5+.6*grain);
  }else s.glow+=(READING*w.r+FALSE*w.g)*(s.tint*.5+.05)*(.4+.6*max(n.y,0.));
}`,
  // Light is lost on its way through the water.
  air: 'vec3 air(vec3 c,vec3 n,float lit){return mix(c,vec3(.0035,.0085,.0125),smoothstep(7.,14.5,off())*.92);}',
  veil: 'float veil(){return 1.-smoothstep(9.6,13.2,off());}',
};

const SIDES = 96;
const RING_VS = `${HEAD}
layout(location=0) in vec4 a_ring;
layout(location=1) in vec4 a_tone;
uniform vec4 u_map;
out float v_v;flat out vec4 v_t;flat out float v_w;
void main(){
  float a=float(gl_VertexID>>1)*${(TAU / SIDES).toFixed(6)},side=float(gl_VertexID&1);
  vec2 p=a_ring.xy+vec2(cos(a),sin(a))*mix(a_ring.z,a_ring.w,side);
  v_v=side;v_t=a_tone;v_w=a_ring.w-a_ring.z;
  gl_Position=vec4((p-u_map.xy)/u_map.zw*2.-1.,0.,1.);
}`;
/** A ring is as wide as the message is long. Its stripes are the message. */
const RING_FS = `${HEAD}${NOISE}
in float v_v;flat in vec4 v_t;flat in float v_w;
uniform float u_time;
out vec4 o;
void main(){
  float d=v_v*v_w,e=v_w-d;
  if(v_t.w<0.){
    float edge=smoothstep(.05,.02,abs(e-.05)),hum=.5+.5*sin(d*9.-u_time*9.);
    o=vec4(0.,0.,(edge*.8+.1*hum*smoothstep(0.,1.4,d)*smoothstep(0.,1.,e)+.035)*v_t.z,0.);
    return;
  }
  float bits=step(.45,h21(vec2(floor(d*9.),v_t.w))),front=smoothstep(.0,.018,e)*smoothstep(.10,.03,e),body=smoothstep(0.,.03,d)*smoothstep(0.,.02,e);
  float k=(front+body*(.09+.2*bits))*v_t.z;
  o=vec4(v_t.x*k,v_t.y*k,0.,0.);
}`;
const SHAFT_VS = `${HEAD}
uniform mat4 u_vp;
uniform float u_time;
out vec2 v_q;flat out float v_i;
void main(){
  float i=float(gl_InstanceID),u=float(gl_VertexID&1)*2.-1.,v=float((gl_VertexID>>1)&1);
  float x=-5.5+i*2.15+sin(i*4.1)*.9+sin(u_time*.07+i*2.)*.5,z=-2.2+3.4*sin(i*2.3),w=.5+.5*abs(sin(i*1.7));
  vec3 p=mix(vec3(x-1.9,8.6,z-1.),vec3(x+1.1,-.9,z+.4),v)+vec3(u*w*mix(.75,1.5,v),0.,0.);
  v_q=vec2(u,v);v_i=i;gl_Position=u_vp*vec4(p,1.);
}`;
const SHAFT_FS = `${HEAD}${NOISE}
in vec2 v_q;flat in float v_i;
uniform float u_time;
out vec4 o;
void main(){
  float a=(1.-v_q.x*v_q.x);a*=a*smoothstep(0.,.22,v_q.y)*smoothstep(1.,.35,v_q.y)*(.35+.65*vn(vec2(v_q.x*2.2+v_i*7.+u_time*.12,v_i)));
  o=vec4(vec3(.11,.24,.30)*a*(.4+.35*sin(u_time*.31+v_i*2.6)),0.);
}`;

const READING: Vec3 = [0.3, 0.72, 1], FALSE: Vec3 = [1, 0.32, 0.16], STILL = pose(0, 0, 0);
const TILT = SEATS.map(([x, , z], i) => pose(x, SEATS[i][1], z, i * 1.7, 0, 0, SIZE));

export class Show {
  readonly passes: { over: Pass };
  private parts;
  private glows = new Glows(400);
  private strokes = new Strokes(1800);
  private rings = new Float32Array(8 * 260);
  private map: { target: WebGLFramebuffer; buffer: WebGLBuffer; vao: WebGLVertexArrayObject; w: number; h: number };
  private ring;

  constructor(private studio: Studio, model: Model, fine = true) {
    const { gl } = studio, shaft = studio.program(SHAFT_VS, SHAFT_FS);
    this.parts = Object.fromEntries(Object.entries(model).map(([k, s]) => [k, studio.part(s)])) as Record<keyof Model, ReturnType<Studio['part']>>;
    this.ring = studio.program(RING_VS, RING_FS);
    const w = fine ? 1856 : 1160, h = Math.round((w * MAP[3]) / MAP[2]), t = studio.texture(w, h, gl.RGBA8, gl.LINEAR), target = gl.createFramebuffer()!, buffer = gl.createBuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    studio.textures.set('u_sound', t);
    const vao = studio.vao(() => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, this.rings.byteLength, gl.DYNAMIC_DRAW);
      for (const slot of [0, 1]) {
        gl.enableVertexAttribArray(slot);
        gl.vertexAttribPointer(slot, 4, gl.FLOAT, false, 32, slot * 16);
        gl.vertexAttribDivisor(slot, 1);
      }
    });
    this.map = { target, buffer, vao, w, h };
    this.passes = {
      over: ({ camera, shot }) => {
        gl.useProgram(shaft.p);
        gl.uniformMatrix4fv(shaft.u('u_vp'), false, camera.vp);
        gl.uniform1f(shaft.u('u_time'), shot.time);
        gl.depthMask(false);
        gl.bindVertexArray(studio.empty);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 8);
      },
    };
  }

  /** Draw all rings into the map of the floor. */
  private sound({ sim, hot }: State, time: number) {
    const { studio: { gl }, map, ring, rings } = this;
    let n = 0;
    const add = (...v: number[]) => {
      if (n < 260) rings.set(v, 8 * n++);
    };
    for (const w of sim.waves) {
      const age = sim.now - w.start, out = age * SOUND, long = (w.bad && NEXT[w.from] !== undefined && sim.nodes[w.from].flood ? BURST : SEND) * SOUND;
      if (out < 0.02 || out - long > FAR) continue;
      const k = (1 - smooth(1.4, FAR + long * 0.5, out)) * (hot < 0 || hot === w.from ? 1 : 0.35);
      add(...PLACES[w.from], Math.max(0, out - long), out, w.bad ? 0 : 1, w.bad ? 1 : 0, k, (w.start * 7.3) % 91);
    }
    if (sim.ship !== null) {
      const [x, z] = shipAt(sim.now - sim.ship), k = this.sailing(sim);
      add(x, z, 0, 3.2, 0, 0, k, -1);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, map.target);
    gl.viewport(0, 0, map.w, map.h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!n || !this.studio.compiled()) return;
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(ring.p);
    gl.uniform4fv(ring.u('u_map'), MAP);
    gl.uniform1f(ring.u('u_time'), time);
    gl.bindBuffer(gl.ARRAY_BUFFER, map.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, rings.subarray(0, n * 8));
    gl.bindVertexArray(map.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SIDES + 1) * 2, n);
    gl.disable(gl.BLEND);
  }
  /** The ship comes out of the dark and goes back into it. */
  sailing(sim: Sim) {
    if (sim.ship === null) return 0;
    const [x, z] = shipAt(sim.now - sim.ship), d = Math.hypot((x - MID[0]) * 0.86, z - MID[1]);
    return 1 - smooth(8.4, 11.6, d);
  }
  ship(sim: Sim): Vec3 {
    const [x, z] = shipAt(sim.now - (sim.ship ?? sim.now));
    return [x, TOP, z];
  }

  frame(s: State, time: number, view: View, fade: Fade, shadow: boolean): Shot {
    const { sim } = s, P = this.parts, g = this.glows.clear(), k = this.strokes.clear(), bob = TOP + 0.05 * Math.sin(time * 1.1) + 0.03 * Math.sin(time * 1.9);
    this.sound(s, time);
    const [bx, bz] = PLACES[BUOY];
    const items: Item[] = [{ part: P.floor, at: STILL }, { part: P.mooring, at: STILL }, { part: P.buoy, at: pose(bx, bob, bz, 0.5, 0.05 * Math.sin(time * 0.9), 0.06 * Math.sin(time * 1.2)) }];
    // ---- sensors, what they hold, and their fences
    SEATS.forEach((at, i) => {
      const n = sim.nodes[i], a = s.anger[i], f = s.fence[i], hot = s.hot === i;
      items.push({ part: P.sensor, at: TILT[i], tint: a > 0.02 ? [1, 0.28, 0.16, a * 0.8] : hot ? [1, 0.94, 0.2, 0.55] : undefined, ink: 1 });
      if (f > 0.02) items.push({ part: P.fence, at: pose(at[0], at[1] - 0.6 * (1 - f), at[2], i), ink: f });
      n.queue.forEach((m, q) => items.push({ part: P.plate, at: pose(at[0], at[1] + 1.4 + q * 0.112, at[2], 0.4), tint: m.bad ? [1, 0.36, 0.22, 1] : [0.42, 0.74, 0.95, 1], ink: 0, shade: false }));
      if (a > 0.02) g.add(HEADS[i], 1.25 + 0.2 * Math.sin(time * 9 + i), [1, 0.2, 0.1], 0.55 * a);
      if (n.sending) g.add(HEADS[i], 0.34, n.queue[0]?.bad ? FALSE : READING, 0.9);
      const to = HEADS[NEXT[i]], dim = s.hot < 0 || hot ? 1 : 0.45;
      k.add([HEADS[i], to], [0.72, 0.86, 0.93, 0.42 * dim * (1 - 0.6 * f)], 1.3, 2, 0, SPAN[i] / 2.4);
    });
    for (const { at, lean, tall, phase } of TUFTS) {
      const w = 0.07 * Math.sin(time * 0.8 + phase), v = 0.05 * Math.cos(time * 0.6 + phase), tip = (t: number): Vec3 => [at[0] + (lean[0] + w) * t * t, at[1] + tall * t, at[2] + (lean[1] + v) * t * t];
      k.add([tip(0), tip(0.4), tip(0.75), tip(1)], [0.46, 0.66, 0.7, 0.55], 1.1);
    }
    // ---- messages on their way
    for (const w of sim.waves) {
      const t = ((sim.now - w.start) * SOUND) / SPAN[w.from];
      if (t < 0 || t > 1) continue;
      const a = HEADS[w.from], b = HEADS[w.to], tone = w.bad ? FALSE : READING;
      k.add([lerp3(a, b, Math.max(0, t - 0.16)), lerp3(a, b, t)], [...tone, 0.95], 2.6, 3);
      g.add(lerp3(a, b, t), 0.2, tone, 0.85);
    }
    // ---- the surface: ripples round the buoy, the ship and its wake
    for (let i = 0; i < 3; i += 1) {
      const q = (time * 0.22 + i / 3) % 1, r = 0.8 + q * 1.7, ring: Vec3[] = Array.from({ length: 41 }, (_, j) => [bx + Math.cos((TAU * j) / 40) * r, TOP, bz + Math.sin((TAU * j) / 40) * r]);
      k.add(ring, [0.7, 0.86, 0.94, 0.4 * (1 - q) * smooth(0, 0.15, q)], 1.2);
    }
    const caught = clamp(1 - (sim.now - sim.landed.at) / 0.5);
    g.add([bx, bob - 1.15, bz], 0.5, sim.landed.bad ? FALSE : READING, caught);
    g.add([bx, bob + 1.66, bz], 0.5, [1, 0.8, 0.25], 0.25 + 0.75 * smooth(0.82, 0.9, Math.sin(time * 2.1)));
    const sail = this.sailing(sim);
    if (sail > 0.01) {
      const [x, , z] = this.ship(sim), [x1, z1] = shipAt(sim.now - sim.ship! + 0.2), way = Math.atan2(z1 - z, x1 - x), c = Math.cos(way), q = Math.sin(way);
      items.push({ part: P.boat, at: pose(x, TOP + 0.05, z, Math.PI - way, 0.02 * Math.sin(time * 1.3), 0, 1.35 * mix(0.6, 1, sail)), ink: sail });
      for (const side of [-1, 1]) for (const [w, f] of [[0.42, 1], [0.24, 0.6]]) {
        const tail = (d: number): Vec3 => [x - c * d - side * q * d * w, TOP, z - q * d + side * c * d * w];
        k.add([tail(5.4 * f), tail(3.6 * f), tail(1.8 * f), tail(0.3)], [0.8, 0.92, 0.97, 0.5 * sail], 1.5, 3);
      }
      for (const h of [0.3, 0.75]) g.add([x + c * 0.2, TOP + h, z + q * 0.2], 0.24, [1, 0.86, 0.5], 0.7 * sail);
      // A line down to the floor marks the spot below it.
      k.add([[x, TOP - 0.2, z], [x, bed(x, z) + 0.1, z]], [0.8, 0.9, 0.95, 0.4 * sail], 1.2, 2, 0, 1.2);
    }
    // ---- a vehicle on its round, fish, and what sinks down slowly
    const a = time * 0.05 + 0.6, at = (b: number): [number, number] => [MID[0] + 5.1 * Math.cos(b) + 0.9 * Math.cos(b * 3), MID[1] + 0.4 + 2.6 * Math.sin(b)];
    const [vx, vz] = at(a), [wx, wz] = at(a + 0.02), l = Math.hypot(wx - vx, wz - vz), dx = (wx - vx) / l, dz = (wz - vz) / l, vy = Math.max(bed(vx, vz), bed(wx, wz)) + 1.35 + 0.08 * Math.sin(time * 0.8);
    items.push({ part: P.vehicle, at: pose(vx, vy, vz, Math.atan2(dz, -dx), 0, 0.05, 0.95) });
    for (const side of [-1, 1]) g.add([vx + dx * 0.42 - dz * side * 0.19, vy - 0.03, vz + dz * 0.42 + dx * side * 0.19], 0.32, [0.95, 1, 0.85], 0.8);
    for (const [r, p, h, w] of [[4.2, 0, 2.1, 0.06], [6.4, 2.4, 1.5, -0.045]]) {
      const b = time * w + p, x = MID[0] - 1 + Math.cos(b) * r, z = MID[1] - 1.4 + Math.sin(b) * r * 0.55, turn = Math.atan2(Math.cos(b) * 0.55 * Math.sign(w), Math.sin(b) * Math.sign(w));
      items.push({ part: P.fish, at: pose(x, bed(x, z) + h, z, turn, 0, 0.04 * Math.sin(time)), ink: 0, shade: false });
    }
    for (let i = 0; i < 110; i += 1) {
      const f = (v: number) => v - Math.floor(v), x = MID[0] + (f(i * 0.618) - 0.5) * 19 + 0.3 * Math.sin(time * 0.2 + i), z = MID[1] + (f(i * 0.387) - 0.5) * 13, y = TOP * f(i * 0.271 - time * 0.012);
      g.add([x, bed(x, z) + y, z], 0.05 + 0.03 * f(i * 0.71), [0.6, 0.78, 0.86], 0.3);
    }
    return {
      view, fade, time, night: 1, items, shadow, shift: 0.6, strokes: k, glows: g,
      sun: { dir: normalize([-0.34, 1, 0.3]), light: [0.66, 0.9, 1], at: [MID[0], 0, MID[1]], reach: 10.5, deep: 20, soft: 2.2 },
      ao: 0.9, reach: 1, line: 0.75, edge: 0.8, uniforms: { u_map: MAP, u_rov: [vx, vz, dx, dz] },
    };
  }
}
