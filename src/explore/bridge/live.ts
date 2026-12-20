// The crossing while it is live: drag to ride along, or let the coach drive.
import { Spring, clamp, mix, smooth } from '../../scene/math';
import { inWorker } from '../kit/inworker';
import { Player, gesture } from '../kit/player';
import type { Now } from '../kit/player';
import { OPEN, createStudio } from '../kit/studio';
import type { Fade } from '../kit/studio';
import { LOOKS } from './looks';
import { build } from './model';
import type { Model } from './model';
import { STOPS, TUBE, clampX, kilometre, place } from './plan';
import { CHUNK, START, Show, along, sun as sunAt } from './scene';

export interface Crossing {
  go(km: number): void;
  ride(on: boolean): void;
}
export interface Told {
  at(km: number, byItself: boolean): void;
  ended(): void;
}

export async function mount(host: HTMLElement, canvas: HTMLCanvasElement, tell: Told): Promise<Crossing> {
  const model = await inWorker<Model>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), build);
  const studio = createStudio(canvas, CHUNK), show = new Show(studio, model);
  const sun = host.querySelector<HTMLElement>('[data-sun]');
  // The camera eases to far places, the hand moves it at once.
  const x = new Spring(START.x, 0.42, 1), turn = new Spring(0, 1.1, 1), tip = new Spring(0, 1.1, 1);
  let riding = false, held = false, told = -1, pace = 0;

  const state = () => ({ x: x.value, turn: turn.value + player.lean[0].value * 0.05, tip: tip.value - player.lean[1].value * 0.025 });
  const fade = (now: Now): Fade => {
    if (now.tall) return OPEN;
    const { clear } = along(x.value);
    return { x: [clear * 1.5 - 0.43, clear, 2, 3], y: [0.1, 0.26, 0.88, 0.95] };
  };
  const player: Player = new Player({
    host, canvas, studio, looks: LOOKS, start: 8, springs: [x, turn, tip], passes: { over: show.sea.pass },
    busy: () => riding,
    step(now) {
      if (riding) {
        // Slower past the landmarks, faster on the long viaducts between them
        const calm = Math.max(...STOPS.map((s) => 1 - smooth(5, 15, Math.abs(s.x - x.value))));
        pace += (mix(13, 5.4, calm) - pace) * Math.min(1, now.dt * 1.6);
        x.target = clampX(x.target + now.dt * pace);
        x.value = x.target;
        if (x.value >= clampX(1e9) - 0.01) {
          riding = false;
          tell.ended();
        }
      }
      const km = Math.round(kilometre(x.value) * 10) / 10;
      if (km !== told) {
        told = km;
        tell.at(km, riding || held || x.moving);
      }
    },
    shot(now) {
      const s = state();
      const view = Show.view(s.x, { span: now.span, cx: now.cx, cy: now.cy, dist: now.look.dist, near: now.look.near, far: now.look.far, tall: now.tall }, s);
      return show.frame(s, now.time, now.night, view, fade(now), now.shadow || Math.abs(x.velocity) > 0.4 || riding, 0.5 + Math.min(2.4, (Math.abs(x.velocity) + pace * Number(riding)) * 0.045));
    },
    after(_camera, now) {
      if (!sun) return;
      const unit = now.height / now.span, [u, v] = sunAt(state()), under = smooth(TUBE.from - 6, TUBE.from + 5, x.value) * (1 - smooth(TUBE.to - 5, TUBE.to + 6, x.value));
      sun.style.transform = `translate(${(now.cx * now.width + u * unit).toFixed(1)}px, ${(now.cy * now.height - v * unit).toFixed(1)}px) translate(-50%, -50%)`;
      sun.style.opacity = (1 - under).toFixed(2);
    },
  });

  const perPixel = () => (player.camera ? (studioSpan() / player.height) * 1.15 : 0.02);
  const studioSpan = () => Show.view(x.value, { span: 14.4, cx: 0.5, cy: 0.5, dist: 30, tall: false }, { x: x.value, turn: 0, tip: 0 }).span * 1.5;
  let from = 0, lift = 0;
  gesture(host, {
    start() {
      from = x.value;
      lift = tip.target;
      if (riding) tell.ended();
      riding = false;
      x.snap(x.value);
    },
    move(dx, dy) {
      held = true;
      x.target = clampX(from - dx * perPixel());
      x.value = player.quiet ? x.target : mix(x.value, x.target, 0.5);
      tip.target = clamp(lift + dy * 0.0014, -0.12, 0.5);
      player.next();
    },
    end(vx) {
      held = false;
      x.target = clampX(x.target - vx * perPixel() * 0.35);
      player.next();
    },
  });
  host.addEventListener('dblclick', (e) => {
    if ((e.target as Element).closest('a, button, input')) return;
    tip.target = 0;
    player.next();
  });

  return {
    go(km) {
      riding = false;
      x.target = clampX(place(km));
      tip.target = 0;
      player.forgive();
    },
    ride(on) {
      riding = on;
      pace = 0;
      if (on && x.value > STOPS[STOPS.length - 1].x - 1) x.snap(STOPS[0].x);
      x.target = x.value;
      tip.target = 0;
      player.wake();
    },
  };
}
