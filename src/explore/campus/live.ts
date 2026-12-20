// The campus page while it is live: a lap you can drag, step through or play.
import { Spring, TAU, clamp, mix } from '../../scene/math';
import type { Vec3 } from '../../scene/math';
import { inWorker } from '../kit/inworker';
import { Player, gesture } from '../kit/player';
import type { Now } from '../kit/player';
import { createStudio } from '../kit/studio';
import type { Fade, View } from '../kit/studio';
import { LOOKS } from './looks';
import { build } from './model';
import type { Model } from './model';
import { CHUNK, START, Show, years } from './scene';
import { LAP, STOPS, spell } from './years';

export interface Campus {
  /** Turn to a month. With `stop` the camera may move in on its place. */
  turn(month: number, stop?: string): void;
  hour(h: number): void;
  play(on: boolean): void;
  home(): void;
}
export interface Told {
  month(m: number, held: boolean): void;
  landed(m: number): void;
  ended(): void;
}

export async function mount(host: HTMLElement, canvas: HTMLCanvasElement, from: { month: number; hour: number }, tell: Told): Promise<Campus> {
  const [model, scale] = await Promise.all([inWorker<Model>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), build), years()]);
  const studio = createStudio(canvas, CHUNK), show = new Show(studio, model, scale);
  const marks = [...host.querySelectorAll<HTMLElement>('[data-mark]')], lines = [...host.querySelectorAll<HTMLElement>('[data-away]')];

  const bare = () => host.classList.contains('is-bare');
  const month = new Spring(START.month, 0.85, 1), hour = new Spring(START.hour, 1.1, 1), away = new Spring(0, 0.9, 0.9), near = new Spring(0, 0.62, 1), tip = new Spring(0, 1.2, 1);
  const spot = [0, 1, 2].map((i) => new Spring(i === 1 ? -0.3 : 0, 0.62, 1));
  let stop = STOPS.find((s) => s.at === START.month), bearing = 0, running = false, told = -1, held = false;

  const aim = (id?: string) => {
    stop = STOPS.find((s) => s.id === id);
    away.target = stop?.away ? 1 : 0;
    if (stop?.away) bearing = stop.away.bearing;
    near.target = stop?.place ? 1 : stop?.away ? -0.16 : 0;
  };

  const view = (now: Now): View => {
    const { look } = now, k = near.value, at = stop?.place ? Show.place(stop.place, month.value) : ([0, -0.3, 0] as Vec3);
    spot.forEach((s, i) => { s.target = near.target > 0 ? mix(look.target[i], at[i], 0.82) : look.target[i]; });
    return {
      target: spot.map((s) => s.value) as Vec3,
      yaw: look.yaw + player.lean[0].value * 0.045,
      pitch: clamp(look.pitch - player.lean[1].value * 0.03 + tip.value - 0.1 * Math.max(k, 0), 0.16, 1.45),
      span: now.span * (1 - 0.44 * k), cx: now.cx, cy: now.cy, dist: look.dist, near: look.near, far: look.far,
    };
  };

  /** Close up, the model runs past the stage: it dissolves into dots before it reaches the words. */
  const fade = (now: Now): Fade => {
    const k = clamp(near.value);
    return { x: now.tall ? [-2, -1, 2, 3] : [mix(-0.9, 0.24, k), mix(-0.6, 0.4, k), 2, 3], y: [mix(-0.9, 0.13, k), mix(-0.6, 0.27, k), 2, 3] };
  };
  const player: Player = new Player({
    host, canvas, studio, looks: LOOKS, start: 8, springs: [month, hour, away, near, tip, ...spot],
    busy: () => running,
    step(now) {
      if (running) {
        month.target = Math.min(LAP, month.target + now.dt * 2.6);
        month.value = month.target;
        const passing = spell(month.target);
        if (passing.id !== stop?.id) {
          aim(passing.id);
          near.target = passing.away ? -0.16 : 0;
        }
        if (month.target >= LAP) {
          running = false;
          tell.ended();
        }
      }
      const m = Math.round(month.value);
      if (m !== told) {
        told = m;
        tell.month(m, held || running);
      }
    },
    shot: (now) => show.frame({ month: month.value, hour: hour.value, own: 1, away: clamp(away.value), bearing }, now.time, now.night, view(now), fade(now), now.shadow || month.moving, 0.5 + Math.min(2.2, Math.abs(month.velocity) * 0.05)),
    after() {
      player.label([
        ...lines.map((el) => ({ el, at: Show.far(month.value, bearing, away.value), hidden: away.value < 0.6 || el.dataset.away !== stop?.id })),
        ...marks.map((el) => ({ el, at: Show.place(el.dataset.mark!, month.value), hidden: bare() || (near.value > 0.6 && el.dataset.mark !== stop?.place) })),
      ]);
    },
  });

  // Dragging moves the rim with the finger; letting go carries on and settles on a month, or on a stop near it.
  const perPixel = () => (player.camera ? LAP / TAU / ((player.height / 18) * 10.6) : 0.05);
  let grab = 0, tilt = 0;
  gesture(host, {
    start() {
      grab = month.value;
      tilt = tip.value;
      running = false;
      tell.ended();
    },
    move(dx, dy) {
      if (!held) aim();
      held = true;
      month.target = clamp(grab - dx * perPixel(), 0, LAP);
      month.value = player.quiet ? month.target : mix(month.value, month.target, 0.6);
      tip.target = clamp(tilt + dy * 0.0016, -0.34, 0.42);
      player.next();
    },
    end(vx) {
      held = false;
      const to = clamp(month.target - vx * perPixel() * 0.22, 0, LAP), close = STOPS.find((s) => Math.abs(s.at - to) < 2.2);
      month.target = close ? close.at : Math.round(to);
      tell.landed(month.target);
      player.next();
    },
  });
  host.addEventListener('dblclick', (e) => {
    if (!(e.target as Element).closest('a, button, input')) tip.target = 0;
    player.next();
  });

  month.snap(from.month);
  hour.snap(from.hour);
  told = from.month;

  return {
    turn(m, id) {
      running = false;
      month.target = clamp(m, 0, LAP);
      aim(id);
      tip.target = 0;
      player.forgive();
    },
    hour(h) {
      hour.target = h;
      player.next();
    },
    play(on) {
      running = on;
      if (on && month.value > LAP - 1) month.snap(0);
      month.target = month.value;
      tip.target = 0;
      player.wake();
    },
    home() {
      aim();
      tip.target = 0;
      player.next();
    },
  };
}
