// What the line looks like at a moment. Everything follows from the state of the line,
// so nothing here has a memory of its own.
import { TAU, clamp, mix, normalize, pose, smooth } from '../../scene/math';
import type { Vec3 } from '../../scene/math';
import { Glows, Strokes } from '../kit/studio';
import type { Chunk, Fade, Item, Shot, Studio, View } from '../kit/studio';
import { hand } from './hand';
import { BELT, LANE, NEAR, PLATE, SIGN } from './model';
import type { Model } from './model';
import { AT, OVEN } from './plan';
import type { Line, Station } from './plan';
import { Sign } from './sign';

const f = (v: number) => v.toFixed(3);
export const CHUNK: Chunk = {
  declare: 'uniform highp sampler2D u_dots;uniform float u_lamps;',
  dress: `
void dress(inout Surf s,inout vec3 n,vec3 view){
  if(v_m==23){
    vec2 q=vec2(v_o.x/${f(SIGN.w)}+.5,1.-v_o.y/${f(SIGN.h)})*vec2(${SIGN.across}.,${SIGN.up}.),c=floor(q),e=fract(q)-.5;
    float w=max(fwidth(q.x),fwidth(q.y)),on=mix(1.-smoothstep(.40-w*.7,.40+w*.7,length(e)),.5,smoothstep(.45,.9,w));
    vec3 t=texelFetch(u_dots,ivec2(clamp(c,vec2(0.),vec2(${SIGN.across - 1}.,${SIGN.up - 1}.))),0).rgb;
    s.tint=vec3(.004);s.rough=.5;s.glow+=(t*t*1.5+vec3(.010,.011,.012))*on;
    return;
  }
  if(v_m==15){s.glow+=s.tint*(.35+.75*u_night)*u_lamps;s.tint*=.6;return;}
  if(v_m==13){
    float y=v_o.y*38.,row=floor(y),on=step(.22,fract(y))*step(h21(vec2(row,floor(u_time*.5+row*.37))),.75)*step(fract(v_o.x*2.+.5),.25+.7*h21(vec2(row,3.+floor(u_time*.5+row*.37))));
    s.glow+=vec3(.04,.12,.17)+vec3(.35,.62,.74)*on*.6;s.tint=vec3(.02);return;
  }
  // The colour of a product must be readable at night as well.
  if(v_m==12)s.glow+=s.tint*u_night*.34*step(.12,max(s.tint.r,max(s.tint.g,s.tint.b))-min(s.tint.r,min(s.tint.g,s.tint.b)));
  if(v_m==18){
    vec2 g=abs(fract(v_o.xz*.5)-.5),w=fwidth(v_o.xz*.5);
    float l=max(1.-smoothstep(0.,w.x*1.2,g.x),1.-smoothstep(0.,w.y*1.2,g.y));
    s.tint*=1.-.10*l;s.glow+=vec3(.03,.04,.05)*l*u_night;
  }
  s.glow+=pow(u_tint.rgb,vec3(2.2))*u_tint.a*u_night*.25;
}`,
};

type Spot = [number, number];
const { placerA: PA, placerB: PB, printer: PR } = AT;
/** Where the carts and the carrier wait in the store. */
const HOME: Spot[] = [[-9.1, 5.1], [-6.9, 5.1]], DOCK: Spot = [-12.5, NEAR], DOOR: Spot = [PR, NEAR];
const still = pose(0, 0, 0);

/** A point on the way, the corners taken softly, and where it heads. */
function drive(way: Spot[], q: number): [number, number] {
  const long = way.slice(1).map((p, i) => Math.hypot(p[0] - way[i][0], p[1] - way[i][1])), all = long.reduce((a, b) => a + b, 0);
  const at = (d: number): Spot => {
    let left = clamp(d, 0, all), i = 0;
    while (i < long.length - 1 && left > long[i]) left -= long[i++];
    const t = long[i] ? left / long[i] : 1;
    return [mix(way[i][0], way[i + 1][0], t), mix(way[i][1], way[i + 1][1], t)];
  };
  const d = smooth(0, 1, q) * all, r = 0.35;
  let x = 0, z = 0;
  for (let k = -3; k <= 3; k += 1) {
    const p = at(d + (k / 3) * r * Math.min(1, d / r, (all - d) / r));
    x += p[0] / 7;
    z += p[1] / 7;
  }
  return [x, z];
}
const part = (q: number, a: number, b: number) => clamp((q - a) / (b - a));

type Lamp = 'green' | 'amber' | 'red';
const TONE: Record<Lamp, [number, number, number]> = { red: [1, 0.2, 0.12], amber: [1, 0.72, 0.08], green: [0.2, 0.86, 0.42] };
/** Feet of the lamp poles, from the middle of each station. */
const POLE: Record<Station, Vec3> = { loader: [-0.4, 2.92, -0.4], printer: [-0.82, 2.63, -0.6], placerA: [-1.1, 2.61, -0.6], placerB: [-1.1, 2.61, -0.6], oven: [(OVEN[0] - OVEN[1]) / 2 + 0.16, 2.27, 0.3], camera: [-0.6, 2.71, -0.5], unloader: [-0.4, 2.92, -0.4] };

/** 0 for product A, 1 for product B, and between them while a job changes it over. */
const setup = (line: Line, job: string) => mix(line.kind, 1 - line.kind, line.busy && line.phase !== 'first' ? line.job(job) : 0);

export class Show {
  private parts;
  private glows = new Glows(120);
  private strokes = new Strokes(500);
  private sign = new Sign();
  private dots: WebGLTexture;

  constructor(private studio: Studio, model: Model) {
    const { gl } = studio;
    this.parts = Object.fromEntries(Object.entries(model).map(([k, s]) => [k, studio.part(s)])) as Record<keyof Model, ReturnType<Studio['part']>>;
    this.dots = studio.texture(SIGN.across, SIGN.up, gl.RGBA8, gl.NEAREST);
    studio.textures.set('u_dots', this.dots);
  }

  /** The colour of a station's lamp. */
  static lamp(line: Line, s: Station): Lamp {
    if (line.phase === 'run' || line.phase === 'ahead') return 'green';
    if (line.phase === 'first') return s === 'camera' ? 'amber' : 'green';
    if (line.phase === 'out') return line.boards.some((b) => b.x < AT[s] + 0.8) ? 'green' : 'red';
    const job = { loader: 'rails', printer: 'stencil', placerA: 'carts', placerB: 'carts', oven: 'oven', camera: 'program', unloader: 'rails' }[s], q = line.job(job);
    return q >= 1 ? 'green' : q > 0 ? 'amber' : 'red';
  }

  frame(line: Line, time: number, night: number, view: View, fade: Fade, shadow: boolean, near = 0, shift = 0.5): Shot {
    // The sign goes down into the floor when the camera comes near.
    const board = SIGN.y - 5.2 * smooth(0, 1, near), P = this.parts, g = this.glows.clear(), k = this.strokes.clear(), { gl } = this.studio;
    if (this.sign.draw(line, time)) {
      gl.bindTexture(gl.TEXTURE_2D, this.dots);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SIGN.across, SIGN.up, gl.RGBA, gl.UNSIGNED_BYTE, this.sign.dots);
    }
    const changing = line.busy && line.phase !== 'first', old = line.phase === 'first' ? 1 - line.kind : line.kind, carts = old ? [P.cartB, P.cartA] : [P.cartA, P.cartB], masks = old ? [P.stencilB, P.stencilA] : [P.stencilA, P.stencilB];
    // After a change everything that was new is now in place, until the next one.
    const job = (id: string) => (line.phase === 'first' ? 1 : line.job(id)), home = line.phase === 'first' ? clamp(line.job('first') * 1.15) : 0;
    const wide = mix(0.335, 0.385, setup(line, 'rails'));
    const items: Item[] = [
      { part: P.floor, at: still }, { part: P.legs, at: still }, { part: P.store, at: still }, { part: P.rail, at: pose(0, 0, wide) }, { part: P.rail, at: pose(0, 0, -wide, Math.PI) },
      { part: P.tower, at: pose(AT.loader, 0, 0) }, { part: P.tower, at: pose(AT.unloader, 0, 0) }, { part: P.printer, at: pose(PR, 0, 0) }, { part: P.camera, at: pose(AT.camera, 0, 0) }, { part: P.sign, at: pose(SIGN.x, board, SIGN.z), hidden: near > 0.99 },
    ];
    // ---- racks at both ends go a step at a time
    const fed = line.boards.filter((b) => b.x > AT.loader + 1.2).length + line.made, step = (n: number, t: number) => ((n + smooth(0, 0.35, t)) % 6) * 0.13, last = line.boards[line.boards.length - 1];
    const racks = [P.rackA, P.rackB];
    items.push({ part: racks[line.kind], at: pose(AT.loader, 0.42 + step(fed, last ? clamp((last.x - AT.loader - 0.3) / 2) : 0), 0) }, { part: racks[line.boards.length ? line.boards[0].kind : line.kind], at: pose(AT.unloader, 1.07 - step(line.made, 0), 0) });
    // ---- printer: blade and stencil
    const print = line.work('printer'), m = job('stencil'), bring = job('mask'), [cx, cz] = line.phase === 'first' ? drive([DOOR, DOCK], part(home, 0, 0.6)) : changing ? drive([DOCK, DOOR], bring) : DOCK;
    const rest = BELT + 0.13, dip = print < 0 ? 0 : 0.05 * Math.sin(Math.PI * print), on = changing && m > 0;
    items.push({ part: P.blade, at: pose(PR, rest + 0.06 - dip + 0.35 * (on ? Math.sin(Math.PI * m) : 0), print < 0 ? -0.45 : -0.45 * Math.cos(TAU * print)) });
    items.push({ part: P.carrier, at: pose(cx, 0, cz, 0) });
    // The old one slides out below, the new one goes in above it.
    const out = smooth(0.18, 0.48, m), sink = smooth(0.78, 0.98, m), lift = smooth(0, 0.18, m), into = smooth(0.48, 0.74, m), down = smooth(0.74, 0.9, m);
    if (line.phase === 'first') items.push({ part: masks[0], at: pose(cx, 0.26, cz) }, { part: masks[1], at: pose(PR, rest - dip, 0) });
    else items.push({ part: masks[0], at: pose(PR, mix(rest - dip, 0.26, sink), mix(0, NEAR, out)) }, { part: masks[1], at: changing ? pose(mix(cx, PR, m > 0 ? 1 : 0), mix(mix(0.26, rest + 0.34, lift), rest, down), mix(cz, 0, into)) : pose(cx, 0.26, cz) });
    // ---- placing machines
    ([['placerA', PA], ['placerB', PB]] as const).forEach(([id, x], i) => {
      items.push({ part: P.placer, at: pose(x, 0, 0) });
      const q = line.work(id), [hx, hy, hz] = hand(q, i);
      items.push({ part: P.bridge, at: pose(x + hx - 0.26, 0, 0) }, { part: P.head, at: pose(x + hx - 0.26, BELT + hy, hz) });
      // Carts: the new one waits in front, the old one comes out and makes room.
      const s = part(job('carts'), i * 0.5, i * 0.5 + 0.5), came = part(job('reels'), i * 0.32, 0.68 + i * 0.32), side: Spot = [x - 2.05, 2.7];
      let was: Spot = drive([[x, 1.36], [x, 2.7], side, [side[0], LANE]], part(s, 0, 0.55));
      let fresh: Spot = s > 0 ? drive([[x, LANE + 0.2], [x, 1.36]], part(s, 0.42, 1)) : drive([HOME[i], [HOME[i][0] + 0.8, LANE + 0.2], [x, LANE + 0.2]], came);
      if (line.phase === 'first') {
        was = drive([[side[0], LANE], [HOME[i][0] + 1.2, LANE], HOME[i]], part(home, i ? 0.28 : 0, i ? 1 : 0.72));
        fresh = [x, 1.36];
      } else if (!changing) fresh = HOME[i];
      items.push({ part: carts[0], at: pose(was[0], 0, was[1]) }, { part: carts[1], at: pose(fresh[0], 0, fresh[1]) });
      // The parts list is checked: a red line runs over the reels.
      const check = line.job('list');
      if (changing && check > 0 && check < 1) {
        const y = 0.84 + 0.24 * Math.sin(check * TAU * 4), z = fresh[1] + 0.43;
        k.add([[fresh[0] - 0.78, y, z], [fresh[0] + 0.78, y, z]], [1, 0.22, 0.14, 0.95], 2.4);
        g.add([fresh[0], y, z], 0.5, [1, 0.2, 0.1], 0.4);
      }
    });
    // ---- oven: the glow changes with the product
    const heat = setup(line, 'oven'), hot: Vec3 = [1, mix(0.46, 0.66, heat), mix(0.12, 0.3, heat)], breath = 0.9 + 0.1 * Math.sin(time * 1.7) + (line.phase === 'stop' ? 0.25 * Math.sin(time * 6) * (1 - smooth(0.9, 1, line.job('oven'))) : 0);
    items.push({ part: P.oven, at: pose(AT.oven, 0, 0), tint: [0, 0, 0, 0] });
    for (let i = 0; i < 7; i += 1) g.add([mix(OVEN[0], OVEN[1], (i + 0.5) / 7), 1.0, 0.45], 0.8, hot, mix(0.1, 0.34, night) * breath);
    // ---- camera
    const look = line.work('camera'), good = look > 0.62, first = line.phase === 'first';
    items.push({ part: P.ring, at: pose(AT.camera, 0, 0), tint: look < 0 ? [0.72, 0.8, 0.86, 1] : good ? [0.2, 0.9, 0.45, 1] : [1, 1, 1, 1], shade: false });
    if (look >= 0) g.add([AT.camera, BELT + 0.12, 0], 1.1, good ? [0.2, 1, 0.45] : [0.9, 0.97, 1], (good ? 0.9 : 0.6) * mix(0.5, 1, night));
    // ---- boards
    for (const b of line.boards) {
      const id = `${b.kind ? 'b' : 'a'}${Math.min(3, b.done)}` as 'a0';
      items.push({ part: P[id], at: pose(b.x, BELT, 0), ink: 0.7 });
      if (b.first) g.add([b.x, BELT + 0.1, 0], 1.2, [1, 0.82, 0.2], mix(0.45, 0.8, night));
      if (b.x > OVEN[0] && b.x < OVEN[1]) g.add([b.x, BELT + 0.1, 0.3], 0.5, hot, 0.4);
    }
    // ---- programs go out from the sign to every machine
    const load = line.job('program');
    if (changing && load > 0 && load < 1) for (const s of ['printer', 'placerA', 'placerB', 'oven', 'camera'] as const) {
      const a: Vec3 = [SIGN.x + (AT[s] - SIGN.x) * 0.3, board - 0.1, SIGN.z + 0.1], b: Vec3 = [AT[s], 2.3, -0.1], way: Vec3[] = [];
      for (let i = 0; i <= 14; i += 1) { const t = i / 14; way.push([mix(a[0], b[0], t), mix(a[1], b[1], t) + 1.1 * Math.sin(Math.PI * t), mix(a[2], b[2], t)]); }
      k.add(way, [0.16, 0.5, 0.86, 0.9], 1.6, 2, 0, 1.5);
      const t = (load * 4 + AT[s] * 0.07 + 2) % 1, i = Math.min(13, Math.floor(t * 14)), u = t * 14 - i;
      g.add([mix(way[i][0], way[i + 1][0], u), mix(way[i][1], way[i + 1][1], u), mix(way[i][2], way[i + 1][2], u)], 0.42, [0.3, 0.72, 1], 1);
    }
    // ---- lamps
    for (const s of Object.keys(POLE) as Station[]) {
      const [x, y, z] = POLE[s], now = Show.lamp(line, s);
      (['red', 'amber', 'green'] as const).forEach((c, i) => {
        const lit = c === now && (c !== 'amber' || first || Math.sin(time * 9) > -0.35), [r, q, b] = TONE[c], at: Vec3 = [AT[s] + x, y + (2 - i) * 0.135, z];
        items.push({ part: P.lamp, at: pose(...at), tint: lit ? [r, q, b, 1] : [0.36 + r * 0.16, 0.38 + q * 0.14, 0.4 + b * 0.1, 1], ink: 0.6, shade: false });
        if (lit) g.add([at[0], at[1] + 0.07, at[2]], 0.42, TONE[c], mix(0.3, 0.75, night));
      });
    }
    const sun = mix(1, 0.2, night);
    return {
      view, fade, time, night, items, shadow, shift, strokes: k, glows: g,
      sun: { dir: normalize([-0.42, 1, 0.55]), light: [sun, sun * 0.965, sun * 0.89], at: [0, 0, PLATE.z], reach: 14.6, deep: 30, soft: 1.8 },
      reach: 0.75, ao: 0.95, line: 0.85, edge: 0.85, uniforms: { u_lamps: 1 },
    };
  }
}
