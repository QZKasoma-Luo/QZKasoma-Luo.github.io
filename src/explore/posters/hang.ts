// Where the sheets hang, and how paper moves. They form a ring of eight on a line that
// runs away from the reader: the front one leaves upwards, and comes down again at the
// far end.
import { clamp } from '../../scene/math';
import type { Vec3 } from '../../scene/math';

/** Size of a sheet, and the floor below it. */
export const SHEET = { w: 5, h: 7, floor: -4.15 } as const;
/** One place in the line. */
const STEP = { x: 1.72, z: -2.3 }, LIFT = 12.5;

const rise = (t: number) => LIFT * t * t * (1.7 - 0.7 * t);

/** A place for `q`: 0 is in front, below 0 on the way out, above n − 2 on the way in. */
export function place(q: number, n: number): { at: Vec3; turn: number } {
  if (q < 0) return { at: [0.25 * q * q, rise(-q), 0.9 * q * q], turn: 0.26 };
  const late = Math.max(0, q - (n - 2));
  return { at: [STEP.x * q, rise(late) * 1.25, STEP.z * q], turn: 0.26 + 0.016 * q };
}
/** Position of sheet i when the line has moved by `c`. Runs from −1 to n − 1. */
export const turnOf = (i: number, c: number, n: number) => ((((i - c + 1) % n) + n) % n) - 1;
/** The same way round, but the short way. */
export const nearest = (from: number, i: number, n: number) => from + ((((i - from + n / 2) % n) + n) % n) - n / 2;

/** Paper on two clips: it swings, it bends, one side runs ahead of the other. */
export class Paper {
  swing = 0;
  bend = 0;
  twist = 0;
  private ds = 0;
  private db = 0;
  private dt = 0;
  private last: { at: Vec3; turn: number } | null = null;
  private speed = [0, 0, 0];
  private spin = 0;

  /** `air` moves it a little when nothing else does. */
  step(now: { at: Vec3; turn: number }, dt: number, air: number) {
    const { last } = this;
    this.last = { at: [...now.at], turn: now.turn };
    if (dt <= 0 || !last) return;
    const v = now.at.map((p, i) => (p - last.at[i]) / dt), spin = (now.turn - last.turn) / dt;
    // From one end of the line to the other nothing is carried over.
    if (Math.abs(now.at[0] - last.at[0]) > 5) {
      this.rest();
      return;
    }
    const a = v.map((s, i) => clamp((s - this.speed[i]) / dt, -60, 60)), q = clamp((spin - this.spin) / dt, -8, 8);
    this.speed = v;
    this.spin = spin;
    const push = a[0] * Math.sin(now.turn) + a[2] * Math.cos(now.turn), side = a[0] * Math.cos(now.turn) - a[2] * Math.sin(now.turn);
    const steps = Math.max(1, Math.ceil(dt / 0.004)), h = dt / steps;
    for (let i = 0; i < steps; i += 1) {
      this.ds += (-13 * (this.swing - air * 0.016) - 1.7 * this.ds - 0.11 * push) * h;
      this.db += (-58 * (this.bend + air * 0.03) - 3 * this.db - 0.5 * push) * h;
      this.dt += (-40 * (this.twist - air * 0.012) - 2.4 * this.dt + 0.16 * side - 0.9 * q) * h;
      this.swing = clamp(this.swing + this.ds * h, -0.42, 0.42);
      this.bend = clamp(this.bend + this.db * h, -1.1, 1.1);
      this.twist = clamp(this.twist + this.dt * h, -0.3, 0.3);
    }
  }
  /** A breath on the paper at a point: −1…1 across, 0…1 from the top down. */
  blow(x: number, y: number, force: number, side = 0) {
    this.ds -= force * 0.35 * y;
    this.db -= force * (0.5 + 1.2 * y);
    this.dt -= force * 0.75 * x * (0.3 + 0.7 * y) + side;
  }
  rest() {
    this.swing = this.bend = this.twist = this.ds = this.db = this.dt = this.spin = 0;
    this.speed = [0, 0, 0];
  }
  get moving() {
    return Math.abs(this.ds) + Math.abs(this.db) + Math.abs(this.dt) > 0.004;
  }
}
