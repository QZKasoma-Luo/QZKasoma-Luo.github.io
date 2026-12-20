// One set of dots that can stand in any formation. A change of formation is a matter
// of who goes where. Dots and places are both halved into left and right, the halves
// into above and below, and so on down to single dots: the halves then belong together,
// so neighbours stay neighbours and the crowd moves as one.
// On the way each dot is drawn home by its own spring.
import { random } from '../../scene/math';
import type { Dots } from './pack';

export interface Slots {
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  r: Float32Array;
  hue: Uint8Array;
}
export interface Formation {
  n: number;
  /** Write down where every place is right now, and how large the dot on it. */
  lay(out: Slots): void;
}

/** Half the width of the widest model. The globe is 1. */
const WIDE = 1.24;

/** A model made of dots, turned a little to either side. */
export class Model implements Formation {
  readonly n: number;
  yaw = 0;
  pitch = 0;
  private x: Float32Array;
  private y: Float32Array;
  private z: Float32Array;
  private r: Float32Array;
  constructor(private dots: Dots, eye: number) {
    this.n = dots.n;
    // None is wider than the space beside the list. A few stray dots at the sides do not count.
    const reach = Float32Array.from(dots.x, Math.abs).sort()[Math.floor(dots.n * 0.992)], s = Math.min(1, WIDE / reach);
    // The dots were found on a picture. Put each on its line of sight, so that the front view is that picture.
    this.x = dots.x.map((v, i) => s * v * (1 - dots.z[i] / eye));
    this.y = dots.y.map((v, i) => s * v * (1 - dots.z[i] / eye));
    this.z = dots.z.map((v) => s * v);
    this.r = dots.r.map((v) => s * v);
  }
  lay(out: Slots) {
    const { n, x, y, z, r, dots: { hue } } = this, c = Math.cos(this.yaw), s = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    for (let i = 0; i < n; i += 1) {
      const w = z[i] * c - x[i] * s;
      out.x[i] = x[i] * c + z[i] * s;
      out.y[i] = y[i] * cp - w * sp;
      out.z[i] = w * cp + y[i] * sp;
    }
    out.r.set(r);
    out.hue.set(hue);
  }
}

/** Where the pointer presses into the sheet, and how hard, 0–1. */
export interface Touch {
  x: number;
  y: number;
  k: number;
}

const PACES = 8, SEEN = 0.0011;

/** Left half first, in each half the lower half first, and so on. */
function arrange(ids: Uint32Array, x: Float32Array, y: Float32Array) {
  const halve = (from: number, to: number, by: Float32Array, then: Float32Array) => {
    if (from >= to) return;
    const middle = (from + to) >> 1;
    // Hoare's selection: only as much order as it takes to know the halves
    for (let a = from, b = to; a < b;) {
      const pivot = by[ids[(a + b) >> 1]];
      let i = a, j = b;
      while (i <= j) {
        while (by[ids[i]] < pivot) i += 1;
        while (by[ids[j]] > pivot) j -= 1;
        if (i > j) break;
        const t = ids[i];
        ids[i++] = ids[j];
        ids[j--] = t;
      }
      if (middle <= j) b = j;
      else if (middle >= i) a = i;
      else break;
    }
    halve(from, middle, then, by);
    halve(middle + 1, to, then, by);
  };
  halve(0, ids.length - 1, x, y);
  return ids;
}

export class Swarm {
  /** x y z and radius of every dot, ready for the graphics chip. */
  readonly at: Float32Array;
  /** Colour it comes from, colour it goes to, how far it has changed (0–255). */
  readonly tint: Uint8Array;
  /** Any dot still on its way? */
  moving = false;
  private slots: Slots;
  private role: Uint32Array;
  /** 1: one dot more than the picture needs. It shrinks to nothing next to the one it follows. */
  private spare: Uint8Array;
  private off: Float32Array;
  private speed: Float32Array;
  private size: Float32Array;
  private wait: Float32Array;
  private pace: Uint8Array;
  private chance: Float32Array;
  private formation: Formation;

  constructor(readonly n: number, formation: Formation) {
    const f = (k = 1) => new Float32Array(n * k), next = random(5);
    this.at = f(4);
    this.tint = new Uint8Array(n * 4);
    this.slots = { x: f(), y: f(), z: f(), r: f(), hue: new Uint8Array(n) };
    this.role = new Uint32Array(n).map((_, i) => i);
    this.spare = new Uint8Array(n);
    this.off = f(3);
    this.speed = f(3);
    this.size = f();
    this.wait = f();
    this.pace = new Uint8Array(n).map(() => Math.floor(next() * PACES));
    this.chance = f().map(() => next());
    this.formation = formation;
    this.stand(formation);
  }

  /** Everyone in place at once. */
  stand(formation: Formation) {
    this.send(formation);
    this.off.fill(0);
    this.speed.fill(0);
    this.wait.fill(0);
    for (let i = 0; i < this.n; i += 1) {
      this.size[i] = this.spare[i] ? 0 : this.slots.r[this.role[i]];
      this.tint[i * 4] = this.tint[i * 4 + 1];
      this.tint[i * 4 + 2] = 255;
    }
    this.moving = false;
    this.write(null);
  }

  /** Off to another formation. The start runs through the crowd from left to right. */
  send(formation: Formation) {
    const { n, at, slots, role, spare, off, speed, size, wait, tint, chance } = this, m = formation.n;
    this.formation = formation;
    formation.lay(slots);
    const x = new Float32Array(n), y = new Float32Array(n), there: number[] = [], rest: number[] = [], free: number[] = [], wanted: number[] = [], shut: number[] = [];
    for (let i = 0; i < n; i += 1) {
      x[i] = at[i * 4];
      y[i] = at[i * 4 + 1];
      (size[i] > SEEN ? there : rest).push(i);
    }
    for (let j = 0; j < m; j += 1) (slots.r[j] > 0 ? wanted : shut).push(j);
    const seen = arrange(Uint32Array.from(there), x, y), open = arrange(Uint32Array.from(wanted), slots.x, slots.y);

    const give = (i: number, j: number, extra = 0) => {
      role[i] = j;
      spare[i] = extra;
    };
    const twin = (i: number, like: number) => {
      // A dot nobody saw yet steps out of one that is seen.
      for (let c = 0; c < 4; c += 1) at[i * 4 + c] = at[like * 4 + c];
      for (let c = 0; c < 3; c += 1) speed[i * 3 + c] = speed[like * 3 + c];
      for (let c = 0; c < 4; c += 1) tint[i * 4 + c] = tint[like * 4 + c];
      size[i] = size[like] * 0.5;
    };
    const a = seen.length, b = open.length;
    if (!a || a >= b) {
      let k = 0;
      for (let i = 0; i < a; i += 1) {
        if (k < b && Math.floor((k * a) / b) === i) give(seen[i], open[k++]);
        else free.push(i);
      }
      // Too many: for a model they join a neighbour, for the globe they take a place on its far side.
      for (const i of free) {
        const j = shut.pop();
        give(seen[i], j ?? open[Math.min(b - 1, Math.floor((i * b) / a))], j === undefined ? 1 : 0);
      }
      while (k < b && rest.length) give(rest.pop()!, open[k++]);
    } else {
      for (let k = 0, last = -1; k < b; k += 1) {
        const i = Math.floor((k * a) / b);
        if (i !== last) give(seen[i], open[k]);
        else {
          const extra = rest.pop();
          if (extra === undefined) break;
          twin(extra, seen[i]);
          give(extra, open[k]);
        }
        last = i;
      }
    }
    for (const i of rest) {
      const j = shut.pop();
      give(i, j ?? i % m, j === undefined ? 1 : 0);
      // Out of sight at both ends: no need to travel.
      for (let c = 0; c < 3; c += 1) at[i * 4 + c] = (c ? (c > 1 ? slots.z : slots.y) : slots.x)[role[i]];
      for (let c = 0; c < 3; c += 1) speed[i * 3 + c] = 0;
    }

    for (let i = 0; i < n; i += 1) {
      const j = role[i], dx = at[i * 4] - slots.x[j], dy = at[i * 4 + 1] - slots.y[j], dz = at[i * 4 + 2] - slots.z[j], far = Math.hypot(dx, dy), k = chance[i];
      off[i * 3] = dx;
      off[i * 3 + 1] = dy;
      off[i * 3 + 2] = dz;
      // A push to one side, the same for neighbours, bends the way into a curve.
      const bend = Math.sin(at[i * 4] * 2.3 + at[i * 4 + 1] * 1.7) * 3.4 + (k - 0.5) * 2.2;
      speed[i * 3] += -dy * bend;
      speed[i * 3 + 1] += dx * bend;
      speed[i * 3 + 2] += far * 3.6 * k;
      wait[i] = far + Math.abs(dz) < 1e-4 ? 0 : 0.1 * (at[i * 4] + 1.3) + k * 0.1;
      // Interrupted on the way: the colour it mostly has is the one it starts from.
      if (tint[i * 4 + 2] > 127) tint[i * 4] = tint[i * 4 + 1];
      tint[i * 4 + 1] = slots.hue[j];
      tint[i * 4 + 2] = tint[i * 4] === tint[i * 4 + 1] ? 255 : 0;
    }
    this.moving = true;
  }

  step(dt: number, touch: Touch | null) {
    const { n, slots, role, spare, off, speed, size, wait, pace, tint } = this;
    this.formation.lay(slots);
    if (this.moving) {
      // The exact path of a critically damped spring, so a late frame does no harm
      const rate = Array.from({ length: PACES }, (_, i) => 6.4 + i * 0.45), fade = rate.map((w) => Math.exp(-w * dt)), grow = 1 - Math.exp(-dt * 8);
      let far = 0;
      for (let i = 0; i < n; i += 1) {
        const goal = spare[i] ? 0 : slots.r[role[i]], gap = goal - size[i];
        if (wait[i] > 0) {
          wait[i] -= dt;
          far = 1;
          continue;
        }
        size[i] += gap * grow;
        if (gap > 2e-4 || gap < -2e-4) far = 1;
        const t = i * 4 + 2;
        if (tint[t] < 255) tint[t] = Math.min(255, tint[t] + dt * 900);
        const w = rate[pace[i]], e = fade[pace[i]], j = i * 3;
        let left = 0;
        for (let c = j; c < j + 3; c += 1) {
          const o = off[c], v = speed[c] + w * o, p = o + v * dt;
          off[c] = p * e;
          speed[c] = (v - w * p) * e;
          left += off[c] * off[c];
        }
        if (left > 4e-7) far = 1;
      }
      if (!far) {
        this.moving = false;
        off.fill(0);
        speed.fill(0);
      }
    }
    if (!this.moving) for (let i = 0; i < n; i += 1) size[i] = spare[i] ? 0 : slots.r[role[i]];
    this.write(touch);
  }

  private write(touch: Touch | null) {
    const { n, at, slots, role, off, size } = this, k = touch?.k ?? 0, mx = touch?.x ?? 0, my = touch?.y ?? 0, R = 0.3, q = 1 / (R * R);
    for (let i = 0; i < n; i += 1) {
      const j = role[i], o = i * 4;
      let x = slots.x[j] + off[i * 3], y = slots.y[j] + off[i * 3 + 1], r = size[i];
      if (k > 0.01) {
        const dx = x - mx, dy = y - my, near = 1 - (dx * dx + dy * dy) * q;
        if (near > 0) {
          const f = near * near * k;
          x += dx * f * 0.55;
          y += dy * f * 0.55;
          r *= 1 + f * 0.6;
        }
      }
      at[o] = x;
      at[o + 1] = y;
      at[o + 2] = slots.z[j] + off[i * 3 + 2];
      at[o + 3] = r;
    }
  }
}
