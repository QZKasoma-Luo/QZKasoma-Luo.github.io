// The network while it is live: one clock for the sea floor, the strip and the figures.
import { Spring, clamp, mix } from '../../scene/math';
import { inWorker } from '../kit/inworker';
import { Player, gesture } from '../kit/player';
import type { Now } from '../kit/player';
import { OPEN, createStudio, locate } from '../kit/studio';
import type { View } from '../kit/studio';
import { LOOKS } from './looks';
import { HEADS, SEATS, TOP, build } from './model';
import type { Model } from './model';
import { CHUNK, Show } from './scene';
import { BAD, BUOY, BURST, PLACES, Sim, WARM, WATCH } from './sim';
import type { Strip } from './strip';

/** A limit above this is more than a flooding sensor sends, so it never catches one. */
export const BLIND = WATCH / BURST;

export type Word = 'quiet' | 'guard' | 'ship' | 'flood' | 'counting' | 'caught' | 'blind' | 'mistake';
export interface Told {
  figures(share: number, took: number, mistakes: number): void;
  /** Which sentence fits, and the number in it. */
  word(w: Word, n: number): void;
  /** Which sensors flood, and which are shut out. */
  nodes(flood: boolean[], shut: boolean[]): void;
  /** The ship is on its way. */
  ship(on: boolean): void;
}
export interface Net {
  flood(on: boolean): void;
  toggle(i: number): void;
  guard(on: boolean): void;
  limit(n: number): void;
  sail(): void;
  point(i: number): void;
}

export async function mount(host: HTMLElement, canvas: HTMLCanvasElement, strip: Strip, keys: HTMLElement[], tell: Told): Promise<Net> {
  const model = await inWorker<Model>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), build);
  const studio = createStudio(canvas, CHUNK), phone = getComputedStyle(host).getPropertyValue('--look').trim() === 'tall', show = new Show(studio, model, !phone);
  const yaw = new Spring(0, 0.9, 1), tip = new Spring(0, 0.9, 1), near = new Spring(0, 1.2, 1);
  const one = (q: string) => host.querySelector<HTMLElement>(q)!, tags = { buoy: one('[data-tag=buoy]'), ship: one('[data-tag=ship]') };
  let caught = 0, skip = 0, hot = -1, said = 0, sailing = false;
  const sim = new Sim(undefined, (n) => {
    if (n.kind === 'caught') caught = Math.max(1, n.after);
  });
  sim.run(WARM);
  const state = { sim, fence: sim.nodes.map(() => 0), anger: sim.nodes.map(() => 0), hot: -1 };

  function word(): [Word, number] {
    const flood = sim.nodes.filter((n) => n.flood).length, held = sim.nodes.filter((n, i) => n.flood && sim.shut(i)).length, wrong = sim.nodes.filter((n, i) => !n.flood && sim.shut(i)).length;
    if (wrong) return ['mistake', wrong];
    if (flood && !sim.guard) return ['flood', flood];
    if (flood && held === flood) return ['caught', Math.round(caught)];
    if (flood) return sim.limit >= BLIND ? ['blind', sim.limit] : ['counting', flood];
    if (sim.ship !== null) return ['ship', 0];
    return [sim.guard ? 'guard' : 'quiet', 0];
  }
  function report(now: number) {
    if (Math.abs(now - said) < 0.2) return;
    said = now;
    const { share, took } = sim.figures;
    tell.figures(share, took, sim.mistakes);
    tell.word(...word());
    tell.nodes(sim.nodes.map((n) => n.flood), sim.nodes.map((_, i) => sim.shut(i)));
    if (sailing !== (sim.ship !== null)) tell.ship((sailing = sim.ship !== null));
  }
  /** Where nothing moves on its own, a change shows what it led to half a minute later. */
  const changed = () => {
    said = -9;
    if (player.quiet) skip += 30;
    player.forgive();
  };

  const view = (now: Now): View => {
    const l = now.look, k = now.quiet ? 0 : 1;
    return {
      target: l.target, dist: l.dist, near: l.near, far: l.far, span: now.span, cx: now.cx, cy: now.cy,
      yaw: l.yaw + yaw.value + (0.035 * Math.sin(now.time * 0.11) + player.lean[0].value * 0.05) * k,
      pitch: clamp(l.pitch + tip.value - player.lean[1].value * 0.025 * k, 0.3, 1.35),
    };
  };
  const player: Player = new Player({
    host, canvas, studio, looks: LOOKS, start: 8, springs: [yaw, tip, near], passes: show.passes,
    step(now) {
      sim.run(now.time - 8 + WARM + skip);
      const ease = now.quiet ? 1 : 1 - Math.exp(-now.dt * 5);
      sim.nodes.forEach((n, i) => {
        state.fence[i] = mix(state.fence[i], sim.shut(i) ? 1 : 0, ease);
        state.anger[i] = mix(state.anger[i], n.flood ? 1 : 0, ease);
      });
      state.hot = hot;
      report(sim.now);
    },
    shot: (now) => show.frame(state, now.time, view(now), OPEN, now.shadow),
    after(camera, now) {
      strip.draw(sim, hot);
      keys.forEach((el, i) => {
        const a = locate(camera.vp, SEATS[i]), b = locate(camera.vp, HEADS[i]);
        el.style.transform = `translate(${(((a[0] + b[0]) / 2) * now.width).toFixed(1)}px, ${(((a[1] + b[1]) / 2) * now.height).toFixed(1)}px)`;
      });
      const sail = show.sailing(sim), over: [number, number, number] = [show.ship(sim)[0], TOP + 1.5, show.ship(sim)[2]];
      player.label([
        { el: tags.buoy, at: [PLACES[BUOY][0], TOP + 2.1, PLACES[BUOY][1]] },
        // Its label stays out of the menu bar.
        { el: tags.ship, at: over, hidden: sail < 0.6 || locate(camera.vp, over)[1] * now.height < (now.tall ? 40 : 122) },
      ]);
    },
  });

  let side = 0, lift = 0;
  gesture(host, {
    start() {
      side = yaw.target;
      lift = tip.target;
    },
    move(dx, dy) {
      yaw.target = clamp(side + dx * 0.004, -0.75, 0.75);
      tip.target = clamp(lift + dy * 0.003, -0.2, 0.6);
      player.next();
    },
  });

  return {
    flood(on) {
      caught = 0;
      if (on) BAD.forEach((i) => sim.flood(i, true));
      else sim.nodes.forEach((_, i) => sim.flood(i, false));
      changed();
    },
    toggle(i) {
      sim.flood(i, !sim.nodes[i].flood);
      changed();
    },
    guard(on) {
      caught = 0;
      sim.watch(on);
      changed();
    },
    limit(n) {
      sim.limit = n;
      changed();
    },
    sail() {
      if (sim.ship !== null) return;
      sim.sail();
      changed();
    },
    point(i) {
      hot = i;
      player.next();
    },
  };
}
