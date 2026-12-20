// The workshop behind the music: waves, filters, rooms and the last polish, worked out sample by
// sample in plain numbers. Nothing here is recorded and nothing is borrowed.

/** Twice the rate of the finished file, so that bent and square waves stay clean. */
export const RATE = 88200;
/** The piece is one minute long and runs in a circle. */
export const SECONDS = 60;
export const LENGTH = RATE * SECONDS;

const { PI, abs, ceil, exp, log2, max, min, round, sqrt, tan } = Math;
export const TAU = PI * 2;
export const hz = (note) => 440 * 2 ** ((note - 69) / 12);
export const db = (x) => 10 ** (x / 20);
export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);

/** The same dice on every run (mulberry32), so the same file comes out. */
export const dice = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};
export const hiss = (seed) => {
  const roll = dice(seed);
  return () => roll() * 2 - 1;
};

/** A line through points [second, value], for everything that moves slowly. */
export const curve = (points, bend = (t) => t) => (at) => {
  let i = 0;
  while (i < points.length - 1 && points[i + 1][0] <= at) i += 1;
  if (at <= points[0][0]) return points[0][1];
  if (i === points.length - 1) return points[i][1];
  const [a, x] = points[i], [b, y] = points[i + 1];
  return mix(x, y, bend((at - a) / (b - a)));
};

/** One stereo lane of the circle. What runs over the end comes in again at the start. */
export class Track {
  left = new Float32Array(LENGTH);
  right = new Float32Array(LENGTH);

  add(at, long, sound) {
    const { left, right } = this, out = [0, 0], n = round(long * RATE);
    let k = round(at * RATE) % LENGTH;
    if (k < 0) k += LENGTH;
    for (let i = 0; i < n; i += 1) {
      sound(i / RATE, out);
      left[k] += out[0];
      right[k] += out[1];
      k += 1;
      if (k === LENGTH) k = 0;
    }
  }
  /** Changes every sample in place: (left, right, index, out). */
  map(change) {
    const { left, right } = this, out = [0, 0];
    for (let i = 0; i < LENGTH; i += 1) {
      change(left[i], right[i], i, out);
      left[i] = out[0];
      right[i] = out[1];
    }
    return this;
  }
  /** As map, for things with a memory: goes round twice and keeps the second round. */
  circle(change) {
    const { left, right } = this, l = left.slice(), r = right.slice(), out = [0, 0];
    for (let i = 0; i < LENGTH * 2; i += 1) {
      const k = i % LENGTH;
      change(l[k], r[k], k, out);
      if (i >= LENGTH) {
        left[k] = out[0];
        right[k] = out[1];
      }
    }
    return this;
  }
  mix(other, loud = 1) {
    for (let i = 0; i < LENGTH; i += 1) {
      this.left[i] += other.left[i] * loud;
      this.right[i] += other.right[i] * loud;
    }
    return this;
  }
}

/** A state variable filter after Zavalishin: it keeps its pitch and its calm while it is moved. */
export class Filter {
  a = 0;
  b = 0;
  low = 0;
  band = 0;
  high = 0;
  constructor(pitch = 1000, q = 0.71) {
    this.tune(pitch, q);
  }
  tune(pitch, q = 0.71) {
    const g = tan((PI * min(pitch, RATE * 0.42)) / RATE);
    this.k = 1 / q;
    this.c1 = 1 / (1 + g * (g + this.k));
    this.c2 = g * this.c1;
    this.c3 = g * this.c2;
  }
  run(x) {
    const v3 = x - this.b, v1 = this.c1 * this.a + this.c2 * v3, v2 = this.b + this.c2 * this.a + this.c3 * v3;
    this.a = 2 * v1 - this.a;
    this.b = 2 * v2 - this.b;
    this.band = v1;
    this.high = x - this.k * v1 - v2;
    this.low = v2;
    return v2;
  }
}

/** A saw with its corners rounded (PolyBLEP); the raw one would ring with false notes. */
export const saw = (p, d) => {
  const x = 2 * p - 1;
  if (p < d) {
    const t = p / d;
    return x - (t + t - t * t - 1);
  }
  if (p > 1 - d) {
    const t = (p - 1) / d;
    return x - (t * t + t + t + 1);
  }
  return x;
};

/** Several players on one note, each a little off and with a seat of their own. */
export class Choir {
  l = 0;
  r = 0;
  beat = 0;
  constructor(note, players, cents, wide, roll, life = 0) {
    const each = (f) => Float64Array.from({ length: players }, (_, i) => f(i));
    this.phase = each(roll);
    this.note = each((i) => note + ((players > 1 ? (i / (players - 1)) * 2 - 1 : 0) * cents + (roll() - 0.5) * cents * 0.5) / 100);
    this.rate = each(() => 4.7 + roll() * 1.3);
    this.start = each(() => roll() * TAU);
    const seat = each((i) => (((((i + 1) * 0.618) % 1) * 2 - 1) * wide + 1) * (PI / 4));
    this.gl = seat.map((s) => Math.cos(s) / sqrt(players));
    this.gr = seat.map((s) => Math.sin(s) / sqrt(players));
    this.step = new Float64Array(players);
    this.loud = new Float64Array(players).fill(1);
    this.life = life;
  }
  run(t, bend = 0, sway = 0) {
    const { phase, step, loud, life, gl, gr } = this;
    if (this.beat % 32 === 0) for (let i = 0; i < step.length; i += 1) {
      const wave = Math.sin(this.start[i] + t * TAU * this.rate[i]);
      step[i] = hz(this.note[i] + bend + sway * wave) / RATE;
      if (life) loud[i] = 1 + life * Math.sin(this.start[i] * 3 + t * TAU * this.rate[i] * 0.77);
    }
    this.beat += 1;
    let l = 0, r = 0;
    for (let i = 0; i < step.length; i += 1) {
      let p = phase[i] + step[i];
      if (p >= 1) p -= 1;
      phase[i] = p;
      const x = saw(p, step[i]) * loud[i];
      l += x * gl[i];
      r += x * gr[i];
    }
    this.l = l;
    this.r = r;
  }
}

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i += 1) {
    cos[i] = Math.cos((TAU * i) / n);
    sin[i] = -Math.sin((TAU * i) / n);
  }
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2, hop = n / size;
    for (let i = 0; i < n; i += size) {
      for (let j = 0, k = 0; j < half; j += 1, k += hop) {
        const a = i + j, b = a + half, x = re[b] * cos[k] - im[b] * sin[k], y = re[b] * sin[k] + im[b] * cos[k];
        re[b] = re[a] - x;
        im[b] = im[a] - y;
        re[a] += x;
        im[a] += y;
      }
    }
  }
}

/** The echo of a room that was never built: noise that dies away, the high part of it first. */
export function room({ long, dark = 2200, bright = 9000, wait = 0.012, seed = 1 }) {
  const n = round((long * 1.15 + wait) * RATE), sides = [0, 1].map((side) => {
    const ir = new Float64Array(n), roll = hiss(seed + side * 97), low = new Filter(), high = new Filter(190, 0.6);
    let power = 0;
    for (let i = round(wait * RATE); i < n; i += 1) {
      const t = i / RATE - wait;
      if (i % 64 === 0) low.tune(dark + (bright - dark) * exp((-t / long) * 4.2), 0.6);
      high.run(low.run(roll()));
      ir[i] = high.high * min(1, t / 0.006) * exp((-6.9 * t) / long);
      power += ir[i] ** 2;
    }
    const level = 1 / sqrt(power);
    return ir.map((x) => x * level);
  });
  return sides;
}

/** Puts a track into a room; the left ear gets the left wall, the right ear the right one. */
export function echo(track, [hl, hr]) {
  const size = 2 ** ceil(log2(hl.length * 2.2)), step = size - hl.length, out = new Track();
  const a = new Float64Array(size), b = new Float64Array(size), x = new Float64Array(size), y = new Float64Array(size);
  a.set(hl);
  b.set(hr);
  fft(a, b);
  for (let from = 0; from < LENGTH; from += step) {
    const n = min(step, LENGTH - from);
    x.fill(0);
    y.fill(0);
    x.set(track.left.subarray(from, from + n));
    y.set(track.right.subarray(from, from + n));
    fft(x, y);
    // Two real signals travel as one complex one; here they are taken apart and put together again.
    for (let k = 0; k <= size / 2; k += 1) {
      const m = (size - k) % size;
      const xl = (x[k] + x[m]) / 2, yl = (y[k] - y[m]) / 2, xr = (y[k] + y[m]) / 2, yr = (x[m] - x[k]) / 2;
      const al = (a[k] + a[m]) / 2, bl = (b[k] - b[m]) / 2, ar = (b[k] + b[m]) / 2, br = (a[m] - a[k]) / 2;
      const pl = xl * al - yl * bl, ql = xl * bl + yl * al, pr = xr * ar - yr * br, qr = xr * br + yr * ar;
      // The other way round through the same transform: feed it the conjugate.
      x[k] = pl - qr;
      y[k] = -(ql + pr);
      x[m] = pl + qr;
      y[m] = -(pr - ql);
    }
    fft(x, y);
    for (let i = 0; i < size; i += 1) {
      const k = (from + i) % LENGTH;
      out.left[k] += x[i] / size;
      out.right[k] -= y[i] / size;
    }
  }
  return out;
}

/** Repeats that jump from side to side and lose their highs on the way. */
export function bounce(track, { gap, back = 0.42, low = 350, high = 5200 }) {
  const n = round(gap * RATE), dl = new Float64Array(n), dr = new Float64Array(n), f = [new Filter(high), new Filter(high), new Filter(low), new Filter(low)];
  const out = new Track();
  out.left.set(track.left);
  out.right.set(track.right);
  let i = 0;
  return out.circle((l, r, _, o) => {
    const x = dl[i], y = dr[i];
    f[2].run(f[0].run((l + r) * 0.5 + y * back));
    f[3].run(f[1].run(x));
    dl[i] = f[2].high;
    dr[i] = f[3].high;
    i = (i + 1) % n;
    o[0] = x;
    o[1] = y;
  });
}

/** Turns everything down together when it gets loud, so that the parts hold to each other. */
export function glue(track, { over = -16, ratio = 2, attack = 0.012, release = 0.16 }) {
  const up = exp(-1 / (attack * RATE)), down = exp(-1 / (release * RATE));
  let level = 0;
  return track.circle((l, r, _, o) => {
    const x = max(abs(l), abs(r)), c = x > level ? up : down;
    level = level * c + x * (1 - c);
    const loud = 20 * Math.log10(level + 1e-9) - over, gain = loud > 0 ? db(-loud * (1 - 1 / ratio)) : 1;
    o[0] = l * gain;
    o[1] = r * gain;
  });
}

/** Nothing gets past the top: looks ahead, finds the peak that is coming and leans down before it. */
export function limit(track, top, look = 0.003) {
  const n = round(look * RATE), total = LENGTH * 2, { left, right } = track, need = new Float32Array(LENGTH);
  for (let i = 0; i < LENGTH; i += 1) need[i] = min(1, top / max(1e-9, abs(left[i]), abs(right[i])));
  // The least gain within the next n samples, then the mean of that over n samples.
  const queue = new Int32Array(total + n), least = new Float32Array(total);
  let head = 0, tail = 0;
  for (let i = 0; i < total + n; i += 1) {
    while (tail > head && need[queue[tail - 1] % LENGTH] >= need[i % LENGTH]) tail -= 1;
    queue[tail] = i;
    tail += 1;
    while (queue[head] <= i - n) head += 1;
    if (i >= n - 1 && i - n + 1 < total) least[i - n + 1] = need[queue[head] % LENGTH];
  }
  let sum = 0, soft = 1;
  const release = exp(-1 / (0.06 * RATE)), gain = new Float32Array(total);
  for (let i = 0; i < total; i += 1) {
    soft = min(least[i], 1 - (1 - soft) * release);
    gain[i] = soft;
    sum += soft - (i >= n ? gain[i - n] : 0);
    if (i >= LENGTH) {
      const k = i - LENGTH;
      need[k] = sum / n;
    }
  }
  for (let i = 0; i < LENGTH; i += 1) {
    left[i] *= need[i];
    right[i] *= need[i];
  }
  return track;
}

/** Plain 32-bit float WAV, from any list of pieces [from, to] of the circle, in seconds. */
export function wav(track, from, to) {
  const start = round(from * RATE), n = round((to - from) * RATE), file = Buffer.alloc(44 + n * 8);
  file.write('RIFF', 0);
  file.writeUInt32LE(36 + n * 8, 4);
  file.write('WAVEfmt ', 8);
  [[16, 4, 16], [3, 2, 20], [2, 2, 22], [RATE, 4, 24], [RATE * 8, 4, 28], [8, 2, 32], [32, 2, 34]].forEach(([x, size, at]) => (size === 4 ? file.writeUInt32LE(x, at) : file.writeUInt16LE(x, at)));
  file.write('data', 36);
  file.writeUInt32LE(n * 8, 40);
  for (let i = 0; i < n; i += 1) {
    const k = (((start + i) % LENGTH) + LENGTH) % LENGTH;
    file.writeFloatLE(track.left[k], 44 + i * 8);
    file.writeFloatLE(track.right[k], 48 + i * 8);
  }
  return file;
}
