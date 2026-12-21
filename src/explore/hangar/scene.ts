// The hangar at one moment: a car on a turntable in the middle of a ship's round hall,
// the earth behind the window, six cabins round it. Pure functions of a state.
import type { Sheet } from '../../scene/draft';
import { TAU, apply, clamp, invert, mix, multiply, pose, smooth } from '../../scene/math';
import type { Mat4, Vec3 } from '../../scene/math';
import type { Atlas } from '../kit/atlas';
import { FILM, MODEL_VS, NOISE } from '../kit/shaders';
import { Glows, OPEN, camera } from '../kit/studio';
import type { Chunk, Fade, Item, Part, Pass, Shot, Studio, View } from '../kit/studio';
import { COAT, COAT_DECLARE, glassShader } from './car/coat';
import type { CarPart } from './car';
import { BACK, DOOR, HOOD, LID, swing } from './car/open';
import { DECK_FS, VIEW_FS, VIEW_VS } from './hall/deck';
import { HALL, LIGHT_DECLARE, SPACE, globe } from './hall/light';
import { CUT, MATTER, MATTER_DECLARE } from './hall/matter';
import { CABINS, DRIVE, MIDDLE, WALL, ahead, bearing, steer, wall } from './hall/plan';
import type { Cabin } from './hall/plan';
import { LOG, PROPS } from './hall/props';

export type HallPart = 'shell' | 'cabins' | 'lids' | 'ceiling' | 'hull' | 'floor' | 'hoop' | 'ring' | 'arch';
export type Model = Record<CarPart | HallPart, Sheet>;

export interface State {
  /** Bearing of the nose, and how far the car has driven out that way. */
  heading: number;
  out: number;
  /** Metres the wheels have rolled, and how much the body dips at the front. */
  rolled: number;
  dive: number;
  /** Paint from and to, and where between them the arch stands, 0–1. */
  from: number;
  to: number;
  sweep: number;
  lamps: number;
  brake: number;
  lit: number[];
  /** The chosen cabin, or −1. */
  lane: number;
  /** The rings have gone up, out of the way: 0–1. */
  raised: number;
  /** The roof is on. */
  roof: boolean;
  /** How much the floor mirrors, 0–1. From above nobody would see it. */
  polish: number;
  /** How far the doors, the hood and the trunk lid are open, 0–1. The rear doors follow the front ones. */
  doors: number;
  hood: number;
  trunk: number;
}
export const START: State = { heading: -0.82, out: 0, rolled: 0.2, dive: 0, from: 0, to: 0, sweep: 1, lamps: 1, brake: 0, lit: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5], lane: -1, raised: 0, roof: true, polish: 1, doors: 0, hood: 0, trunk: 0 };
/** The car has arrived at a cabin. */
export const parked = (i: number): State => (i < 0 ? START : { ...START, heading: bearing(i), out: DRIVE, rolled: START.rolled + DRIVE, raised: 1, lane: i, lit: CABINS.map((_, k) => (k === i ? 1 : 0.25)) });

const picture = async (name: string) => createImageBitmap(await (await fetch(`/explore/earth-${name}.avif`)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
/** The earth: where there are clouds, and what lies below them. */
export const globes = () => Promise.all([picture('clouds'), picture('ground')]);

export interface Paint { id: string; lively: Vec3; deep: Vec3; metal: number }
/** The factory paints of the 2024 GT that this page offers. The first is the one on the owner's car, so the stills have it too. */
export const PAINTS: Paint[] = [
  { id: 'snow', lively: [0.82, 0.812, 0.79], deep: [0.47, 0.5, 0.54], metal: 0.35 },
  { id: 'soul', lively: [0.66, 0.012, 0.028], deep: [0.09, 0, 0.006], metal: 0.85 },
  { id: 'machine', lively: [0.3, 0.315, 0.33], deep: [0.03, 0.034, 0.038], metal: 0.9 },
  { id: 'polymetal', lively: [0.32, 0.37, 0.4], deep: [0.1, 0.125, 0.14], metal: 0.35 },
  { id: 'ceramic', lively: [0.6, 0.615, 0.6], deep: [0.34, 0.36, 0.365], metal: 0.45 },
];

export const CHUNK: Chunk = {
  studio: true,
  declare: `uniform float u_lane;${LIGHT_DECLARE}${COAT_DECLARE}${MATTER_DECLARE}`,
  cut: CUT,
  sky: `${SPACE}${HALL}`,
  dress: `${COAT}${MATTER}
void dress(inout Surf s,inout vec3 n,vec3 view){if(v_m>33)hall(s,n,view);else if(v_m>23)coat(s,n,view);else stock(s,n,view);}`,
  // Seams stay dark at night: this is paint, not a chart.
  inkpen: 'vec3 pen(vec3 c){return vec3(.02,.024,.03);}',
};

const FLIP = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1]), STILL = pose(0, 0, 0);
/** The middle of the machine in the second cabin, and the way its logs go. */
const THROUGH = (() => { const m = wall(bearing(1)), [x, , z] = apply(m, [LOG.at[0], 0, LOG.at[1]]), [a, , b] = apply(m, [LOG.at[0] + LOG.way[0], 0, LOG.at[1] + LOG.way[1]]); return [x, z, a - x, b - z]; })();
const EARTH = globe(0.2, 0.05, 0.36, 0.3), DAWN: Vec3 = [-0.66, 0.42, 0.62];

export class Show {
  private parts: Record<keyof Model, Part>;
  private glows = new Glows(60);
  /** Glass of this frame, drawn after everything else: the cabins' first, the car's on top. */
  private see: { part: Part; at: Mat4 }[] = [];
  private props = new Map<Cabin, Record<string, Part>>();
  private at: Float32Array;
  private deck;
  private view;
  private pane;

  constructor(private studio: Studio, model: Model, clouds: TexImageSource, ground: TexImageSource, signs: Atlas) {
    this.parts = Object.fromEntries(Object.entries(model).map(([k, s]) => [k, studio.part(s)])) as Record<keyof Model, Part>;
    studio.textures.set('u_clouds', studio.picture(clouds, { mip: true }));
    studio.textures.set('u_ground', studio.picture(ground, { mip: true }));
    studio.textures.set('u_sheet', studio.picture(signs.sheet, { mip: true }));
    this.at = signs.at;
    this.deck = studio.program(MODEL_VS, DECK_FS);
    this.view = studio.program(VIEW_VS, VIEW_FS);
    this.pane = studio.program(MODEL_VS, glassShader(`${SPACE}${HALL}${FILM}`, NOISE + LIGHT_DECLARE));
  }

  /** The exhibits of a cabin have been drafted. */
  load(name: Cabin, sheets: Record<string, Sheet>) {
    this.props.set(name, Object.fromEntries(Object.entries(sheets).map(([k, s]) => [k, this.studio.part(s)])));
  }
  has(name: Cabin) {
    return this.props.has(name);
  }

  /** The car's frame: its axis along −x, as the model was drawn. */
  static car(s: State): Mat4 {
    return multiply(pose(Math.sin(s.heading) * s.out, 0, Math.cos(s.heading) * s.out, steer(s.heading)), pose(-MIDDLE, 0, 0));
  }
  /** The frame of the body, which dips a little at the front as the car brakes. */
  static body(s: State): Mat4 {
    return multiply(multiply(Show.car(s), pose(MIDDLE, 0, 0, 0, 0, s.dive)), pose(-MIDDLE, 0, 0));
  }

  frame(s: State, time: number, night: number, view: View, fade: Fade, shadow: boolean, shift = 0): Shot {
    const P = this.parts, car = Show.car(s), low = Show.body(s);
    const items: Item[] = [{ part: P.shell, at: STILL, ink: 0.5, shade: false }, { part: P.cabins, at: STILL, ink: 0.45 }, { part: P.lids, at: STILL, ink: 0, shade: false, hidden: !s.roof }, { part: P.ceiling, at: STILL, ink: 0, shade: false, hidden: !s.roof }, { part: P.hull, at: STILL, ink: 0.5, shade: false, hidden: s.roof }];
    // The two rings tilt a little, each in its own time.
    const t = time * 0.35, float = 3.36 + 1.7 * s.raised + 0.03 * Math.sin(t * 1.3);
    items.push({ part: P.hoop, at: pose(0, float, 0, t * 0.22, 0.035 * Math.sin(t), 0.035 * Math.cos(t * 0.8)), ink: 0, shade: false });
    items.push({ part: P.ring, at: pose(0, float + 0.34, 0, -t * 0.3, 0.1 * Math.sin(t * 0.7 + 1), 0.1 * Math.cos(t * 0.6)), ink: 0, shade: false });
    const sweep = clamp(s.sweep), along = 2.75 - 5.5 * smooth(0.1, 0.9, sweep), axis = [-Math.sin(s.heading), -Math.cos(s.heading)], busy = smooth(0.06, 0.14, sweep) * (1 - smooth(0.86, 0.94, sweep));
    // The arch comes up through the floor behind the car and goes down in front of it.
    const up = smooth(0, 0.14, sweep) * (1 - smooth(0.86, 1, sweep)), stand = along - s.out;
    items.push({ part: P.arch, at: pose(axis[0] * stand, (up - 1) * 2.4, axis[1] * stand, steer(s.heading)), ink: 0, shade: false, hidden: up < 0.001 });
    this.see = [];
    const g = this.glows.clear(), [W, H] = this.studio.size, { vp } = camera(view, W / H);
    CABINS.forEach((name, i) => {
      const parts = this.props.get(name), [x, , z] = ahead(bearing(i), WALL + 2), w = vp[3] * x + vp[7] * 1.5 + vp[11] * z + vp[15];
      // Only what the camera can see: these models are the heaviest in the hall.
      if (!parts || w < 0.5 || Math.abs(vp[0] * x + vp[4] * 1.5 + vp[8] * z + vp[12]) > w + 3.6 * Math.hypot(vp[0], vp[4], vp[8])) return;
      const on = s.lit[i], base = wall(bearing(i)), prop = PROPS[name]!;
      for (const t of prop.stand(time, on)) {
        const at = multiply(base, t.at);
        if (t.glass) this.see.push({ part: parts[t.part], at });
        else items.push({ part: parts[t.part], at, tint: t.tint, ink: t.ink });
      }
      for (const [p, size, color, gain] of prop.glow?.(time, on) ?? []) g.add(apply(base, p), size, color, gain);
    });
    // Each half of the car with what opens on it, turned about its hinge; the glass goes with it.
    const front = clamp(s.doors / 0.85), rear = clamp((s.doors - 0.15) / 0.85);
    for (const m of [low, multiply(low, FLIP)]) {
      const door = multiply(m, swing(DOOR, front)), back = multiply(m, swing(BACK, rear)), bonnet = multiply(m, swing(HOOD, s.hood)), lid = multiply(m, swing(LID, s.trunk));
      items.push({ part: P.half, at: m, ink: 0.7 }, { part: P.fill, at: m, ink: 0.5 }, { part: P.door, at: door, ink: 0.7 }, { part: P.back, at: back, ink: 0.7 }, { part: P.bonnet, at: bonnet, ink: 0.7 }, { part: P.lid, at: lid, ink: 0.7 });
      items.push({ part: P.boot, at: m, ink: 0.5, hidden: s.trunk < 1e-3 });
      // In the order the panes were laid: one layer of glass seen through another must blend the same.
      this.see.push({ part: P.doorPane, at: door }, { part: P.backPane, at: back }, { part: P.glass, at: m }, { part: P.lens, at: lid });
    }
    items.push({ part: P.bay, at: low, ink: 0.5, hidden: s.hood < 1e-3 });
    const spin = s.rolled / 0.325;
    for (const m of [car, multiply(car, FLIP)]) for (const [x, z, brake] of [[0, 0.7835, 'discs'], [2.725, 0.79, 'drums']] as const) {
      items.push({ part: P.wheel, at: multiply(m, pose(x, 0.325, z, 0, 0, spin)), ink: 0.4 }, { part: P[brake], at: multiply(m, pose(x, 0.325, z)), ink: 0 });
    }
    items.push({ part: P.one, at: low, ink: 0.7 }, { part: P.solo, at: low, ink: 0.5 });
    // Lamps: the rings in front, the rings behind
    const spot = (p: Vec3, size: number, color: Vec3, gain: number) => { for (const z of [1, -1]) g.add(apply(low, [p[0], p[1], p[2] * z]), size, color, gain); };
    spot([-0.6, 0.655, 0.6], 0.34, [0.95, 0.97, 1], 0.34 * s.lamps);
    spot([3.6, 0.8, 0.62], 0.36, [1, 0.1, 0.06], 0.22 * s.lamps + 0.5 * s.brake);
    const away = smooth(1, 5, s.out), a = PAINTS[s.from], b = PAINTS[s.to], at: Vec3 = [Math.sin(s.heading) * s.out, 0, Math.cos(s.heading) * s.out];
    // How far along the car a point in the hall is: the arch paints by this, so what is open takes the paint where it stands.
    const inv = invert(low), ruler = [inv[0], inv[4], inv[8], inv[12]];
    return {
      view, fade, time, night, items, shadow, shift, mirror: s.polish > 0.01,
      // Shadows of the car; once it has driven out, of the cabin in front of it as well
      sun: { dir: [-0.3, 1, 0.34], light: [0.62, 0.6, 0.57].map((v) => v * (night ? 0.5 : 1)) as Vec3, at: [at[0] * (1 + 0.82 * away), 0.6, at[2] * (1 + 0.82 * away)], reach: mix(3.6, 7.4, away), deep: 12, soft: mix(5, 3, away) },
      glows: this.glows, ao: 0.85, reach: 0.7, line: 0, edge: 0.7,
      uniforms: {
        ...EARTH, u_dawn: DAWN, u_far: 1.1, u_stars: 1, u_shine: 0.82, u_lit: s.lit, u_rings: 1, u_hoop: [0, float, 0, 1], u_arch: [stand, axis[0], axis[1], busy],
        u_paint: a.lively, u_deep: a.deep, u_metal: a.metal, u_paint2: b.lively, u_deep2: b.deep, u_metal2: b.metal, u_coat: [MIDDLE + along, busy], u_ruler: ruler, u_lamps: s.lamps, u_brake: s.brake, u_at: this.at, u_log: THROUGH, u_cut: LOG.cut,
        u_car: [at[0], at[2], Math.sin(s.heading), Math.cos(s.heading)], u_spin: -s.heading, u_lane: s.lane, u_polish: s.polish, u_beam: s.lamps * smooth(0.2, 1.4, s.out),
      },
    };
  }

  private send(u: (name: string) => WebGLUniformLocation | null, shot: Shot, eye: Vec3) {
    const { gl } = this.studio;
    for (const [k, v] of Object.entries(shot.uniforms!)) {
      const at = u(k);
      if (!at) continue;
      if (typeof v === 'number') gl.uniform1f(at, v);
      else if (v.length === 2) gl.uniform2fv(at, v);
      else if (v.length === 3) gl.uniform3fv(at, v);
      else if (v.length === 4) gl.uniform4fv(at, v);
      else if (v.length > 16) gl.uniform4fv(at, v);
      else gl.uniform1fv(at, v);
    }
    let unit = 2;
    for (const [name, t] of this.studio.textures) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(u(name), unit);
      unit += 1;
    }
    gl.uniform3fv(u('u_eye'), eye);
    gl.uniform1f(u('u_time'), shot.time);
    gl.uniform1f(u('u_night'), shot.night);
    return unit;
  }

  readonly passes: { under: Pass; over: Pass } = {
    under: ({ camera, shot, width, height, px }) => {
      const { gl } = this.studio;
      // Space first, on everything
      gl.useProgram(this.view.p);
      this.send(this.view.u, shot, camera.eye);
      gl.uniformMatrix4fv(this.view.u('u_back'), false, invert(camera.vp));
      gl.depthMask(false);
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(this.studio.empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      const { p, u } = this.deck;
      gl.useProgram(p);
      const unit = this.send(u, shot, camera.eye), d = shot.sun.dir, l = Math.hypot(...d);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.studio.shadowMap);
      gl.uniform1i(u('u_shadow'), 0);
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, this.studio.mirror);
      gl.uniform1i(u('u_mirror'), unit);
      gl.uniformMatrix4fv(u('u_vp'), false, camera.vp);
      gl.uniformMatrix4fv(u('u_light'), false, this.studio.lightMatrix);
      gl.uniformMatrix4fv(u('u_model'), false, STILL);
      gl.uniform3f(u('u_sun'), d[0] / l, d[1] / l, d[2] / l);
      gl.uniform3fv(u('u_sunlight'), shot.sun.light);
      gl.uniform1f(u('u_soft'), shot.sun.soft ?? 2);
      gl.uniform2f(u('u_size'), width, height);
      gl.uniform1f(u('u_px'), px);
      this.studio.draw(this.parts.floor.solid);
      // The model pass must not read the picture it is drawn next to.
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, null);
    },
    over: ({ camera, shot }) => {
      const { gl } = this.studio, { p, u } = this.pane, d = shot.sun.dir, l = Math.hypot(...d);
      gl.useProgram(p);
      this.send(u, shot, camera.eye);
      gl.depthMask(false);
      gl.uniformMatrix4fv(u('u_vp'), false, camera.vp);
      gl.uniform3f(u('u_sun'), d[0] / l, d[1] / l, d[2] / l);
      for (const { part, at } of this.see) {
        gl.uniformMatrix4fv(u('u_model'), false, at);
        this.studio.draw(part.solid);
      }
      gl.depthMask(true);
    },
  };
}
export { OPEN, TAU };
