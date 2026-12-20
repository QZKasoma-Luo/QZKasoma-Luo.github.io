// The digits while they are live: the pins follow the pen, then the sort runs, then the
// nearest vote. The reader can stop the sort and pull it back and forth.
import { Spring, clamp, mix, random } from '../../scene/math';
import { inWorker } from '../kit/inworker';
import { Player, gesture } from '../kit/player';
import type { Now } from '../kit/player';
import { OPEN, createStudio } from '../kit/studio';
import type { View } from '../kit/studio';
import { LOOKS } from './looks';
import { build } from './model';
import type { Model } from './model';
import { FIRST, examples, study, vote } from './near';
import type { Examples, Study } from './near';
import { CHUNK, Show } from './scene';
import { PASSES, PLAN } from './sort';
import { picture, write } from './strokes';
import type { Dot } from './strokes';

export type Step = 'empty' | 'draw' | 'sort' | 'done';
export interface Told {
  step(s: Step): void;
  /** Passes that are done, and whether the sort is running. */
  clock(pass: number, playing: boolean): void;
  votes(votes: number[], best: number, k: number): void;
}
export interface Desk {
  /** The drawing has changed. `down`: the pen is still on the paper. */
  draw(strokes: Dot[][], down: boolean): void;
  seek(pass: number): void;
  play(on: boolean): void;
  nearest(k: number): void;
}
/** Seconds from the first pass to the end of pass n. Passes that matter more take longer. */
const TIMES = [0];
for (const { phase } of PLAN) TIMES.push(TIMES[TIMES.length - 1] + 0.032 + 0.115 * ((phase - 1) / 11) ** 3);
function passed(t: number) {
  let n = 0;
  while (n < PASSES && TIMES[n + 1] <= t) n += 1;
  return n >= PASSES ? PASSES : n + (t - TIMES[n]) / (TIMES[n + 1] - TIMES[n]);
}
const seconds = (pass: number) => { const n = Math.min(PASSES - 1, Math.floor(pass)); return TIMES[n] + (pass - n) * (TIMES[n + 1] - TIMES[n]); };
interface Drawing {
  picture: Uint8Array;
  study: Study;
}
/** How long the pen must rest before the sort starts, and how long the pins take back. */
const REST = 0.75, BACK = 0.45;

export async function mount(host: HTMLElement, canvas: HTMLCanvasElement, tell: Told): Promise<Desk> {
  const model = await inWorker<Model>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), build);
  const studio = createStudio(canvas, CHUNK), show = new Show(studio, model), { labels } = model.examples;
  const yaw = new Spring(0, 0.9, 1), tip = new Spring(0, 0.9, 1), close = new Spring(1, 0.55, 1);
  let now: Drawing | null = null, next: Drawing | null | undefined, pass = PASSES, voted = 1, playing = false, rest = 0, down = false, goal: number | null = null, k = FIRST.k, said = '', heard = -1;
  let tally = { votes: new Array<number>(10).fill(0), best: -1 };
  const lit = new Array<number>(10).fill(0);

  const look = (pic: Uint8Array): Drawing => ({ picture: pic, study: study(model.examples, pic) });
  const count = () => { tally = now ? vote(now.study.sorted, labels, k) : { votes: new Array<number>(10).fill(0), best: -1 }; };
  now = look(picture(write(FIRST.digit, random(FIRST.seed))));
  count();

  function report() {
    const step: Step = !now && next === undefined ? 'empty' : pass >= PASSES && voted > 0.5 ? 'done' : pass > 0 && next === undefined ? 'sort' : 'draw', key = `${step}${tally.votes.join()}`;
    if (key !== said) {
      said = key;
      tell.step(step);
      tell.votes(step === 'done' ? tally.votes : new Array<number>(10).fill(0), step === 'done' ? tally.best : -1, k);
    }
    const n = pass + (playing ? 0 : 1000);
    if (n !== heard) tell.clock(pass, playing);
    heard = n;
  }
  function settle(picked: Drawing | null) {
    now = picked;
    next = undefined;
    count();
  }

  const view = (n: Now): View => {
    const l = n.look, far = 1 - close.value, free = n.quiet ? 0 : 1;
    return {
      target: l.target, dist: l.dist, near: l.near, far: l.far, span: n.span * (1 + 0.09 * far), cx: n.cx, cy: n.cy,
      yaw: l.yaw + yaw.value + (0.05 * Math.sin((n.time - 8) * 0.16) + player.lean[0].value * 0.05) * free, pitch: clamp(l.pitch + tip.value - 0.07 * far - player.lean[1].value * 0.025 * free, 0.28, 1.45),
    };
  };
  const player: Player = new Player({
    host, canvas, studio, looks: LOOKS, start: 8, springs: [yaw, tip, close], pixels: 3.2e6, passes: show.passes,
    busy: () => playing || goal !== null || next !== undefined || rest > 0 || (pass >= PASSES && voted < 1),
    step({ dt, quiet }) {
      if (next !== undefined) {
        // First everything goes back to where it stood, then the new drawing is measured.
        pass = quiet ? 0 : pass - (dt / BACK) * PASSES;
        if (pass <= 0) {
          pass = 0;
          settle(next);
        }
      } else if (down) rest = REST;
      else if (rest > 0 && now) {
        rest -= quiet ? REST : dt;
        if (rest <= 0) playing = true;
      } else if (playing) {
        pass = quiet ? PASSES : passed(seconds(pass) + dt);
        if (pass >= PASSES) playing = false;
      } else if (goal !== null) {
        const gap = goal - pass, go = Math.max(Math.abs(gap) * 9, 5) * dt;
        pass = quiet || Math.abs(gap) <= go ? goal : pass + Math.sign(gap) * go;
        if (pass === goal) goal = null;
      }
      voted = pass >= PASSES && now ? (quiet ? 1 : Math.min(1, voted + dt / 1.1)) : 0;
      close.target = pass >= PASSES && now ? 1 : 0;
      const most = Math.max(1, ...tally.votes), ease = quiet ? 1 : 1 - Math.exp(-dt * 8);
      tally.votes.forEach((v, i) => { lit[i] = mix(lit[i], now ? v / most : 0, ease); });
      report();
    },
    shot: (n) => show.frame({ picture: now?.picture ?? null, pass, level: now ? 1 : 0, vote: voted, k, best: tally.best, span: now?.study.span ?? [0, 1], lit, ease: n.quiet || n.dt === 0 ? 1 : 1 - Math.exp(-n.dt * 13) }, n.time, n.night, view(n), OPEN, true),
  });

  let side = 0, lift = 0;
  gesture(host, {
    start() {
      side = yaw.target;
      lift = tip.target;
    },
    move(dx, dy) {
      yaw.target = side + dx * 0.005;
      tip.target = clamp(lift + dy * 0.003, -0.4, 0.75);
      player.next();
    },
    end(vx) {
      yaw.target += clamp(vx * 0.0009, -1.6, 1.6);
      player.next();
    },
  });

  return {
    draw(strokes, pen) {
      down = pen;
      goal = null;
      playing = false;
      rest = REST;
      const fresh = strokes.length ? look(picture(strokes, 0.24)) : null;
      if (pass > 0) next = fresh;
      else settle(fresh);
      player.forgive();
    },
    seek(to) {
      if (!now) return;
      playing = false;
      rest = 0;
      goal = clamp(to, 0, PASSES);
      player.forgive();
    },
    play(on) {
      if (!now) return;
      goal = null;
      rest = 0;
      if (on && pass >= PASSES) pass = 0;
      playing = on;
      player.forgive();
    },
    nearest(n) {
      k = n;
      count();
      player.next();
    },
  };
}

/** The same page without the pins: the arithmetic alone, for browsers that have no WebGL. */
export async function plain(tell: Told): Promise<Desk> {
  const book: Examples = examples();
  let found: Study | null = study(book, picture(write(FIRST.digit, random(FIRST.seed)))), k = FIRST.k;
  const say = () => {
    const { votes, best } = found ? vote(found.sorted, book.labels, k) : { votes: new Array<number>(10).fill(0), best: -1 };
    tell.step(found ? 'done' : 'empty');
    tell.votes(votes, best, k);
  };
  return {
    draw(strokes) {
      found = strokes.length ? study(book, picture(strokes, 0.24)) : null;
      say();
    },
    seek() {},
    play() {},
    nearest(n) {
      k = n;
      say();
    },
  };
}
