// The exhibit room while it is live: turn an exhibit, take it apart, move its slider,
// send it down through the plate and bring the next one up.
import type { Sheet } from '../../scene/draft';
import { Spring, TAU, clamp, lerp3, mix } from '../../scene/math';
import type { Vec3 } from '../../scene/math';
import { inWorker } from '../kit/inworker';
import { Player, gesture } from '../kit/player';
import { createStudio } from '../kit/studio';
import type { View } from '../kit/studio';
import { EXHIBITS, ORDER } from './exhibits';
import { LOOKS } from './looks';
import { CHUNK, START, Show, aim } from './scene';

export interface Room {
  choose(id: string): void;
  apart(on: boolean): void;
  /** The exhibit's own slider, 0–1. */
  value(id: string, v: number): void;
  /** Back to the angle the exhibit is shown at. */
  home(): void;
}
export interface Told {
  /** Angle the plate has turned, in radians. */
  turned(angle: number): void;
}

const draft = (id: string) => inWorker<Record<string, Sheet>>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: id }), () => EXHIBITS[id].build());

export async function mount(host: HTMLElement, canvas: HTMLCanvasElement, from: { id: string; values: Record<string, number> }, tell: Told): Promise<Room> {
  const studio = createStudio(canvas, CHUNK), show = new Show(studio);
  const marks = ORDER.flatMap((id) => EXHIBITS[id].marks.map(([label, key, point]) => ({ id, key, point, el: host.querySelector<HTMLElement>(`[data-mark="${id}-${label}"]`)! }))).filter((m) => m.el);
  // Exhibits are drafted in workers. The chosen one first, the others while the reader looks at it.
  const fetching = new Map<string, Promise<void>>();
  const fetch = (id: string) => {
    if (!fetching.has(id)) fetching.set(id, draft(id).then((sheets) => show.load(id, sheets)));
    return fetching.get(id)!;
  };
  await fetch(from.id);
  show.choose(from.id);

  let shown = from.id, wanted = from.id, open = false, angle = 0, told = 99;
  const turn = new Spring(0, 1.1, 1), tip = new Spring(0, 1.1, 1), apart = new Spring(0, 0.8, 1), lift = new Spring(1, 0.85, 1), over = new Spring(1, 0.9, 1);
  const values = Object.fromEntries(ORDER.map((id) => [id, new Spring(from.values[id] ?? EXHIBITS[id].value, 1.5, 1)]));
  // Where the camera and the plate were when the exhibits changed places
  let before = aim(EXHIBITS[shown], 0), height = EXHIBITS[shown].floor;

  const pose = () => {
    const to = aim(EXHIBITS[shown], apart.value), t = over.value;
    return { k: mix(before.k, to.k, t), target: lerp3(before.target, to.target, t), yaw: to.yaw, pitch: mix(before.pitch, to.pitch, t), floor: mix(height, EXHIBITS[shown].floor, t) };
  };
  const swap = () => {
    const was = pose();
    before = was;
    height = was.floor;
    shown = wanted;
    show.choose(shown);
    angle = 0;
    turn.snap(0);
    tip.snap(0);
    over.snap(0);
    over.target = lift.target = 1;
    player.forgive();
  };

  const player: Player = new Player({
    host, canvas, studio, looks: LOOKS, start: 2, springs: [turn, tip, apart, lift, over, ...Object.values(values)], passes: show.passes,
    step(now) {
      const rig = EXHIBITS[shown];
      angle += rig.pace(values[shown].value) * (now.quiet ? 0 : now.dt);
      if (wanted === shown) {
        lift.target = 1;
        apart.target = open ? 1 : 0;
      } else {
        // First together, then down; the next one comes up as soon as it is drafted.
        apart.target = 0;
        if (apart.value < 0.12) lift.target = 0;
        if (lift.value < 0.015 && show.has(wanted)) swap();
      }
      if (!now.quiet) return;
      for (const s of [apart, lift, over]) s.snap();
      if (wanted !== shown && show.has(wanted)) {
        swap();
        for (const s of [apart, lift, over]) s.snap();
      }
    },
    shot(now) {
      const p = pose(), sway = now.quiet ? 0 : Math.sin((now.time - 2) * 0.42) * 0.085 * (1 - apart.value * 0.6), yaw = p.yaw + turn.value + sway;
      const view: View = {
        target: p.target, yaw: 0, pitch: clamp(p.pitch + tip.value - player.lean[1].value * 0.035, -0.05, 1.3), dist: now.look.dist, near: now.look.near, far: now.look.far,
        span: now.span * p.k, cx: now.cx, cy: now.cy,
      };
      if (Math.abs(yaw - told) > 0.002) tell.turned((told = yaw));
      return show.frame({ ...START, apart: apart.value, value: values[shown].value, time: now.time, turn: angle + START.turn + 10 }, yaw + player.lean[0].value * 0.06, lift.value, p.floor, view, now.shadow || lift.moving || apart.moving || turn.moving);
    },
    after() {
      const ready = apart.value > 0.72 && wanted === shown;
      player.label(marks.map(({ id, key, point, el }) => ({ el, at: id === shown ? show.spot(key, point) : ([0, 0, 0] as Vec3), hidden: !ready || id !== shown })));
    },
  });

  let side = 0, up = 0;
  gesture(host, {
    start() {
      side = turn.value;
      up = tip.value;
    },
    move(dx, dy) {
      turn.target = side + dx * 0.0085;
      turn.value = player.quiet ? turn.target : mix(turn.value, turn.target, 0.5);
      tip.target = clamp(up + dy * 0.0045, -0.34, 0.85);
      player.next();
    },
    end(vx) {
      turn.target += vx * 0.0019;
      player.next();
    },
  });
  host.addEventListener('dblclick', (e) => {
    if (!(e.target as Element).closest('a, button, input, label')) home();
  });
  /** The shortest way back, not all the turns in reverse. */
  const home = () => {
    const full = Math.round(turn.value / TAU) * TAU;
    turn.value -= full;
    turn.target = 0;
    tip.target = 0;
    player.forgive();
  };

  // The rest of the room, one at a time, so no single frame waits for all of it.
  void (async () => {
    for (const id of ORDER) {
      await new Promise((done) => setTimeout(done, 500));
      await fetch(id).catch(() => undefined);
      player.forgive();
    }
  })();

  return {
    choose(id) {
      wanted = id;
      open = false;
      void fetch(id).then(() => player.forgive());
      player.forgive();
    },
    apart(on) {
      open = on;
      home();
    },
    value(id, v) {
      values[id].target = clamp(v);
      player.next();
    },
    home,
  };
}
