// The earth while it is live: turn it, pick a route and it turns into view.
import { Spring, TAU, clamp } from '../../scene/math';
import { Player, gesture } from '../kit/player';
import type { Now } from '../kit/player';
import { createStudio } from '../kit/studio';
import type { View } from '../kit/studio';
import { HOME, PLACES, R, WAYS } from './globe';
import { LOOKS } from './looks';
import { build } from './model';
import { CHUNK, START, Show, eye, shore } from './scene';

export interface Earth {
  /** Light up one route and turn the earth to it, or none with -1. */
  choose(route: number): void;
  /** Back to where every place is in sight. */
  home(): void;
}

/** How far the camera may go north and south, in radians of latitude. */
const LOW = -0.75, HIGH = 1.4;
/** `to`, or the same angle a turn away, whichever is nearer to `from`. */
const short = (from: number, to: number) => from + ((((to - from) % TAU) + TAU * 1.5) % TAU) - Math.PI;

export async function mount(host: HTMLElement, canvas: HTMLCanvasElement): Promise<Earth> {
  const studio = createStudio(canvas, CHUNK), show = new Show(studio, build(), await shore());
  const marks = PLACES.map((p, i) => ({ el: host.querySelector<HTMLElement>(`[data-place="${p.city}"]`), i })).filter((m): m is { el: HTMLElement; i: number } => Boolean(m.el));
  const yaw = new Spring(HOME.yaw, 0.7, 1), pitch = new Spring(HOME.pitch, 0.7, 1), focus = new Spring(0, 1.6, 1);
  let chosen = -1, shown = -1, since = 0, unit = 50, rest = { ...HOME };

  const view = (now: Now): View => {
    const l = now.look, calm = now.quiet ? 0 : 1;
    return {
      target: l.target, dist: l.dist, near: l.near, far: l.far, span: now.span, cx: now.cx, cy: now.cy,
      yaw: yaw.value - player.lean[0].value * 0.05 * calm,
      pitch: clamp(pitch.value + player.lean[1].value * 0.03 * calm, LOW, HIGH),
    };
  };
  const turn = (to: { yaw: number; pitch: number }) => {
    yaw.target = short(yaw.value, to.yaw);
    pitch.target = clamp(to.pitch, LOW, HIGH);
  };
  const player: Player = new Player({
    host, canvas, studio, looks: LOOKS, start: 8, springs: [yaw, pitch, focus],
    resized(now) {
      unit = now.height / now.span;
    },
    step(now) {
      since += now.dt;
    },
    shot(now) {
      // A route that was picked keeps its light while it fades back into the others.
      if (chosen >= 0) shown = chosen;
      // The light turns with the camera, so the shadows are drawn again every time.
      return show.frame({ ...START, chosen: shown, focus: focus.value, since }, now.time, now.night, view(now), { x: [-2, -1, 2, 3], y: [-2, -1, 2, 3] }, true);
    },
    after(_camera, now) {
      const v = view(now), e = eye(v.yaw, v.pitch), hot = shown >= 0 && focus.value > 0.5 ? [WAYS[shown].from, WAYS[shown].to] : [];
      player.label(marks.map(({ el, i }) => {
        const on = hot.includes(PLACES[i].city), up = PLACES[i].up;
        el.classList.toggle('is-hot', on);
        // Round the back of the earth nobody is named; on a phone only the two ends of a picked route.
        return { el, at: Show.top(i), hidden: up[0] * e[0] + up[1] * e[1] + up[2] * e[2] < 0.2 || (now.tall && !on) };
      }));
    },
  });

  let from = [0, 0];
  gesture(host, {
    start: () => (from = [yaw.value, pitch.value]),
    move(dx, dy) {
      // The ground stays under the finger.
      yaw.snap(from[0] - dx / (unit * R));
      pitch.snap(clamp(from[1] + dy / (unit * R), LOW, HIGH));
      player.next();
    },
    end(vx, vy) {
      yaw.target = yaw.value - (vx / (unit * R)) * 0.5;
      yaw.velocity = -vx / (unit * R);
      pitch.target = clamp(pitch.value + (vy / (unit * R)) * 0.25, LOW, HIGH);
      rest = { yaw: yaw.target, pitch: pitch.target };
      player.next();
    },
  });

  return {
    choose(route) {
      if (route === chosen) return;
      // The light of a route that is picked sets off from its first place at once.
      if (route >= 0) since = 0;
      chosen = route;
      focus.target = route >= 0 ? 1 : 0;
      turn(route >= 0 ? WAYS[route].view : rest);
      player.next();
    },
    home() {
      rest = { ...HOME };
      chosen = -1;
      focus.target = 0;
      turn(rest);
      player.next();
    },
  };
}
