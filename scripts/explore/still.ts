// Runs in the browser that render-explore.mjs opens. Draws one frame of one scene.
import type { Look, Looks } from '../../src/explore/kit/player';
import { INK, Pen } from '../../src/explore/kit/pen';
import { HEAD, QUAD_VS } from '../../src/explore/kit/shaders';
import { OPEN, createStudio } from '../../src/explore/kit/studio';
import type { Camera, Fade, Shot, Studio, View } from '../../src/explore/kit/studio';
import { pose } from '../../src/scene/math';

export interface Order {
  scene: string;
  width: number;
  height: number;
  scale: number;
  /** A look of the scene. The picture is then the box the page places. */
  look?: 'wide' | 'tall';
  time?: number;
  night?: boolean;
  state?: Record<string, unknown>;
  view?: Partial<View>;
  fade?: Fade;
}
interface Stand {
  studio: Pick<Studio, 'resize'>;
  looks: Looks;
  start: number;
  shoot(state: object, time: number, night: number, view: View, fade: Fade): unknown;
}

/** Two rings of light for the hangar's car to stand in. On the page a shader paints them. */
function turntable() {
  const pen = new Pen(), ring = (out: number, width: number, color: number) => pen.turn([[out, 0], [out, 0.03], [out - width, 0.03], [out - width, 0]], color, { n: 120 });
  ring(2.92, 0.07, 0x6fd0dc);
  ring(2.66, 0.03, INK.white);
  return pen.finish();
}

const canvas = document.querySelector('canvas')!;
const scenes: Record<string, () => Promise<Stand>> = {
  campus: async () => {
    const [m, s, l] = await Promise.all([import('../../src/explore/campus/model'), import('../../src/explore/campus/scene'), import('../../src/explore/campus/looks')]);
    const studio = createStudio(canvas, s.CHUNK, true), show = new s.Show(studio, m.build(), await s.years());
    return { studio, looks: l.LOOKS, start: 8, shoot: (state, time, night, view, fade) => studio.render(show.frame({ ...s.START, ...state }, time, night, view, fade, true)) };
  },
  bridge: async () => {
    const [m, s, l] = await Promise.all([import('../../src/explore/bridge/model'), import('../../src/explore/bridge/scene'), import('../../src/explore/bridge/looks')]);
    const studio = createStudio(canvas, s.CHUNK, true), show = new s.Show(studio, m.build());
    return {
      studio, looks: l.LOOKS, start: 8,
      shoot(state, time, night, view, fade) {
        const now = { ...s.START, ...state };
        const at = s.Show.view(now.x, { span: view.span, cx: view.cx, cy: view.cy, dist: view.dist!, near: view.near, far: view.far, tall: false }, now);
        return studio.render(show.frame(now, time, night, at, fade, true), { over: show.sea.pass });
      },
    };
  },
  coasts: async () => {
    const [m, s, l, r] = await Promise.all([import('../../src/explore/coasts/model'), import('../../src/explore/coasts/scene'), import('../../src/explore/coasts/looks'), import('../../src/explore/coasts/relief')]);
    const studio = createStudio(canvas, s.CHUNK, true), show = new s.Show(studio, m.build(), await Promise.all([r.read('estuary'), r.read('salish')]));
    return { studio, looks: l.LOOKS, start: 8, shoot: (state, time, night, view, fade) => studio.render(show.frame({ ...s.START, ...state }, time, night, view, fade, true), show.slab) };
  },
  earth: async () => {
    const [m, s, l] = await Promise.all([import('../../src/explore/earth/model'), import('../../src/explore/earth/scene'), import('../../src/explore/earth/looks')]);
    const studio = createStudio(canvas, s.CHUNK, true), show = new s.Show(studio, m.build(), await s.shore());
    return { studio, looks: l.LOOKS, start: 8, shoot: (state, time, night, view, fade) => studio.render(show.frame({ ...s.START, ...state }, time, night, view, fade, true)) };
  },
  machines: async () => {
    const [x, s, l] = await Promise.all([import('../../src/explore/machines/exhibits'), import('../../src/explore/machines/scene'), import('../../src/explore/machines/looks')]);
    const studio = createStudio(canvas, s.CHUNK, true), show = new s.Show(studio), held = new Set<string>();
    return {
      studio, looks: l.LOOKS, start: 2,
      async shoot(state, time, _night, view) {
        const { id = 'rov', yaw, bare = false, ...rest } = state as { id?: string; yaw?: number; bare?: boolean };
        if (!held.has(id)) await show.load(id, x.EXHIBITS[id].build());
        held.add(id);
        show.choose(id);
        show.bare = bare;
        const rig = x.EXHIBITS[id], now = { ...s.START, ...rest, time, turn: time * 5 }, best = s.aim(rig, now.apart);
        return studio.render(show.frame(now, yaw ?? best.yaw, 1, rig.floor, { ...view, pitch: best.pitch, span: view.span * best.k, target: best.target }, true), show.passes);
      },
    };
  },
  network: async () => {
    const [m, s, l, w] = await Promise.all([import('../../src/explore/network/model'), import('../../src/explore/network/scene'), import('../../src/explore/network/looks'), import('../../src/explore/network/sim')]);
    const studio = createStudio(canvas, s.CHUNK, true), show = new s.Show(studio, m.build());
    return {
      studio, looks: l.LOOKS, start: 8,
      shoot(state, time, _night, view, fade) {
        // The page opens on the same second of the same network.
        const { flood = 0, guard = 0, ship = -1, hot = -1, seed } = state as { flood?: number; guard?: number; ship?: number; hot?: number; seed?: number }, sim = new w.Sim(seed);
        let at = w.WARM;
        sim.run(at);
        if (flood) w.BAD.forEach((i) => sim.flood(i, true));
        sim.run((at += flood));
        if (guard) sim.watch(true);
        sim.run((at += guard));
        if (ship >= 0) sim.sail();
        sim.run(at + Math.max(0, ship));
        const fence = sim.nodes.map((_, i) => (sim.shut(i) ? 1 : 0)), anger = sim.nodes.map((n) => (n.flood ? 1 : 0));
        return studio.render(show.frame({ sim, fence, anger, hot }, time, view, fade, true), show.passes);
      },
    };
  },
  digits: async () => {
    const [m, s, l, n, w, r] = await Promise.all([import('../../src/explore/digits/model'), import('../../src/explore/digits/scene'), import('../../src/explore/digits/looks'), import('../../src/explore/digits/near'), import('../../src/explore/digits/strokes'), import('../../src/scene/math')]);
    const studio = createStudio(canvas, s.CHUNK, true), model = m.build(), show = new s.Show(studio, model);
    return {
      studio, looks: l.LOOKS, start: 8,
      shoot(state, time, night, view, fade) {
        const { digit = 5, seed = 1, pass = 78, vote = 1, k = 15, level = 1 } = state as { digit?: number; seed?: number; pass?: number; vote?: number; k?: number; level?: number };
        const picture = w.picture(w.write(digit, r.random(seed))), { sorted, span } = n.study(model.examples, picture), { votes, best } = n.vote(sorted, model.examples.labels, k), most = Math.max(...votes);
        return studio.render(show.frame({ picture, pass, level, vote, k, best, span, lit: votes.map((v) => v / most), ease: 1 }, time, night, view, fade, true), show.passes);
      },
    };
  },
  line: async () => {
    const [m, s, l, p] = await Promise.all([import('../../src/explore/line/model'), import('../../src/explore/line/scene'), import('../../src/explore/line/looks'), import('../../src/explore/line/plan')]);
    const studio = createStudio(canvas, s.CHUNK, true), show = new s.Show(studio, m.build());
    return {
      studio, looks: l.LOOKS, start: p.WARM,
      shoot(state, time, night, view, fade) {
        // `change` seconds after the key was pressed, with these jobs done ahead
        const { change = -1, early = [] } = state as { change?: number; early?: string[] }, made = p.plan((id) => early.includes(id)), line = new p.Line(made);
        line.run(p.WARM);
        if (change >= 0) line.change(made);
        line.run(p.WARM + Math.max(0, change));
        return studio.render(show.frame(line, time + Math.max(0, change), night, view, fade, true));
      },
    };
  },
  posters: async () => {
    const [m, s, l, a, f] = await Promise.all([import('../../src/explore/posters/model'), import('../../src/explore/posters/scene'), import('../../src/explore/posters/looks'), import('../../src/explore/posters/art'), import('../../src/explore/posters/plates')]);
    await Promise.all([f.fonts(), ...a.POSTERS.map((p) => p.load?.())]);
    const studio = createStudio(canvas, s.CHUNK, true), show = new s.Show(studio, m.build());
    return {
      studio, looks: l.LOOKS, start: 8,
      shoot(state, time, night, view, fade) {
        // `pull`: so many seconds after the line was asked to move one place on
        const { id = a.POSTERS[0].id, value, pull = -1, way = 1, ...rest } = state as { id?: string; value?: number; pull?: number; way?: number; at?: number; apart?: number }, first = a.POSTERS.findIndex((p) => p.id === id);
        const now = { ...s.START, at: first, ...rest, values: s.START.values.map((v, i) => (i === first && value !== undefined ? value : v)) };
        a.POSTERS.forEach((_, i) => show.ink(i, now.values[i], time, i === first || (pull >= 0 && i === (first + way + s.N) % s.N) ? s.LARGE : s.SMALL));
        show.sheets.forEach((e) => e.paper.rest());
        if (pull >= 0) {
          const line = s.Show.line(now.at);
          show.step(now, 0, time, false);
          line.target += way;
          for (let t = 0; t < pull; t += 1 / 60) { line.step(1 / 60); now.at = line.value; show.step(now, 1 / 60, time + t, false); }
        }
        return studio.render(show.frame(now, time, night, view, fade, true), show.passes);
      },
    };
  },
  teleprinter: async () => {
    const [m, s, l, c, i] = await Promise.all([import('../../src/explore/teleprinter/model'), import('../../src/explore/teleprinter/scene'), import('../../src/explore/teleprinter/looks'), import('../../src/explore/teleprinter/machine'), import('../../src/explore/teleprinter/ink')]);
    await i.fonts();
    const studio = createStudio(canvas, s.CHUNK, true), show = new s.Show(studio, m.build());
    show.even = true;
    return {
      studio, looks: l.LOOKS, start: 8,
      shoot(state, time, night, view, fade) {
        // `seconds` after these lines were sent
        const { lines, seconds = 0 } = state as { lines?: string[]; seconds?: number }, machine = new c.Machine();
        machine.run(time);
        if (lines) machine.send(lines);
        machine.run(time + seconds);
        return studio.render(show.frame(machine, time, night, view, fade, true), show.passes);
      },
    };
  },
  hangar: async () => {
    const [m, s, l, a, b, p, h] = await Promise.all([import('../../src/explore/hangar/model'), import('../../src/explore/hangar/scene'), import('../../src/explore/hangar/looks'), import('../../src/explore/kit/atlas'), import('../../src/explore/hangar/hall/boards'), import('../../src/explore/hangar/hall/props'), import('../../src/explore/hangar/hall/plan')]);
    const studio = createStudio(canvas, s.CHUNK, true), [clouds, ground] = await s.globes(), show = new s.Show(studio, m.build(), clouds, ground, await a.pack(b.PICTURES, b.ROOM, b.SHEET, true)), table = studio.part(turntable());
    return {
      studio, looks: l.LOOKS, start: 8,
      shoot(state, time, night, view, fade) {
        // `bare`: no ship, only the car on its table, for explore-dots.mjs; 'car': not even the table, for the opening. `close`: into a cabin, with the car out of the way.
        // `stand`: the camera elsewhere than the place puts it, to look at something closely.
        // `sun`, `uniforms`: other light than the hangar's, for the opening.
        const { place = 'car', bare = false, close = false, stand, sun, uniforms, ...rest } = state as { place?: (typeof l.PLACES)[number]; bare?: boolean | 'car'; close?: boolean; stand?: Partial<ReturnType<typeof l.stand>>; sun?: Partial<Shot['sun']>; uniforms?: Shot['uniforms'] }, i = l.PLACES.indexOf(place) - 1;
        if (!bare) for (const [name, prop] of Object.entries(p.PROPS)) if (!show.has(name as keyof typeof p.PROPS)) show.load(name as keyof typeof p.PROPS, prop.build());
        const now = close ? { ...s.START, heading: 3.1, raised: 1, lit: s.parked(i).lit } : s.parked(i), at = close ? { ...l.berth(i), yaw: h.bearing(i) + Math.PI + 0.2, pitch: 0.05, dist: 9.5, k: 1, at: 11.4, off: 0.2, y: 2, side: 0 } : { ...l.stand(place), ...stand };
        const shot = show.frame({ ...now, ...rest }, time, night, l.see(at, view), fade, true);
        if (!bare) return studio.render(shot, show.passes);
        const P = show['parts'], car = [P.half, P.fill, P.door, P.back, P.bonnet, P.lid, P.one, P.solo, P.wheel, P.discs, P.drums];
        // For the opening the lamps light nothing round them: the opening draws that light itself.
        return studio.render({ ...shot, mirror: false, sun: { ...shot.sun, ...sun }, uniforms: { ...shot.uniforms, ...uniforms }, glows: bare === 'car' ? undefined : shot.glows, items: [...shot.items.filter((i) => car.includes(i.part)), ...(bare === 'car' ? [] : [{ part: table, at: pose(0, 0, 0) }])] }, { over: show.passes.over });
      },
    };
  },
  hub: async () => {
    const [g, w, p, l, k] = await Promise.all([import('../../src/explore/hub/globe'), import('../../src/explore/hub/swarm'), import('../../src/explore/hub/press'), import('../../src/explore/hub/looks'), import('../../src/explore/hub/pack')]);
    const press = p.createPress(canvas, true), globe = new g.Globe(), swarm = new w.Swarm(globe.n, globe);
    const model = async (id: string, night: number) => new w.Model(await k.unpack(await (await fetch(`/explore/dots-${id}-${night ? 'night' : 'day'}.bin`)).arrayBuffer()), g.EYE);
    return {
      studio: { resize: (w: number, h: number, ratio: number) => Boolean(press.resize(w, h, ratio)) }, looks: l.LOOKS, start: 0,
      async shoot(state, _time, night, view) {
        // `from` and `to`: formations by name. `flight`: seconds since the dots left the one for the other
        const { from = 'globe', to, flight = 0, date, yaw = 0, pitch = 0, lon, touch = null } = state as { from?: string; to?: string; flight?: number; date?: string; yaw?: number; pitch?: number; lon?: number; touch?: import('../../src/explore/hub/swarm').Touch | null };
        globe.dark = night > 0.5;
        globe.shade = date ? 1 : 0;
        if (date) globe.sun = g.sunOver(new Date(date));
        if (lon !== undefined) globe.lon = lon;
        const find = async (id: string) => (id === 'globe' ? globe : Object.assign(await model(id, night), { yaw, pitch }));
        swarm.stand(await find(from));
        if (to) {
          swarm.send(await find(to));
          for (let t = 0; t < flight; t += 1 / 60) swarm.step(1 / 60, touch);
        }
        swarm.step(0, touch);
        return press.render({ view, swarm, night });
      },
    };
  },
  // Not a page: the camera on the hub, for explore-dots.mjs only
  camera: async () => {
    const m = await import('./camera'), studio = createStudio(canvas, {}, true), part = studio.part(m.build());
    return {
      studio, looks: m.LOOKS, start: 0,
      shoot: (_state, time, night, view, fade) => studio.render({ view, fade, time, night, items: [{ part, at: pose(0, 0, 0) }], sun: { dir: [-0.55, 0.8, 0.75], light: [0.84, 0.8, 0.74], at: [0, 0, 0], reach: 4.6, deep: 12, soft: 3 }, shadow: true, shift: 0 }),
    };
  },
  // Not a page: the ship of the opening, for render-opening.mjs only
  ship: async () => {
    const m = await import('./ship'), studio = createStudio(canvas, m.CHUNK, true), part = studio.part(m.build());
    return {
      studio, looks: m.LOOKS, start: 0,
      shoot: (_state, time, night, view, fade) => studio.render({ view, fade, time, night, items: [{ part, at: pose(0, 0, 0), ink: 0 }], sun: m.SUN, shadow: true, shift: 0, line: 0.25, ao: 1.3 }),
    };
  },
  // Not a page: the same ship arriving at the earth, for render-arrival.mjs only
  arrival: async () => {
    const m = await import('./ship'), studio = createStudio(canvas, m.ARRIVAL_CHUNK, true), part = studio.part(m.build());
    return {
      studio, looks: m.LOOKS, start: 0,
      shoot: (_state, time, night, view, fade) => studio.render({ view, fade, time, night, items: [{ part, at: pose(0, 0, 0), ink: 0 }], sun: m.ARRIVAL_SUN, shadow: true, shift: 0, line: 0.25, ao: 1.3 }),
    };
  },
  scenes: async () => {
    const [p, r, t] = await Promise.all([import('../../src/explore/scenes/places'), import('../../src/explore/scenes/rig'), import('../../src/explore/scenes/stands')]);
    let rig: InstanceType<typeof r.Rig> | null = null;
    const size = [2, 2, 1];
    return {
      // Every place has a canvas of its own, so the studio here only passes the size on.
      studio: { resize: (w: number, h: number, k: number) => Boolean(size.splice(0, 3, w, h, k)) },
      looks: p.LOOKS, start: 0,
      async shoot(state, time, night, view) {
        const { id = 'strait', place, seconds = 0, ...set } = state as { id?: string; place?: object; seconds?: number } & Record<string, never>, [w, h, ratio] = size;
        if (!rig) {
          const at = { ...p.PLACES.find((q) => q.id === id)!, ...place };
          rig = new r.Rig(await t.STANDS[at.model](canvas, true), at);
        } else if (place) Object.assign(rig.place, place);
        rig.resize(w, h, ratio);
        const now = { ...r.first(rig.place, night > 0.5), ...set }, per = h / view.span, crop = [(view.cx * w - 18 * per) / w, 1 - (view.cy * h + 12 * per) / h, (36 * per) / w, (24 * per) / h] as [number, number, number, number];
        const field = { width: w, height: h, ratio, cx: view.cx, cy: view.cy, span: view.span, crop };
        if (!rig.draw(now, field, time, { grain: 0, fine: true })) return null;
        if (seconds) {
          rig.lens.expose();
          for (let i = 0; i < seconds * 60; i += 1) rig.draw(now, field, time + i / 60, { grain: 0, shadow: i % 8 === 0 });
          rig.lens.shut();
        }
        return true;
      },
    };
  },
};

let stand: Promise<Stand> | null = null, held = '', lens: Camera | null = null;
async function shoot(order: Order) {
  if (!stand || held !== order.scene) {
    if (held) throw new Error('One scene to a page');
    held = order.scene;
    stand = scenes[order.scene]();
  }
  const s = await stand, look: Look = s.looks[order.look ?? 'wide'];
  canvas.style.width = `${order.width}px`;
  canvas.style.height = `${order.height}px`;
  s.studio.resize(order.width, order.height, order.scale);
  const view: View = { target: look.target, yaw: look.yaw, pitch: look.pitch, dist: look.dist, near: look.near, far: look.far, span: (order.height / order.width) * look.w, cx: look.x, cy: look.y, ...order.view };
  for (let i = 0; i < 400; i += 1) {
    const drawn = await s.shoot(order.state ?? {}, order.time ?? s.start, order.night ? 1 : 0, view, order.fade ?? OPEN);
    if (drawn) {
      lens = drawn as Camera;
      return true;
    }
    await new Promise((done) => setTimeout(done, 25));
  }
  return false;
}
/**
 * How far in front of the camera's target every pixel of the last picture lies, as a share of
 * the distance to the target: two bytes each from −1 to 1, rows from the bottom, in base64.
 */
async function relief() {
  const { gl, program, texture, empty, depth, size: [w, h] } = (await stand!).studio as Studio, { near, far, dist } = lens!;
  const to = texture(w, h, gl.RGBA8, gl.NEAREST), buffer = gl.createFramebuffer(), bytes = new Uint8Array(w * h * 4);
  const p = program(QUAD_VS, `${HEAD}uniform sampler2D u_depth;uniform vec3 u_lens;out vec4 o;void main(){
    float d=texelFetch(u_depth,ivec2(gl_FragCoord.xy),0).r,z=u_lens.x*u_lens.y/(u_lens.y-d*(u_lens.y-u_lens.x));
    float v=clamp((1.-z/u_lens.z)*.5+.5,0.,1.)*65535.;o=vec4(floor(v/256.)/255.,floor(mod(v,256.))/255.,0.,1.);}`);
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, to, 0);
  gl.viewport(0, 0, w, h);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  gl.useProgram(p.p);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, depth);
  gl.uniform1i(p.u('u_depth'), 0);
  gl.uniform3f(p.u('u_lens'), near, far, dist);
  gl.bindVertexArray(empty);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const out = new Uint8Array(w * h * 2);
  for (let i = 0; i < w * h; i += 1) [out[i * 2], out[i * 2 + 1]] = [bytes[i * 4], bytes[i * 4 + 1]];
  const blob = new Blob([out]), url = await new Promise<string>((done) => { const r = new FileReader(); r.onload = () => done(r.result as string); r.readAsDataURL(blob); });
  // How many units the picture is high at the target, read back from the matrix
  const m = lens!.vp, row = [m[1], m[5], m[9]], ahead = [-m[3], -m[7], -m[11]], off = row[0] * ahead[0] + row[1] * ahead[1] + row[2] * ahead[2];
  return { w, h, dist, span: (2 * dist) / Math.sqrt(Math.hypot(...row) ** 2 - off ** 2), data: url.split(',')[1] };
}
/** Height of a look's box when it is `width` wide. */
async function tall(scene: string, look: 'wide' | 'tall') {
  const { LOOKS } = (await import(`../../src/explore/${scene}/looks.ts`)) as { LOOKS: Looks };
  return LOOKS[look].h / LOOKS[look].w;
}
/** The box of a scene whose looks stand with its places. */
async function box(scene: string, look: 'wide' | 'tall') {
  const { LOOKS } = (await import(`../../src/explore/${scene}/places.ts`)) as { LOOKS: Looks };
  return LOOKS[look];
}

/** The posters as flat prints, each at the value its page opens with. */
async function prints(width: number) {
  const [a, f, s, p] = await Promise.all([import('../../src/explore/posters/art'), import('../../src/explore/posters/plates'), import('../../src/explore/posters/scene'), import('../../src/explore/posters/press')]);
  await Promise.all([f.fonts(), ...a.POSTERS.map((q) => q.load?.())]);
  return a.POSTERS.map((q) => [q.id, p.press(q, s.FIRST[q.id], 8, width).toDataURL('image/png')]);
}

declare global {
  interface Window {
    shootExplore: typeof shoot;
    tallExplore: typeof tall;
    lookExplore: typeof box;
    printPosters: typeof prints;
    reliefExplore: typeof relief;
  }
}
window.shootExplore = shoot;
window.tallExplore = tall;
window.lookExplore = box;
window.printPosters = prints;
window.reliefExplore = relief;
