// The mixing desk: how loud every instrument is, how far it makes way for the big drum, and how
// much of it goes into the rooms.
import { LENGTH, RATE, Filter, Track, bounce, curve, db, echo, glue, limit, room } from './dsp.mjs';

// All in decibels, apart from `duck`: the share that is taken away under the big drum.
export const DESK = {
  kick: { loud: -8.5 },
  snare: { loud: -3.5, small: -13, hall: -21 },
  metal: { loud: -9.5, small: -18, duck: 0.15 },
  floor: { loud: -8.5, small: -14, hall: -12, duck: 0.3 },
  bass: { loud: -7, duck: 0.72 },
  strings: { loud: -12.5, hall: -11, duck: 0.3 },
  pad: { loud: -18, hall: -10, duck: 0.55 },
  horn: { loud: -11.5, hall: -11, duck: 0.3 },
  pluck: { loud: -16, hall: -12, bounce: -7, duck: 0.35 },
  ping: { loud: -10, hall: -12, bounce: -13 },
  key: { loud: -25, hall: -13, bounce: -12 },
  air: { loud: -15, hall: -14, duck: 0.35 },
  boom: { loud: -7, hall: -16 },
};

/** The hand on the last fader, in decibels: the story of the minute is told with it. */
const RIDE = curve([[0, 2.6], [0.9, 0.6], [15.9, 0.6], [16, -2.6], [24, -2.2], [27.9, -1.2], [28, -0.9], [36, 0], [43.9, 1], [44, -2.8], [48, -1.8], [54.9, 1.2], [55, 0.6], [59.9, 1.2], [60, 2.6]]);

/** How much of the way is free, for every sample of the minute. */
function way(beats) {
  const free = new Float32Array(LENGTH).fill(1), n = Math.round(0.3 * RATE);
  for (const [at, loud] of beats) {
    const from = Math.round(at * RATE);
    for (let i = -200; i < n; i += 1) {
      const t = i / RATE, k = (from + i + LENGTH) % LENGTH;
      const shut = i < 0 ? 1 + i / 200 : t < 0.07 ? 1 : 0.5 + 0.5 * Math.cos((Math.PI * (t - 0.07)) / 0.23);
      free[k] = Math.min(free[k], 1 - shut * loud);
    }
  }
  return free;
}

export function mixdown({ tracks, beats }, desk = DESK, polish = {}) {
  const { drive = -2, top = db(-1.4) } = polish, free = way(beats);
  const sum = new Track(), small = new Track(), hall = new Track(), jump = new Track();
  for (const [name, track] of Object.entries(tracks)) {
    const { loud, duck = 0, small: s, hall: h, bounce: b } = desk[name], g = db(loud);
    track.map((l, r, i, out) => {
      const x = g * (1 - duck + duck * free[i]);
      out[0] = l * x;
      out[1] = r * x;
    });
    sum.mix(track);
    if (s !== undefined) small.mix(track, db(s));
    if (h !== undefined) hall.mix(track, db(h));
    if (b !== undefined) jump.mix(track, db(b));
  }
  const repeats = bounce(jump, { gap: 0.375 });
  sum.mix(repeats);
  hall.mix(repeats, db(-12));
  sum.mix(echo(small, room({ long: 0.5, dark: 3000, bright: 11000, wait: 0.004, seed: 11 })));
  sum.mix(echo(hall, room({ long: 2.3, dark: 1700, bright: 8500, wait: 0.026, seed: 23 })));

  let ride = 1;
  sum.map((l, r, i, out) => {
    if (i % 256 === 0) ride = db(RIDE(i / RATE));
    out[0] = l * ride;
    out[1] = r * ride;
  });

  // No rumble below the drums, a little air above the strings; then the whole is held together.
  const low = [new Filter(27, 0.7), new Filter(27, 0.7)], air = [new Filter(9000, 0.6), new Filter(9000, 0.6)];
  sum.circle((l, r, _, out) => {
    low[0].run(l);
    low[1].run(r);
    air[0].run(low[0].high);
    air[1].run(low[1].high);
    out[0] = low[0].high + air[0].high * 0.06;
    out[1] = low[1].high + air[1].high * 0.06;
  });
  glue(sum, { over: -13, ratio: 1.6 });
  const g = db(drive);
  // Peaks are rounded first and only then held: that is louder and stays clear.
  const bend = (x) => x / (1 + Math.abs(x) ** 3) ** (1 / 3);
  sum.map((l, r, _, out) => {
    out[0] = bend(l * g);
    out[1] = bend(r * g);
  });
  return limit(sum, top);
}
