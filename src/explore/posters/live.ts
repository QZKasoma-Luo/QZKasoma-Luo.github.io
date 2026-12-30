// The loft while it is live: pull the line, set a poster, blow on the paper, take the
// inks off it.
import { Spring, apply, clamp, mix, smooth } from '../../scene/math';
import type { Vec3 } from '../../scene/math';
import { Player, gesture } from '../kit/player';
import { createStudio, locate } from '../kit/studio';
import type { View } from '../kit/studio';
import { POSTERS } from './art';
import { SHEET, nearest } from './hang';
import { LOOKS } from './looks';
import { build } from './model';
import { fonts } from './plates';
import { CHUNK, LARGE, N, SMALL, Show } from './scene';
import type { State } from './scene';

export interface Loft {
  choose(id: string): void;
  /** A poster's own slider, 0–1. */
  value(id: string, v: number): void;
  apart(on: boolean): void;
}
export interface Told {
  /** The reader pulled another poster to the front. */
  chosen(id: string): void;
  /** A poster moved its own slider. */
  moved(id: string, v: number): void;
}

/** On its first visit a poster shows what can move: out to this value and back. */
const SHOW: Record<string, number> = { span: 0.86, near: 0.8, flood: 0.78, stop: 1, coast: 0.74, ring: 1, find: 0.2, pigy: 1, liuxi: 1 };
const index = (id: string) => Math.max(0, POSTERS.findIndex((p) => p.id === id));
const pause = (ms = 0) => new Promise((done) => setTimeout(done, ms));

export async function mount(host: HTMLElement, canvas: HTMLCanvasElement, from: { id: string; values: Record<string, number> }, tell: Told): Promise<Loft> {
  // Some posters have to be worked out first. The one in front is waited for, the others get a moment.
  const here = new Set<number>(), post = POSTERS.map((p, i) => Promise.resolve(p.load?.()).then(() => here.add(i), () => undefined));
  const studio = createStudio(canvas, CHUNK), show = new Show(studio, build());
  const first = index(from.id), values = POSTERS.map((p) => new Spring(from.values[p.id], 1.1, 1));
  await Promise.all([fonts(), post[first], Promise.race([Promise.all(post), pause(700)])]);
  // One poster after the other, so that the page can breathe in between.
  const printed = new Set<number>();
  for (let k = 0; k < N; k += 1) {
    const i = (first + k) % N;
    if (k && !here.has(i)) continue;
    show.ink(i, values[i].value, START, k ? SMALL : LARGE);
    printed.add(i);
    await pause();
  }

  const line = Show.line(first), apart = new Spring(0, 0.62, 1), turn = new Spring(0, 1.2, 1), tip = new Spring(0, 1.2, 1);
  const state: State = { at: first, values: values.map((v) => v.value), apart: 0 };
  const marks = [...host.querySelectorAll<HTMLElement>('[data-mark]')].map((el) => ({ el, name: el.dataset.mark! }));
  let main = first, drawn = 0, open = false, held = false;
  /** Posters whose picture is out of date. */
  const fresh = new Set<number>();
  const print = (i: number, time: number, size: number) => {
    show.ink(i, values[i].value, time, size);
    fresh.delete(i);
    if (size === LARGE) drawn = time;
  };
  // The little show of a first visit: which poster, and for how long already
  let play: { i: number; t: number; home: number } | null = null;
  const seen = new Set<number>();
  const arrive = (i: number) => {
    if (seen.has(i) || player.quiet) return;
    seen.add(i);
    play = { i, t: 0, home: values[i].target };
  };
  const stop = () => {
    if (!play) return;
    values[play.i].target = play.home;
    play = null;
  };

  const player: Player = new Player({
    host, canvas, studio, looks: LOOKS, start: START, springs: [line, apart, turn, tip, ...values], passes: show.passes,
    busy: () => show.moving || play !== null,
    step(now) {
      if (play) {
        play.t += now.dt;
        const v = values[play.i];
        v.target = play.t > 0.5 && play.t < 1.35 ? SHOW[POSTERS[play.i].id] : play.home;
        tell.moved(POSTERS[play.i].id, v.value);
        if (play.t > 1.4 && !v.moving) play = null;
        if (now.quiet) stop();
      }
      apart.target = open ? 1 : 0;
      state.at = line.value;
      state.apart = apart.value;
      values.forEach((v, i) => (state.values[i] = v.value));
      show.step(state, now.dt, now.time, now.quiet);
      // Print again what has changed: the one in front, large; and one of the others at most.
      const was = main;
      main = show.current(line.value);
      const s = show.sheets[main], due = now.time - drawn > 0.03 || now.time < drawn;
      if (fresh.has(main) || (s.ready && (s.size !== LARGE || values[main].moving || (s.poster.alive && due && !now.quiet)))) print(main, now.time, LARGE);
      if (was !== main) arrive(main);
      else if (!line.moving && !held) {
        const old = show.sheets.find((o) => o.i !== main && (o.size === LARGE || fresh.has(o.i)));
        if (old) print(old.i, now.time, SMALL);
      }
    },
    shot(now) {
      const k = smooth(0, 1, apart.value), { look } = now;
      const view: View = {
        target: [0.45 * k, 0, 1.7 * k], dist: look.dist, near: look.near, far: look.far,
        yaw: player.lean[0].value * 0.05 + k * (-0.5 + turn.value), pitch: clamp(look.pitch - player.lean[1].value * 0.02 + k * (0.07 + tip.value), 0.01, 0.6),
        span: now.span * mix(1, now.tall ? 1.16 : 1.07, k), cx: mix(now.cx, now.tall ? 0.5 : now.cx + 0.035, k), cy: now.cy,
      };
      return show.frame(state, now.time, now.night, view, { x: [-2, -1, 2, 3], y: [-2, -1, 2, 3] }, now.shadow || line.moving || apart.moving || show.moving);
    },
    after() {
      const poster = POSTERS[main], ready = apart.value > 0.75;
      player.label(marks.map(({ el, name }) => {
        const n = name === 'Paper' ? -1 : poster.inks.findIndex((k) => k.name === name), here = ready && (n >= 0 || name === 'Paper');
        return { el, at: here ? apply(n < 0 ? show.home() : show.film(n), [0, 0.3, 0]) : ([0, 0, 0] as Vec3), hidden: !here };
      }));
    },
  });
  arrive(first);
  // What was late is printed when it comes.
  post.forEach((late, i) => void (!printed.has(i) && late.then(() => {
    if (!here.has(i)) return;
    fresh.add(i);
    player.next();
  })));

  /** Corners of a sheet on the stage, in pixels: upper left, upper right, lower right, lower left. */
  const corners = (i: number) => {
    const e = show.where(i);
    if (!e || !player.camera) return null;
    const { vp } = player.camera;
    return ([[-1, 0], [1, 0], [1, -1], [-1, -1]] as const).map(([x, y]) => { const [u, v] = locate(vp, apply(e.at, [(x * SHEET.w) / 2, y * SHEET.h, 0])); return [u * player.width, v * player.height]; });
  };
  const point = (e: { clientX: number; clientY: number }) => {
    const r = host.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  /** Where a point lies on a sheet, 0–1 each way. The sheet is close enough to a plane for that. */
  const on = (i: number, [x, y]: number[]) => {
    const c = corners(i);
    if (!c) return null;
    const [a, b, d, e] = c, t = clamp((x - a[0]) / (b[0] - a[0] || 1)), top = mix(a[1], b[1], t), foot = mix(e[1], d[1], t), v = (y - top) / (foot - top || 1), l = mix(a[0], e[0], clamp(v)), r = mix(b[0], d[0], clamp(v)), u = (x - l) / (r - l || 1);
    return u < 0 || u > 1 || v < 0 || v > 1 ? null : [u, v];
  };

  const go = (i: number, by = true) => {
    line.target = nearest(line.target, i, N);
    if (player.quiet) line.snap();
    player.forgive();
    if (by) tell.chosen(POSTERS[i].id);
  };
  let grab = 0, sway = 0, nod = 0;
  gesture(host, {
    start() {
      grab = line.value;
      sway = turn.value;
      nod = tip.value;
    },
    move(dx, dy) {
      stop();
      if (open) {
        turn.target = clamp(sway - dx * 0.0045, -0.75, 1.3);
        tip.target = clamp(nod + dy * 0.003, -0.12, 0.45);
        turn.value = player.quiet ? turn.target : mix(turn.value, turn.target, 0.5);
      } else {
        held = true;
        line.target = grab - dx / Math.max(220, player.width * 0.22);
        line.velocity *= 0.5;
        line.value = player.quiet ? line.target : mix(line.value, line.target, 0.3);
      }
      player.next();
    },
    end(vx) {
      held = false;
      if (open) return;
      // A short flick is enough to bring the next one.
      const way = Math.round(clamp(line.target - vx * 0.0011, Math.round(grab) - 2, Math.round(grab) + 2));
      line.target = Math.abs(vx) > 260 && way === Math.round(grab) ? way - Math.sign(vx) : way;
      go(((line.target % N) + N) % N);
    },
    tap(e) {
      if (open) return;
      const p = point(e), hit = show.order().find((i) => on(i, p));
      if (hit !== undefined && hit !== main) go(hit);
    },
  });
  // The pointer brushes the sheet in front.
  let last: { x: number; y: number; t: number } | null = null;
  host.addEventListener('pointermove', (e) => {
    const was = last;
    last = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    if (!was || e.pointerType !== 'mouse' || e.buttons || player.quiet || open || line.moving) return;
    const dt = (e.timeStamp - was.t) / 1000;
    if (dt <= 0 || dt > 0.2) return;
    const q = on(main, point(e));
    if (!q) return;
    const speed = Math.hypot(e.clientX - was.x, e.clientY - was.y) / dt;
    show.sheets[main].paper.blow(q[0] * 2 - 1, q[1], clamp(speed / 2600, 0, 1.2) * dt * 22, ((e.clientX - was.x) / dt / 2600) * dt * 5);
    player.next();
  }, { passive: true });

  return {
    choose(id) {
      stop();
      open = false;
      go(index(id), false);
    },
    value(id, v) {
      const i = index(id);
      seen.add(i);
      if (play?.i === i) play = null;
      values[i].target = v;
      if (player.quiet) {
        values[i].snap();
        fresh.add(i);
      }
      player.next();
    },
    apart(on) {
      stop();
      open = on;
      turn.target = tip.target = 0;
      if (on) line.target = Math.round(line.target);
      if (player.quiet) [apart.value, apart.target] = [on ? 1 : 0, on ? 1 : 0];
      player.forgive();
    },
  };
}
/** The second the still was drawn at. */
const START = 8;
