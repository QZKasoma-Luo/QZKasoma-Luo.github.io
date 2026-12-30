// The hangar while it is live. The reader picks a cabin: the rings go up, the camera crosses
// the hall, the table turns and the car drives to the door. Or they pick a paint, and the arch
// runs along the car. Or they open the doors, the hood or the trunk, and the table turns that
// side to the camera. One thing waits for another only where it has to.
import { Spring, TAU, apply, clamp, mix, smooth } from '../../scene/math';
import { pack } from '../kit/atlas';
import { inWorker } from '../kit/inworker';
import { Player, gesture } from '../kit/player';
import { OPEN, createStudio, locate } from '../kit/studio';
import { fonts } from '../posters/plates';
import type { Sheet } from '../../scene/draft';
import { PICTURES, ROOM, SHEET } from './hall/boards';
import { CABINS, DRIVE, HIGH, WALL, ahead, bearing } from './hall/plan';
import { PROPS } from './hall/props';
import { UNDER } from './car/open';
import type { Under } from './car/open';
import { Leg } from './leg';
import { CAR, LOOKS, OPENINGS, OPENS, above, berth, see } from './looks';
import type { Opening, Stand } from './looks';
import { build } from './model';
import { CHUNK, START, Show, globes, parked } from './scene';
import type { Model } from './scene';

export interface Hangar {
  /** Drive to a cabin. −1: back to the table. */
  go(i: number): void;
  paint(i: number): void;
  lamps(on: boolean): void;
  above(on: boolean): void;
  /** Open or shut the doors, the hood or the trunk lid. Everything shuts before the car drives off. */
  open(what: Opening, on: boolean): void;
}
export interface Told {
  /** A cabin was pressed in the picture. */
  chosen(i: number): void;
  /** The view from above has begun or ended by itself. */
  above(on: boolean): void;
}

const near = (a: number, to: number) => to + Math.round((a - to) / TAU) * TAU;
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
const exhibits = (i: number) => inWorker<Record<string, Sheet>>(() => new Worker(new URL('./props.worker.ts', import.meta.url), { type: 'module', name: CABINS[i] }), () => PROPS[CABINS[i]]!.build());

export async function mount(host: HTMLElement, canvas: HTMLCanvasElement, from: { cabin: number; paint: number; lamps: boolean }, tell: Told): Promise<Hangar> {
  const studio = createStudio(canvas, CHUNK);
  const [model, [clouds, ground], signs] = await Promise.all([inWorker<Model>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), build), globes(), Promise.race([fonts(), pause(2500)]).then(() => pack(PICTURES, ROOM, SHEET, true))]);
  const show = new Show(studio, model, clouds, ground, signs), state = { ...parked(from.cabin), from: from.paint, to: from.paint, lit: [...parked(from.cabin).lit] };
  const tags = [...host.querySelectorAll<HTMLElement>('[data-berth]')], under = [...host.querySelectorAll<HTMLElement>('[data-under]')];

  // ---- the camera: where it goes, and what the reader's hand adds to it
  const first = from.cabin < 0 ? CAR : berth(from.cabin);
  const eye = { yaw: new Leg(first.yaw), pitch: new Leg(first.pitch), far: new Leg(Math.log(first.dist)), lens: new Leg(first.k / first.dist), at: new Leg(first.at), off: new Leg(first.off), y: new Leg(first.y), side: new Leg(first.side) };
  const turn = new Spring(0, 1.1, 1), tip = new Spring(0, 1.1, 1);
  const stand = (): Stand => {
    const dist = Math.exp(eye.far.value), off = eye.off.value + (up ? 0 : turn.value);
    return { yaw: eye.yaw.value + turn.value, pitch: eye.pitch.value + tip.value, dist, k: eye.lens.value * dist, at: eye.at.value, off, y: eye.y.value, side: eye.side.value };
  };

  // ---- the car and the hall
  let cabin = from.cabin, up = false, tall = false, paint = from.paint, spin = 0, idle = 0, rest = 0, held = false;
  const out = new Leg(state.out), table = new Leg(state.heading), sweep = new Leg(1);
  // What opens: how far it is, whether the reader wants it so, and in which order they asked. The last one is shown.
  const opens = { doors: new Leg(0), hood: new Leg(0), trunk: new Leg(0) }, wanted = { doors: false, hood: false, trunk: false }, asked: Opening[] = [], SECONDS = { doors: 1.3, hood: 1.6, trunk: 1.4 };
  const shown = (): Opening | undefined => (cabin < 0 ? asked[asked.length - 1] : undefined);
  const shut = (k: Opening) => opens[k].value < 1e-3 && !opens[k].moving;
  const raised = new Spring(state.raised, 0.5, 1), lamps = new Spring(from.lamps ? 1 : 0, 2.4, 1), brake = new Spring(0, 3, 1), dive = new Spring(0, 1.5, 0.42), lit = state.lit.map((v) => new Spring(v, 0.7, 1));
  if (from.cabin < 0) raised.snap(0);
  lamps.snap();

  const fly = () => {
    const focus = shown(), to = up ? above(tall) : cabin >= 0 ? berth(cabin) : focus ? OPENS[focus].stand : CAR, yaw = near(eye.yaw.value + turn.value, to.yaw), span = Math.abs(yaw - eye.yaw.value - turn.value), rise = Math.abs(Math.log(to.dist) - eye.far.value);
    const T = clamp(1.5 + span * 0.5 + rise * 0.5, 1.4, 3.2), higher = Math.log(to.dist) > eye.far.value + 0.7, lower = Math.log(to.dist) < eye.far.value - 0.7;
    // What the hand had added becomes part of the way.
    eye.yaw.rest(eye.yaw.value + turn.value);
    eye.pitch.rest(eye.pitch.value + tip.value);
    if (!up) eye.off.rest(eye.off.value + turn.value);
    turn.snap(0);
    tip.snap(0);
    // Over the wall, not through it: up before out, and in before down.
    eye.yaw.go(yaw, T);
    eye.pitch.go(to.pitch, higher ? T * 0.5 : lower ? T * 1.15 : T);
    eye.far.go(Math.log(to.dist), lower ? T * 0.6 : T);
    eye.lens.go(to.k / to.dist, T);
    eye.at.go(to.at, lower ? T * 0.6 : T);
    eye.off.go(to.off, T);
    eye.y.go(to.y, T);
    eye.side.go(to.side, T);
  };
  /** Set the table, the car and the arch going, as far as they may by now. */
  const work = (dt: number) => {
    const focus = shown(), goal = cabin >= 0 ? bearing(cabin) : focus ? OPENS[focus].heading : START.heading, still = sweep.moving || sweep.value < 1;
    const aside = Math.abs(table.goal - near(table.goal, goal)) > 1e-3 || table.moving;
    // Nothing opens away from the table; the doors shut while the arch has to pass them, and open again after it.
    for (const k of OPENINGS) {
      const to = wanted[k] && cabin < 0 && out.value < 0.05 && !(k === 'doors' && (paint !== state.to || still)) ? 1 : 0;
      if (opens[k].goal !== to) opens[k].go(to, SECONDS[k] * Math.max(0.4, Math.abs(to - opens[k].value)));
    }
    const closed = OPENINGS.every(shut);
    if (cabin < 0 || aside) {
      if (out.goal !== 0) out.go(0, 0.8 + 0.16 * Math.abs(out.value));
    } else if (!still && closed && out.goal !== DRIVE) out.go(DRIVE, 2.3);
    // Turning starts once the wheels are back on the table.
    if (out.value < 0.12 && !still) {
      const to = near(table.value, goal);
      if (cabin >= 0 || focus ? Math.abs(table.goal - to) > 1e-3 : away) {
        table.go(to, 0.9 + 0.5 * Math.abs(to - table.value));
        away = false;
        spin = idle = 0;
      }
    }
    if (paint !== state.to && !still && !out.moving && !table.moving && shut('doors')) {
      state.from = state.to;
      state.to = paint;
      sweep.rest(0);
      sweep.go(1, 2.5);
    }
    // Nobody is doing anything: the table turns slowly by itself.
    rest = cabin < 0 && !focus && !up && !held && !away && !table.moving && !out.moving && !still ? rest + dt : 0;
    idle = mix(idle, rest > 0.6 ? 0.085 : 0, 1 - Math.exp(-dt * 1.2));
    spin *= Math.exp(-dt * 1.7);
    if (!table.moving && cabin < 0 && !focus && !held) table.rest(table.value + (spin + idle) * dt);
  };
  /** The car still has to turn back to how it is shown. */
  let away = false;

  const player: Player = new Player({
    host, canvas, studio, looks: LOOKS, start: 8, springs: [turn, tip, raised, lamps, brake, dive, ...lit], passes: show.passes, pixels: 2.6e6,
    busy: () => !player.quiet && (idle > 0.01 || Math.abs(spin) > 0.01 || [out, table, sweep, ...Object.values(opens), ...Object.values(eye)].some((l) => l.moving)),
    step(now) {
      const legs = [out, table, sweep, ...Object.values(opens), ...Object.values(eye)];
      work(now.quiet ? 0 : now.dt);
      for (const l of legs) l.step(now.dt);
      if (now.quiet) {
        // Nothing moves here, so everything is where it was going.
        state.from = state.to = paint;
        sweep.rest(1);
        const focus = shown();
        table.rest(cabin >= 0 ? bearing(cabin) : focus ? OPENS[focus].heading : away ? START.heading : table.value);
        out.rest(cabin < 0 ? 0 : DRIVE);
        away = false;
        for (const l of [...Object.values(opens), ...Object.values(eye)]) l.rest();
      }
      // The rings go up out of the way whenever the camera leaves its place before the car.
      raised.target = cabin < 0 && !up && !shown() ? 0 : 1;
      lit.forEach((s, i) => (s.target = up ? 1 : cabin < 0 ? 0.5 : i === cabin ? 1 : 0.25));
      const slows = out.speed * out.push < -0.4;
      brake.target = slows || (out.moving && out.goal === 0) ? 1 : 0;
      dive.target = clamp(-out.push * 0.0032, -0.016, 0.016);
      state.rolled += out.speed * now.dt;
      Object.assign(state, { heading: table.value, out: out.value, dive: dive.value, sweep: sweep.value, lamps: lamps.value, brake: brake.value, lit: lit.map((s) => s.value), lane: cabin, raised: raised.value, doors: opens.doors.value, hood: opens.hood.value, trunk: opens.trunk.value });
    },
    shot(now) {
      const s = stand(), k = now.quiet ? 0 : 1, calm = up ? 0.3 : 1;
      s.yaw += player.lean[0].value * 0.035 * k * calm;
      s.off += up ? 0 : player.lean[0].value * 0.035 * k;
      s.pitch = clamp(s.pitch - player.lean[1].value * 0.02 * k * calm, 0.015, 1.45);
      // The roof comes off as soon as the camera is above it.
      state.roof = s.y + s.dist * Math.sin(s.pitch) < HIGH - 0.4;
      state.polish = 1 - smooth(0.45, 0.75, s.pitch);
      const moving = out.moving || table.moving || OPENINGS.some((k) => opens[k].moving) || Math.abs(spin) > 0.02 || idle > 0.01;
      return show.frame(state, now.time, now.night, see(s, now), OPEN, now.shadow || moving);
    },
    resized(now) {
      if (now.tall === tall) return;
      tall = now.tall;
      if (up) fly();
    },
    after() {
      // The names under the hood, once it is up and the camera has come to look
      const body = Show.body(state), bay = !up && shown() === 'hood' && opens.hood.value > 0.97 && eye.at.left < 0.3;
      player.label([
        ...tags.map((el, i) => ({ el, at: ahead(bearing(i), 13.1, 3.8), hidden: !up || eye.yaw.left > 0.3 })),
        ...under.map((el) => ({ el, at: apply(body, UNDER[el.dataset.under as Under]), hidden: !bay })),
      ]);
    },
  });

  // ---- hands
  let side = 0, lift = 0;
  gesture(host, {
    start() {
      held = true;
      spin = 0;
      side = cabin < 0 && !up && !shown() ? table.value : turn.value;
      lift = tip.value;
    },
    move(dx, dy) {
      if (up) {
        turn.target = side - dx * 0.006;
        tip.target = clamp(lift + dy * 0.003, -0.3, 0.45);
      } else if (shown()) {
        // Something is open: the camera goes round it a little, the table stays.
        turn.target = clamp(side - dx * 0.0032, -0.6, 0.6);
        tip.target = clamp(lift + dy * 0.0024, -0.3, 0.35);
      } else if (cabin < 0) {
        if (out.value < 0.05 && !table.moving && !sweep.moving) table.rest(side + dx * 0.0078);
        else side = table.value - dx * 0.0078;
        tip.target = clamp(lift + dy * 0.0022, -0.05, 0.4);
      } else {
        turn.target = clamp(side - dx * 0.0032, -0.16, 0.95);
        tip.target = clamp(lift + dy * 0.0024, -0.14, 0.4);
      }
      player.next();
    },
    end(vx) {
      held = false;
      if (up) turn.target -= vx * 0.0016;
      else if (cabin < 0 && !shown() && !player.quiet) spin = clamp(vx * 0.0078, -5, 5);
      player.next();
    },
    tap(e) {
      held = false;
      const i = hit(e);
      if (i >= 0 && i !== cabin) tell.chosen(i);
    },
  });
  /** The cabin under the pointer, or −1. */
  function hit(e: PointerEvent): number {
    const c = player.camera, r = host.getBoundingClientRect();
    if (!c) return -1;
    let best = -1, least = 0.14;
    for (let i = 0; i < CABINS.length; i += 1) {
      // Close enough: the middle of every cabin, as far as it is in view
      for (const y of [0.8, 2.6]) {
        const [x, t, w] = locate(c.vp, ahead(bearing(i), up ? WALL + 2.1 : WALL, y)), d = Math.hypot((x * r.width - e.clientX + r.left) / r.height, (t * r.height - e.clientY + r.top) / r.height);
        if (w > 0.5 && d < least) [best, least] = [i, d];
      }
    }
    return best;
  }
  tags.forEach((el, i) => el.addEventListener('click', () => tell.chosen(i)));

  // ---- what stands in the cabins: the chosen one first, the others while the reader looks on
  const fetching = new Map<number, Promise<void>>();
  const fetch = (i: number) => {
    const name = CABINS[i];
    if (i < 0 || !PROPS[name]) return Promise.resolve();
    if (!fetching.has(i)) fetching.set(i, exhibits(i).then((sheets) => {
      show.load(name, sheets);
      player.forgive();
    }));
    return fetching.get(i)!;
  };
  if (from.cabin >= 0) await fetch(from.cabin);
  void (async () => {
    for (let i = 0; i < CABINS.length; i += 1) {
      await new Promise((done) => setTimeout(done, 600));
      await fetch(i).catch(() => undefined);
    }
  })();

  const look = (on: boolean) => {
    if (up === on) return;
    up = on;
    tell.above(on);
  };
  return {
    go(i) {
      if (i === cabin && !up) return;
      if (i < 0 && cabin >= 0) away = true;
      cabin = i;
      // Off to a cabin: everything shuts first, and stays shut on the way back.
      if (i >= 0) {
        asked.length = 0;
        for (const k of OPENINGS) wanted[k] = false;
      }
      look(false);
      void fetch(i);
      fly();
      player.forgive();
    },
    paint(i) {
      paint = i;
      player.forgive();
    },
    lamps(on) {
      lamps.target = on ? 1 : 0;
      player.next();
    },
    above(on) {
      if (up === on) return;
      look(on);
      fly();
      player.forgive();
    },
    open(what, on) {
      if (wanted[what] === on) return;
      wanted[what] = on;
      const was = shown(), at = asked.indexOf(what);
      if (at >= 0) asked.splice(at, 1);
      if (on) asked.push(what);
      if (shown() !== was) fly();
      player.forgive();
    },
  };
}
