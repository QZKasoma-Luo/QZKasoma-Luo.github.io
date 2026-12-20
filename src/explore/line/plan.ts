// A production line and its changeover. Which jobs there are, when each one runs, and
// where every board is. All minutes are invented.
import { clamp, mix } from '../../scene/math';

export interface Job {
  id: string;
  mins: number;
  /** It can be done while the old product still runs. */
  ahead?: boolean;
  /** It runs by itself, next to the others. */
  alone?: boolean;
}
export const JOBS: Job[] = [
  { id: 'reels', mins: 10, ahead: true },
  { id: 'list', mins: 5, ahead: true },
  { id: 'mask', mins: 6, ahead: true },
  { id: 'program', mins: 4, ahead: true },
  { id: 'stencil', mins: 3 },
  { id: 'carts', mins: 4 },
  { id: 'rails', mins: 2 },
  { id: 'oven', mins: 8, alone: true },
  { id: 'first', mins: 6 },
];
export interface Bar {
  id: string;
  from: number;
  to: number;
}
export interface Plan {
  bars: Bar[];
  /** Minutes of work before the line stops, and minutes it stands still. */
  lead: number;
  stop: number;
}
/** Minute 0 is when the last board of the old product is through. */
export function plan(early: (id: string) => boolean): Plan {
  const before = JOBS.filter((j) => j.ahead && early(j.id)), lead = before.reduce((s, j) => s + j.mins, 0), bars: Bar[] = [];
  let at = -lead;
  for (const j of before) bars.push({ id: j.id, from: at, to: (at += j.mins) });
  at = 0;
  let free = 0;
  for (const j of JOBS) {
    if (before.includes(j)) continue;
    if (j.alone) {
      bars.push({ id: j.id, from: 0, to: j.mins });
      free = j.mins;
    } else {
      if (j.id === 'first') at = Math.max(at, free);
      bars.push({ id: j.id, from: at, to: (at += j.mins) });
    }
  }
  return { bars: JOBS.map((j) => bars.find((b) => b.id === j.id)!), lead, stop: at };
}

// ---- where things stand ----------------------------------------------------
/** Middle of each station along the belt. */
export const AT = { loader: -10.75, printer: -8.35, placerA: -5.3, placerB: -2.35, oven: 3.1, camera: 8.05, unloader: 10.6 };
export const OVEN = [-0.3, 6.5];
export type Station = keyof typeof AT;
const GO = 1.55, GAP = 1.12;
const HOLD: [Station, number][] = [['printer', 1], ['placerA', 1.25], ['placerB', 1.25], ['camera', 0.8]];
const START = AT.loader + 0.35, END = AT.unloader - 0.25;

export interface Board {
  x: number;
  kind: 0 | 1;
  /** Stations it has been through. */
  done: number;
  /** Seconds it has been held at the one it stands in, or -1. */
  held: number;
  /** The first one of a new product. */
  first?: boolean;
}

/** Seconds the line has been running when the page opens. */
export const WARM = 40;
/** Seconds on the screen for one minute on the clock. */
const PACE = 0.36;
export type Phase = 'run' | 'ahead' | 'out' | 'stop' | 'first';

export class Line {
  now = 0;
  boards: Board[] = [];
  /** 0 or 1: what the line makes, and what it was set up for last. */
  kind: 0 | 1 = 0;
  phase: Phase = 'run';
  /** Minute on the clock of the changeover. */
  minute = 0;
  plan: Plan;
  made = 0;
  /** Minutes the last changeovers took, the newest last. */
  runs: number[] = [];
  private feed = 0;

  constructor(first: Plan) {
    this.plan = first;
  }
  get busy() {
    return this.phase !== 'run';
  }
  /** 0–1: how far a job of the changeover is. */
  job(id: string) {
    if (!this.busy) return 0;
    const b = this.plan.bars.find((k) => k.id === id)!;
    if (this.phase === 'first') return id === 'first' ? clamp((this.minute - b.from) / (b.to - b.from)) : 1;
    return clamp((this.minute - b.from) / (b.to - b.from));
  }
  change(p: Plan) {
    if (this.busy) return;
    this.plan = p;
    this.phase = p.lead ? 'ahead' : 'out';
    this.minute = -p.lead;
  }

  run(to: number) {
    const step = 1 / 60;
    while (this.now + step <= to + 1e-9) this.tick(step);
  }
  private tick(dt: number) {
    this.now += dt;
    const { plan: p } = this, fast = this.phase === 'out' || this.phase === 'first' ? 2.3 : 1, speed = GO * fast;
    // ---- the clock of the changeover
    if (this.phase === 'ahead') {
      this.minute = Math.min(0, this.minute + dt / PACE);
      if (this.minute >= 0) this.phase = 'out';
    } else if (this.phase === 'out' && !this.boards.length) {
      this.minute = 0;
      this.phase = 'stop';
    } else if (this.phase === 'stop') {
      const first = p.bars.find((b) => b.id === 'first')!;
      this.minute = Math.min(first.from, this.minute + dt / PACE);
      if (this.minute >= first.from) {
        this.kind = this.kind ? 0 : 1;
        this.phase = 'first';
        this.boards.push({ x: START, kind: this.kind, done: 0, held: -1, first: true });
      }
    } else if (this.phase === 'first') {
      const b = this.boards[0], from = p.bars.find((k) => k.id === 'first')!.from;
      this.minute = b ? mix(from, p.stop, clamp((b.x - START) / (AT.camera - START))) : p.stop;
      if (b && b.done >= HOLD.length) {
        this.minute = p.stop;
        this.runs.push(p.stop);
        this.phase = 'run';
        this.feed = 0;
      }
    }
    // ---- new boards, while the line runs
    const last = this.boards[this.boards.length - 1];
    this.feed -= dt;
    if ((this.phase === 'run' || this.phase === 'ahead') && this.feed <= 0 && (!last || last.x > START + GAP)) {
      this.boards.push({ x: START, kind: this.kind, done: 0, held: -1 });
      this.feed = 1.72;
    }
    // ---- every board moves on, unless it is held or another one is in the way
    this.boards.forEach((b, i) => {
      const next = HOLD[b.done], front = i ? this.boards[i - 1].x - GAP : 1e3;
      if (b.held >= 0) {
        b.held += dt * fast;
        if (b.held < next[1]) return;
        b.held = -1;
        b.done += 1;
        return;
      }
      const stop = next ? AT[next[0]] : 1e3, x = Math.min(b.x + speed * dt, front, stop);
      b.x = Math.max(b.x, x);
      if (next && b.x >= stop - 1e-6) b.held = 0;
    });
    if (this.boards.length && this.boards[0].x > END) {
      this.boards.shift();
      this.made += 1;
    }
  }
  /** 0–1 while a board is worked on at a station, else -1. */
  work(s: Station) {
    const i = HOLD.findIndex((h) => h[0] === s), b = this.boards.find((k) => k.done === i && k.held >= 0);
    return b ? clamp(b.held / HOLD[i][1]) : -1;
  }
}
