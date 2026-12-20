// The line while it is live: boards, the changeover and its clock, and a closer look at one machine.
import { Spring, clamp, lerp3, mix, smooth } from '../../scene/math';
import type { Vec3 } from '../../scene/math';
import { inWorker } from '../kit/inworker';
import { Player, gesture } from '../kit/player';
import type { Now } from '../kit/player';
import { OPEN, createStudio } from '../kit/studio';
import type { View } from '../kit/studio';
import { LOOKS } from './looks';
import { build } from './model';
import type { Model } from './model';
import { AT, JOBS, Line, WARM, plan } from './plan';
import type { Phase } from './plan';
import { CHUNK, Show } from './scene';

/** The machines that have a label: where it stands, and how close to go. */
const SPOTS: Record<string, { mark: Vec3; x: number; near: number }> = {
  printer: { mark: [AT.printer, 2.36, 0], x: AT.printer, near: 0.42 },
  placers: { mark: [(AT.placerA + AT.placerB) / 2, 2.4, 0], x: (AT.placerA + AT.placerB) / 2, near: 0.46 },
  oven: { mark: [AT.oven, 3.14, -0.36], x: AT.oven, near: 0.54 },
  camera: { mark: [AT.camera, 2.46, 0], x: AT.camera, near: 0.42 },
};
export interface Told {
  /** What goes on, which product is on the line, and the minutes the last change took. */
  phase(p: Phase | 'done', kind: 0 | 1, took: number): void;
  /** The clock of the changeover, or null while there is none, and how far each job is. */
  clock(minute: number | null, done: number[]): void;
  runs(minutes: number[]): void;
}
export interface Floor {
  change(early: string[]): void;
  look(id: string | null): void;
}

export async function mount(host: HTMLElement, canvas: HTMLCanvasElement, tell: Told): Promise<Floor> {
  const model = await inWorker<Model>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), build);
  const studio = createStudio(canvas, CHUNK), show = new Show(studio, model), line = new Line(plan(() => false));
  line.run(WARM);
  const near = new Spring(0, 0.62, 1), x = new Spring(0, 0.62, 1), depth = new Spring(0.4, 0.62, 1), yaw = new Spring(0, 1, 1), tip = new Spring(0, 1, 1);
  const marks = Object.entries(SPOTS).map(([id, s]) => ({ el: host.querySelector<HTMLElement>(`[data-look="${id}"]`)!, at: s.mark }));
  let skip = 0, said = '', ran = 0;

  const view = (now: Now): View => {
    const l = now.look, n = smooth(0, 1, near.value), free = now.quiet ? 0 : 1;
    return {
      target: lerp3(l.target, [x.value, 1.35, 0.3], n), dist: l.dist, near: mix(l.near!, 8, n), far: l.far, span: now.span * depth.value ** n,
      cx: mix(now.cx, now.tall ? 0.5 : 0.6, n), cy: mix(now.cy, now.tall ? 0.52 : 0.36, n),
      yaw: mix(l.yaw, now.tall ? -0.7 : -0.5, n) + yaw.value + player.lean[0].value * 0.04 * free, pitch: clamp(mix(l.pitch, 0.4, n) + tip.value - player.lean[1].value * 0.025 * free, 0.12, 1.3),
    };
  };
  function report() {
    const phase = line.phase === 'run' && line.runs.length ? 'done' : line.phase, key = `${phase}${line.kind}${line.runs.length}`;
    if (key !== said) {
      said = key;
      tell.phase(phase, line.kind, line.runs[line.runs.length - 1] ?? 0);
    }
    if (line.runs.length !== ran) tell.runs(line.runs.slice(-(ran = line.runs.length, 8)));
    tell.clock(line.busy ? line.minute : null, JOBS.map((j) => line.job(j.id)));
  }
  const player: Player = new Player({
    host, canvas, studio, looks: LOOKS, start: WARM, springs: [near, x, depth, yaw, tip], pixels: 3.2e6,
    step(now) {
      line.run(now.time + skip);
      report();
    },
    shot: (now) => show.frame(line, now.time + skip, now.night, view(now), OPEN, now.shadow || !now.tall, near.value),
    after: () => player.label(marks),
  });

  let side = 0, lift = 0;
  gesture(host, {
    start() {
      side = yaw.target;
      lift = tip.target;
    },
    move(dx, dy) {
      yaw.target = clamp(side + dx * 0.0042, -0.75, 0.95);
      tip.target = clamp(lift + dy * 0.003, -0.3, 0.65);
      player.next();
    },
  });

  return {
    change(early) {
      line.change(plan((id) => early.includes(id)));
      // Where nothing moves on its own, show the line as it is when the change is over.
      if (player.quiet) {
        const from = line.now;
        while (line.busy && line.now < from + 120) line.run(line.now + 0.5);
        line.run(line.now + 14);
        skip += line.now - from;
      }
      player.forgive();
    },
    look(id) {
      near.target = id ? 1 : 0;
      if (id) {
        const s = SPOTS[id];
        // From the whole line, go straight to the machine instead of past the others.
        if (near.value < 0.05) {
          x.snap(s.x);
          depth.snap(s.near);
        }
        x.target = s.x;
        depth.target = s.near;
      }
      yaw.target = tip.target = 0;
      player.forgive();
    },
  };
}
