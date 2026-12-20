// The instruments. Every one of them adds a single sound to a track, at a second of the minute.
import { Choir, Filter, RATE, TAU, clamp, dice, hiss, hz, mix, saw } from './dsp.mjs';

const { PI, cos, exp, max, sin, sqrt, tanh } = Math;
const fall = (t, long) => exp(-t / long);
/** Lets a sound begin and stop without a click. */
const start = (t, soft) => (t < soft ? 0.5 - 0.5 * cos((PI * t) / soft) : 1);
const end = (t, long, soft = 0.008) => clamp((long - t) / soft);
/** A seat between the left (-1) and the right (1). */
const ears = (seat) => [cos(((seat + 1) * PI) / 4) * Math.SQRT2, sin(((seat + 1) * PI) / 4) * Math.SQRT2];

let seeds = 0;
const seed = () => (seeds += 7919);

/** The big drum: a tone that falls from a slap to the floor. */
export function kick(track, at, loud = 1) {
  const noise = hiss(seed()), slap = new Filter(3000, 0.8), long = 0.42;
  let p = 0;
  track.add(at, long, (t, out) => {
    p += (TAU * (54 + 130 * fall(t, 0.034) + 480 * fall(t, 0.0038))) / RATE;
    slap.run(noise());
    out[0] = out[1] = loud * end(t, long, 0.06) * (tanh(2.5 * sin(p) * fall(max(0, t - 0.035), 0.115)) + slap.high * 0.42 * fall(t, 0.0032));
  });
}

/** A drum skin under three hands that clap not quite together. */
export function snare(track, at, loud = 1, { body = 1, long = 0.4, snap = 1 } = {}) {
  const sides = [0, 1].map(() => ({ noise: hiss(seed()), cut: new Filter(1100, 0.7), top: new Filter(9000, 0.6), crack: new Filter(2100, 1.2) }));
  let p = 0, q = 0;
  track.add(at, long, (t, out) => {
    p += (TAU * (186 + 120 * fall(t, 0.011))) / RATE;
    q += (TAU * (337 + 90 * fall(t, 0.009))) / RATE;
    const skin = body * (sin(p) * fall(t, 0.08) + 0.45 * sin(q) * fall(t, 0.045));
    const hands = t < 0.0105 ? fall(t, 0.0045) : t < 0.021 ? fall(t - 0.0105, 0.0045) : 0.9 * fall(t - 0.021, 0.07) + 0.12 * fall(t - 0.021, 0.16);
    for (let i = 0; i < 2; i += 1) {
      const s = sides[i];
      s.cut.run(s.noise());
      s.crack.run(s.cut.high);
      out[i] = loud * end(t, long, 0.05) * (skin * 0.62 + hands * snap * (s.top.run(s.cut.high) * 0.72 + s.crack.band * 1.15));
    }
  });
}

// The ringing of sheet metal: six square waves that do not fit each other.
const METAL = [205.3, 304.4, 369.6, 522.7, 540, 800];
const sheet = (pitch, roll) => {
  const p = METAL.map(roll);
  return () => {
    let x = 0;
    for (let i = 0; i < 6; i += 1) {
      p[i] = (p[i] + (METAL[i] * pitch) / RATE) % 1;
      x += p[i] < 0.5 ? 1 : -1;
    }
    return x / 6;
  };
};

export function hat(track, at, loud = 1, { long = 0.028, seat = 0.2 } = {}) {
  const metal = sheet(1.02 + (seeds % 5) * 0.006, dice(seed())), noise = hiss(seed()), a = new Filter(7200, 0.8), b = new Filter(8200, 0.7), all = long * 5.5, [l, r] = ears(seat);
  track.add(at, all, (t, out) => {
    a.run(metal() * 1.5 + noise() * 0.75);
    b.run(a.high);
    const x = loud * b.high * start(t, 0.0006) * fall(t, long) * end(t, all, 0.01);
    out[0] = x * l;
    out[1] = x * r;
  });
}

/** Sand in a tin: softer than the hat, and it fills the sixteenths. */
export function shaker(track, at, loud = 1, seat = -0.35) {
  const noise = hiss(seed()), f = new Filter(6800, 1.1), [l, r] = ears(seat), long = 0.09;
  track.add(at, long, (t, out) => {
    f.run(noise());
    const x = loud * f.band * start(t, 0.012) * fall(max(0, t - 0.012), 0.022) * end(t, long, 0.02);
    out[0] = x * l;
    out[1] = x * r;
  });
}

export function crash(track, at, loud = 1, long = 2.6) {
  const sides = [0, 1].map((i) => ({ metal: sheet(1.43 + i * 0.013, dice(seed())), noise: hiss(seed()), a: new Filter(3800, 0.6), b: new Filter(13000, 0.6) }));
  track.add(at, long, (t, out) => {
    const loudness = loud * start(t, 0.001) * end(t, long, 0.4) * (0.55 * fall(t, 0.09) + 0.5 * fall(t, long * 0.24));
    for (let i = 0; i < 2; i += 1) {
      const s = sides[i];
      s.a.run(s.metal() * 0.9 + s.noise() * 0.8);
      out[i] = loudness * s.b.run(s.a.high);
    }
  });
}

/** A wide drum for the floor of the hall. */
export function drum(track, at, loud = 1, { pitch = 74, long = 0.5, seat = 0 } = {}) {
  const noise = hiss(seed()), skin = new Filter(1500, 0.7), [l, r] = ears(seat);
  let p = 0, q = 0;
  track.add(at, long, (t, out) => {
    const f = pitch * (1 + 0.75 * fall(t, 0.028));
    p += (TAU * f) / RATE;
    q += (TAU * f * 1.59) / RATE;
    const x = loud * end(t, long, 0.08) * (tanh(1.9 * sin(p) * fall(t, long * 0.34)) * 0.9 + 0.3 * sin(q) * fall(t, 0.06) + skin.run(noise()) * 1.1 * fall(t, 0.012));
    out[0] = x * l;
    out[1] = x * r;
  });
}

/** The engine: two saws behind a door that opens on every note, and a plain tone below them. */
export function bass(track, at, long, note, loud = 1, { open = 500, ring = 1.5, kickback = 2.6 } = {}) {
  const d = hz(note) / RATE, a = new Filter(), b = new Filter(), edge = new Filter(260, 0.7), side = new Filter(260, 0.7), all = long + 0.018;
  let p = 0.13, q = 0.61, s = 0, i = 0;
  track.add(at, all, (t, out) => {
    p = (p + d * 1.0042) % 1;
    q = (q + d * 0.9958) % 1;
    s += d;
    if (i % 16 === 0) {
      const f = open * (1 + kickback * loud * fall(t, 0.05));
      a.tune(f, 0.75);
      b.tune(f, ring);
      side.tune(max(260, f * 0.9), 0.7);
    }
    i += 1;
    const one = saw(p, d * 1.0042), two = saw(q, d * 0.9958), body = tanh(1.9 * b.run(a.run((one + two) * 0.5)));
    // Only what lies above the low notes may leave the middle.
    edge.run(side.run((one - two) * 0.5));
    const env = loud * start(t, 0.003) * (0.6 + 0.4 * fall(t, 0.08)) * end(t, all, 0.018), low = body * 0.86 + sin(TAU * s) * 0.46;
    out[0] = env * (low + edge.high * 0.5);
    out[1] = env * (low - edge.high * 0.5);
  });
}

/** Strings, short or long. `hold` is what stays of a note after its first bite. */
export function bow(track, at, long, note, loud = 1, { bright = 3800, attack = 0.034, bite = 0.12, hold = 0.6, leave = 0.14, players = 14, wide = 0.85, sway = 0.05, life = 0.35, body = 0.35, bridge = 0.5 } = {}) {
  const roll = dice(seed()), choir = new Choir(note, players, 13, wide, roll, life), noise = hiss(seed()), all = long + leave, floor = hz(note) * 1.4;
  // The wooden box under the strings: it likes some pitches better than others.
  const sides = [0, 1].map(() => ({ cut: new Filter(), box: new Filter(470, 1.2), bridge: new Filter(2700, 0.9), low: new Filter(hz(note) * 0.7, 0.7), hair: new Filter(3600, 1.5) }));
  let i = 0;
  track.add(at, all, (t, out) => {
    const press = start(t, attack) * (hold + (1 - hold) * fall(max(0, t - attack), bite)), env = press * (t < long ? 1 : fall(t - long, leave * 0.3)) * end(t, all, 0.01);
    if (i % 16 === 0) for (const s of sides) s.cut.tune(floor + bright * (0.3 + 0.7 * press) * (0.5 + 0.5 * loud), 0.72);
    i += 1;
    choir.run(t, 0, sway * clamp(t / 0.3));
    const hair = noise() * loud * (0.5 * fall(t, 0.016) + 0.035);
    for (let k = 0; k < 2; k += 1) {
      const s = sides[k];
      s.low.run(s.cut.run(k ? choir.r : choir.l));
      s.box.run(s.low.high);
      s.bridge.run(s.low.high);
      s.hair.run(hair);
      out[k] = loud * env * (s.low.high * 0.85 + s.box.band * body + s.bridge.band * bridge + s.hair.band * 0.6);
    }
  });
}

/** Brass: the louder it plays, the brighter it gets. */
export function horn(track, at, long, note, loud = 1, { bright = 2000, attack = 0.04, hold = 0.72, leave = 0.14, players = 5, wide = 0.5, push = 1.5, slip = 0, sway = 0.07 } = {}) {
  const choir = new Choir(note, players, 7, wide, dice(seed())), all = long + leave, f = hz(note);
  const sides = [0, 1].map(() => [new Filter(), new Filter(), new Filter(f * 0.6, 0.7)]);
  let i = 0;
  track.add(at, all, (t, out) => {
    const body = start(t, attack) * (hold + (1 - hold) * fall(max(0, t - attack), 0.16)), env = body * (t < long ? 1 : fall(t - long, leave * 0.28)) * end(t, all, 0.012);
    if (i % 16 === 0) {
      const c = f * 1.1 + bright * loud * env ** 1.4;
      for (const s of sides) {
        s[0].tune(c, 0.7);
        s[1].tune(c * 1.15, 1);
      }
    }
    i += 1;
    choir.run(t, -0.4 * fall(t, 0.022) - slip * t, sway * clamp((t - 0.25) / 0.4));
    for (let k = 0; k < 2; k += 1) {
      const s = sides[k];
      s[2].run(s[1].run(s[0].run(k ? choir.r : choir.l)));
      out[k] = loud * env * tanh(push * s[2].high) * (1.25 / push ** 0.6);
    }
  });
}

/** Chords that stand behind everything. */
export function pad(track, at, long, notes, loud = 1, { bright = () => 1400, attack = 0.3, leave = 0.5 } = {}) {
  const choirs = notes.map((n) => new Choir(n, 6, 14, 1, dice(seed()))), all = long + leave, cut = [0, 1].map(() => [new Filter(), new Filter(150, 0.7)]), level = loud / sqrt(notes.length);
  let i = 0;
  track.add(at, all, (t, out) => {
    if (i % 64 === 0) for (const c of cut) c[0].tune(bright(at + t), 0.75);
    i += 1;
    let l = 0, r = 0;
    for (const c of choirs) {
      c.run(t, 0, 0.05);
      l += c.l;
      r += c.r;
    }
    const env = level * start(t, attack) * (t < long ? 1 : 0.5 + 0.5 * cos((PI * (t - long)) / leave));
    cut[0][1].run(cut[0][0].run(l));
    cut[1][1].run(cut[1][0].run(r));
    out[0] = env * cut[0][1].high;
    out[1] = env * cut[1][1].high;
  });
}

/** A short string plucked by a machine. */
export function pluck(track, at, note, loud = 1, { bright = 2600, long = 0.11, seat = 0 } = {}) {
  const d = hz(note) / RATE, f = new Filter(), low = new Filter(hz(note) * 0.6, 0.7), [l, r] = ears(seat), all = long * 4;
  let p = 0.2, i = 0;
  track.add(at, all, (t, out) => {
    p = (p + d) % 1;
    if (i % 16 === 0) f.tune(hz(note) + bright * fall(t, long * 0.5) * (0.4 + 0.6 * loud), 1.6);
    i += 1;
    low.run(f.run((saw(p, d) - saw((p + 0.34) % 1, d)) * 0.7));
    const x = loud * low.high * start(t, 0.0015) * fall(t, long) * end(t, all, 0.02);
    out[0] = x * l;
    out[1] = x * r;
  });
}

/** The second: a short, level tone that leaves a little of itself behind. */
export function ping(track, at, loud = 1, { note = 79, held = 0.1, ring = 0.6, seat = 0 } = {}) {
  const f = (TAU * hz(note)) / RATE, [l, r] = ears(seat), long = held + ring;
  let i = 0;
  track.add(at, long, (t, out) => {
    const env = start(t, 0.003) * end(t, long, 0.1) * (t < held ? 1 : 0.22 * fall(t - held, ring * 0.22) + 0.78 * (1 - start(t - held, 0.008)));
    const x = loud * env * (0.55 * sin(f * i) + 0.42 * sin(f * 2 * i));
    i += 1;
    out[0] = x * l;
    out[1] = x * r;
  });
}

/** The clockwork between the seconds. */
export function tick(track, at, loud = 1, { pitch = 2700, seat = 0 } = {}) {
  const noise = hiss(seed()), f = new Filter(pitch, 6), [l, r] = ears(seat), long = 0.04;
  track.add(at, long, (t, out) => {
    f.run(noise() * fall(t, 0.0025));
    const x = loud * f.band * 2.4 * end(t, long, 0.01);
    out[0] = x * l;
    out[1] = x * r;
  });
}

/** A telegraph key on a soft tone. */
export function key(track, at, long, loud = 1, { note = 75, seat = 0.25 } = {}) {
  const f = (TAU * hz(note)) / RATE, [l, r] = ears(seat);
  let i = 0;
  track.add(at, long, (t, out) => {
    const x = loud * start(t, 0.009) * start(long - t, 0.012) * (sin(f * i) + 0.2 * sin(f * 2 * i) + 0.05 * sin(f * 3 * i)) * 0.8;
    i += 1;
    out[0] = x * l;
    out[1] = x * r;
  });
}

/** Wind that rises, from one pitch to another. */
export function wind(track, at, long, loud = 1, { from = 300, to = 8000, q = 1.3, power = 2.2 } = {}) {
  const sides = [0, 1].map(() => ({ noise: hiss(seed()), a: new Filter(), b: new Filter() }));
  let i = 0;
  track.add(at, long, (t, out) => {
    const way = t / long;
    if (i % 32 === 0) for (const s of sides) {
      s.a.tune(from * (to / from) ** way, q);
      s.b.tune(from * (to / from) ** way, q);
    }
    i += 1;
    const env = loud * way ** power * end(t, long, 0.004) * 2;
    for (let k = 0; k < 2; k += 1) {
      const s = sides[k];
      s.a.run(s.noise());
      s.b.run(s.a.band);
      out[k] = env * s.b.band;
    }
  });
}

/** A cymbal played backwards; it stops where the hit comes. */
export function inhale(track, until, long, loud = 1) {
  const sides = [0, 1].map((i) => ({ metal: sheet(1.43 + i * 0.013, dice(seed())), noise: hiss(seed()), a: new Filter(2600, 0.6) }));
  track.add(until - long, long, (t, out) => {
    const env = loud * exp((t - long) / (long * 0.24)) * end(t, long, 0.003);
    for (let k = 0; k < 2; k += 1) {
      const s = sides[k];
      s.a.run(s.metal() * 0.9 + s.noise() * 0.8);
      out[k] = env * s.a.high;
    }
  });
}

/** What falls through the floor when the minute is full. */
export function boom(track, at, loud = 1, { long = 2.2, from = 104, to = 35 } = {}) {
  const noise = hiss(seed()), dust = new Filter();
  let p = 0, i = 0;
  track.add(at, long, (t, out) => {
    p += (TAU * mix(to, from, fall(t, long * 0.13))) / RATE;
    if (i % 32 === 0) dust.tune(120 + 5200 * fall(t, 0.07), 0.6);
    i += 1;
    const x = loud * start(t, 0.002) * end(t, long, 0.5) * (tanh(1.6 * sin(p) * fall(t, long * 0.3)) + dust.run(noise()) * 1.2 * fall(t, 0.16));
    out[0] = out[1] = x;
  });
}
