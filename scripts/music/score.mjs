// The piece: one minute in C minor at 120 beats, so that every second falls on a beat and a ping
// on every second. It counts down to the full minute.
//
//    0 – 16 s  the hit, and the theme
//   16 – 28 s  a lean groove; the telegraph key sends QZ
//   28 – 44 s  the bass climbs one step with every bar
//   44 – 55 s  everything waits on the dominant; the drums close up
//   55 – 60 s  five blows, one for each of the last five seconds
import { Track, curve } from './dsp.mjs';
import * as v from './voices.mjs';

export const BAR = 2, STEP = BAR / 16;
const at = (bar, step = 0) => bar * BAR + step * STEP;
const range = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);

// root: the bass. pad: the chord behind. run: four notes for the strings that keep running.
const CHORDS = {
  Cm: { root: 36, pad: [48, 55, 60, 63, 67], run: [60, 63, 67, 72] },
  Ab: { root: 32, pad: [51, 56, 60, 63, 67], run: [60, 63, 68, 72] },
  Eb: { root: 39, pad: [51, 55, 58, 63, 67], run: [58, 63, 67, 70] },
  Bb: { root: 34, pad: [50, 53, 58, 62, 65], run: [58, 62, 65, 70] },
  Fm: { root: 29, pad: [53, 56, 60, 63, 67], run: [60, 65, 68, 72] },
  Gs: { root: 31, pad: [50, 55, 60, 62, 67], run: [60, 62, 67, 72] },
  G: { root: 31, pad: [50, 55, 59, 62, 67], run: [59, 62, 67, 71] },
};
const climb = [
  { root: 36, pad: [48, 55, 60, 63, 67], run: [60, 63, 67, 72] },
  { root: 38, pad: [50, 53, 58, 62, 65], run: [58, 62, 65, 70] },
  { root: 39, pad: [51, 55, 58, 63, 67], run: [58, 63, 67, 70] },
  { root: 41, pad: [53, 56, 60, 63, 68], run: [60, 65, 68, 72] },
  { root: 43, pad: [50, 55, 58, 62, 67], run: [58, 62, 67, 70] },
  { root: 44, pad: [51, 56, 60, 63, 68], run: [60, 63, 68, 72] },
  { root: 46, pad: [53, 58, 62, 65, 70], run: [62, 65, 70, 74] },
  { root: 47, pad: [53, 59, 62, 65, 68], run: [62, 65, 68, 71] },
];
const theme = ['Cm', 'Ab', 'Eb', 'Bb', 'Cm', 'Ab', 'Fm', 'G'].map((name) => CHORDS[name]);

// The tune, as [bar, step, length in steps, note].
const TUNE = [
  [0, 0, 6, 67], [0, 6, 6, 72], [0, 12, 4, 74], [1, 0, 12, 75], [1, 12, 2, 74], [1, 14, 2, 72],
  [2, 0, 6, 70], [2, 6, 6, 75], [2, 12, 4, 77], [3, 0, 12, 74], [3, 12, 2, 72], [3, 14, 2, 70],
  [4, 0, 6, 72], [4, 6, 6, 75], [4, 12, 4, 79], [5, 0, 6, 80], [5, 6, 6, 79], [5, 12, 4, 75],
  [6, 0, 6, 77], [6, 6, 6, 79], [6, 12, 4, 80], [7, 0, 8, 79], [7, 8, 2, 77], [7, 10, 2, 75], [7, 12, 2, 74], [7, 14, 2, 71],
];
// Its first step, going up with the bass.
const CALL = [[67, 72], [65, 74], [67, 75], [68, 77], [70, 79], [72, 80], [74, 82], [74, 83]];

// Sixteenths over the four notes of a chord, and how hard each is struck.
const RUN = [0, 0, 3, 0, 1, 0, 2, 0, 0, 0, 3, 0, 2, 0, 1, 2], BITE = [1, 0.5, 0.95, 0.5, 0.8, 0.5, 0.9, 0.45, 0.75, 0.5, 0.95, 0.5, 0.85, 0.5, 0.85, 0.6];
/** A bow needs a moment to bite, so the strings start this much before the beat. */
const EARLY = 0.014;
const HATS = [0.55, 0.3, 0.9, 0.34, 0.5, 0.3, 0.95, 0.4];
const SAND = [0.9, 0.4, 0.65, 0.45];

/** Strings that sing instead of running. */
const LINE = { attack: 0.07, hold: 0.88, bite: 0.3, leave: 0.22, sway: 0.14, life: 0.5, body: 0.7, bridge: 0.9 };

// QZ in Morse code: one step for a dot, three for a dash. It fills two bars exactly.
const QZ = '--.- --..';

export function play() {
  const names = ['kick', 'snare', 'metal', 'floor', 'bass', 'strings', 'pad', 'horn', 'pluck', 'ping', 'key', 'air', 'boom'];
  const t = Object.fromEntries(names.map((name) => [name, new Track()]));
  /** Where the big drum falls: the others make way for it. */
  const beats = [];
  const kick = (bar, step, loud = 1) => {
    v.kick(t.kick, at(bar, step), loud);
    beats.push([at(bar, step), loud]);
  };
  const engine = (bar, chord, open, loud = 1, { high = true } = {}) => {
    v.bass(t.bass, at(bar), 0.2, chord.root, 0.8 * loud, { open: open * 0.7, kickback: 1 });
    for (const s of range(0, 16)) {
      if (s % 4 === 0) continue;
      const up = high && (s === 7 || s === 14);
      v.bass(t.bass, at(bar, s), s % 4 === 3 ? 0.085 : 0.11, chord.root + (up ? 12 : 0), loud * (s % 4 === 2 ? 1 : 0.82), { open });
    }
  };
  const strings = (bar, chord, loud, { steps = range(0, 16), low = true, bright = 3400 } = {}) => {
    for (const s of steps) {
      const n = chord.run[RUN[s]], a = at(bar, s) - EARLY;
      v.bow(t.strings, a, 0.1, n, loud * BITE[s], { bright });
      if (low && s % 2 === 0) v.bow(t.strings, a, 0.13, n - 12, loud * BITE[s] * 0.8, { bright: bright * 0.6, wide: 0.5, players: 8 });
    }
  };
  const groove = (bar, { open = false, sand = 1, loud = 1 } = {}) => {
    for (const s of range(0, 16)) {
      v.hat(t.metal, at(bar, s), loud * HATS[s % 8], { long: s % 4 === 2 && open ? 0.1 : 0.024, seat: s % 4 === 2 ? 0.15 : 0.35 });
      if (sand) v.shaker(t.metal, at(bar, s), sand * SAND[s % 4]);
    }
  };
  const backbeat = (bar, loud = 1, ghosts = true) => {
    v.snare(t.snare, at(bar, 4), loud);
    v.snare(t.snare, at(bar, 12), loud);
    if (ghosts) for (const [s, l] of [[7, 0.16], [10, 0.12], [15, 0.2]]) v.snare(t.snare, at(bar, s), l * loud, { body: 0.5, long: 0.14, snap: 0.8 });
  };
  const floor = (bar, loud, hits = [[0, 1, -0.3], [3, 0.7, 0.35], [6, 0.85, -0.1], [10, 0.7, 0.4], [11, 0.45, 0.2], [14, 0.8, -0.35]]) => {
    for (const [s, l, seat] of hits) v.drum(t.floor, at(bar, s), l * loud, { seat, pitch: 70 + seat * 14 });
  };
  const fill = (bar, loud = 1) => {
    range(10, 16).forEach((s, i) => v.drum(t.floor, at(bar, s), loud * (0.55 + i * 0.08), { pitch: 128 - i * 11, long: 0.36, seat: -0.6 + i * 0.24 }));
    for (const s of [13, 14, 15]) v.snare(t.snare, at(bar, s), loud * (0.3 + (s - 13) * 0.16), { long: 0.2 });
  };
  const chords = (bar, notes, long, loud, bright) => v.pad(t.pad, at(bar) - 0.06, long, notes, loud, { bright, attack: 0.22, leave: 0.4 });

  // The seconds. They go on through the whole minute and take turns between the ears.
  for (const s of range(0, 60)) v.ping(t.ping, s, s === 0 || s >= 55 ? 1.25 : s >= 50 ? 1.1 : s < 16 ? 0.85 : 1, { seat: s === 0 ? 0 : s % 2 ? 0.3 : -0.3, held: s === 0 ? 0.42 : 0.1, ring: s === 0 ? 1.4 : 0.6 });

  // 0 – 16 s: the hit, and the theme.
  v.boom(t.boom, 0, 1);
  v.crash(t.metal, 0, 1.5, 3.4);
  [36, 48, 55, 63, 67, 75].forEach((n) => v.horn(t.horn, 0, 0.9, n, 0.52, { bright: 2600, leave: 0.7, hold: 0.55, push: 2.2, players: 6 }));
  theme.forEach((chord, bar) => {
    for (const s of [0, 4, 8, 12]) kick(bar, s);
    if (bar % 2) kick(bar, 14, 0.62);
    backbeat(bar);
    groove(bar, { open: bar >= 4 });
    engine(bar, chord, bar < 4 ? 620 : 780);
    strings(bar, chord, bar < 4 ? 0.8 : 0.92);
    floor(bar, bar < 4 ? 0.5 : 0.66);
    chords(bar, chord.pad, BAR, 0.9, () => (bar < 4 ? 1500 : 2000));
    for (const s of range(0, 16)) if (s % 2 || bar >= 4) v.pluck(t.pluck, at(bar, s), chord.run[(s * 3 + bar) % 4] + 12, 0.4 + 0.3 * (s % 3 === 0), { seat: s % 2 ? 0.5 : -0.5 });
  });
  const G4 = CHORDS.Gs.pad;
  chords(7, [G4[2]], 1, 0.3, () => 1500);
  for (const [bar, s, long, n] of TUNE) {
    const l = long * STEP, short = long <= 2;
    v.horn(t.horn, at(bar, s), l * (short ? 0.8 : 0.9), n - 12, short ? 0.72 : 0.86, { bright: 2300, hold: 0.8 });
    v.bow(t.strings, at(bar, s), l * 0.92, n, 0.6, LINE);
    if (bar >= 4) v.horn(t.horn, at(bar, s), l * 0.86, n, 0.42, { bright: 3000, hold: 0.7, players: 3 });
  }
  v.crash(t.metal, at(4), 0.9, 2.2);
  fill(7);

  // 16 – 28 s: lean. Engine, clockwork, and the key.
  const lean = ['Cm', 'Cm', 'Cm', 'Cm', 'Ab', 'Bb'].map((name) => CHORDS[name]), door = curve([[16, 300], [24, 620], [28, 900]]);
  v.crash(t.metal, at(8), 0.8, 2.4);
  lean.forEach((chord, i) => {
    const bar = 8 + i;
    for (const s of [0, 4, 8, 12]) kick(bar, s, 0.95);
    if (i % 2) kick(bar, 11, 0.5);
    engine(bar, chord, door(at(bar) + 1), 0.95, { high: i > 1 });
    for (const s of range(0, 16)) {
      v.tick(t.metal, at(bar, s), s % 4 === 0 ? 0.5 : s % 2 ? 0.2 : 0.36, { pitch: s % 4 === 0 ? 2500 : 3300, seat: s % 2 ? 0.6 : -0.6 });
      if (s % 4 === 2) v.hat(t.metal, at(bar, s), 0.7, { long: 0.05 });
      else if (i > 1) v.hat(t.metal, at(bar, s), 0.26, { long: 0.018, seat: 0.4 });
      if (i > 1) v.shaker(t.metal, at(bar, s), 0.55 * SAND[s % 4]);
      if (i > 1 && s % 3 !== 1) v.pluck(t.pluck, at(bar, s), chord.run[(s + i) % 4] + (s % 6 === 0 ? 12 : 0), 0.45 + 0.1 * i, { seat: s % 2 ? 0.45 : -0.45, bright: 900 + i * 420 });
    }
    if (i > 3) backbeat(bar, 0.85);
    chords(bar, chord.pad, BAR, 0.75, () => 620 + i * 130);
  });
  for (const round of [0, 1, 2]) {
    let s = 0;
    for (const sign of QZ) {
      const long = { '.': 1, '-': 3, ' ': 2 }[sign];
      if (sign !== ' ') v.key(t.key, at(8 + round * 2, s), long * STEP, 0.9);
      s += sign === ' ' ? long : long + 1;
    }
  }
  fill(13, 0.8);

  // 28 – 44 s: one step up with every bar.
  climb.forEach((chord, i) => {
    const bar = 14 + i, way = i / 7;
    if (i === 0 || i === 4) v.crash(t.metal, at(bar), 1.1, 2.6);
    for (const s of [0, 4, 8, 12]) kick(bar, s);
    if (i % 2) kick(bar, 14, 0.6);
    backbeat(bar);
    groove(bar, { open: i > 3, loud: 0.8 + way * 0.2 });
    engine(bar, chord, 700 + way * 700);
    strings(bar, chord, 0.62 + way * 0.34, { bright: 1700 + way * 1500 });
    floor(bar, 0.5 + way * 0.4);
    chords(bar, chord.pad, BAR, 0.75 + way * 0.25, () => 1100 + way * 1100);
    const [a, b] = CALL[i], loud = 0.56 + way * 0.34;
    for (const [s, long, n] of [[0, 6, a], [6, i === 7 ? 6 : 9, b], ...(i === 7 ? [[12, 4, 80]] : [])]) {
      v.horn(t.horn, at(bar, s), long * STEP * 0.9, n - 12, loud, { bright: 1700 + way * 900 });
      if (i > 3) v.horn(t.horn, at(bar, s), long * STEP * 0.86, n, loud * 0.45, { bright: 2800, players: 3 });
      if (i > 1) v.bow(t.strings, at(bar, s), long * STEP * 0.94, n, loud * 0.62, LINE);
    }
    for (const s of [0, 3, 6, 10]) for (const n of chord.pad.slice(1)) v.horn(t.horn, at(bar, s), 0.09, n, 0.2 + way * 0.1, { attack: 0.006, hold: 0.3, leave: 0.1, bright: 2600, players: 3, wide: 0.9 });
    for (const s of range(0, 16)) if (s % 4 !== 1) v.pluck(t.pluck, at(bar, s), chord.run[(s * 3 + i) % 4] + 12, 0.36 + way * 0.24, { seat: s % 2 ? 0.5 : -0.5, bright: 2000 + way * 1400 });
  });
  fill(21, 1);

  // 44 – 55 s: the dominant. The chords move over a bass that does not.
  const wait = [[55, 60, 62, 67], [56, 60, 63, 68], [57, 60, 63, 69], [58, 62, 65, 70], [59, 62, 65, 71], [60, 63, 67, 72]];
  v.crash(t.metal, at(22), 1.1, 3);
  v.boom(t.boom, at(22), 0.5, { long: 1.6 });
  wait.forEach((notes, i) => {
    const bar = 22 + i, half = i === 5, n = half ? 8 : 16, way = i / 5;
    chords(bar, notes, half ? 1 : BAR, 0.8 + way * 0.3, (s) => 700 + Math.max(0, (s - 44) / 11) ** 1.4 * 3200);
    for (const s of range(0, n)) {
      const loud = 0.44 + 0.5 * ((i * 16 + s) / 88);
      v.bow(t.strings, at(bar, s) - EARLY, 0.1, notes[3], loud * (s % 4 ? 0.72 : 1), { bright: 1500 + way * 2400 });
      v.bow(t.strings, at(bar, s) - EARLY, 0.1, notes[3 - (s % 4 ? 1 + (s % 3) : 0)] - 12, loud * 0.8, { bright: 1300 + way * 1500, players: 8, wide: 0.6 });
      if (s % 2 === 0) v.bass(t.bass, at(bar, s), 0.15, 31, s % 4 ? 0.7 : 0.9, { open: 260 + ((i * 16 + s) / 88) ** 1.5 * 1500, kickback: 1.6 });
      else if (i > 1) v.bass(t.bass, at(bar, s), 0.08, 43, 0.6, { open: 260 + ((i * 16 + s) / 88) ** 1.5 * 1500 });
      v.tick(t.metal, at(bar, s), s % 4 === 0 ? 0.6 : 0.34, { pitch: s % 4 === 0 ? 2500 : 3300, seat: s % 2 ? 0.6 : -0.6 });
      if (i > 1) v.hat(t.metal, at(bar, s), (0.4 + way * 0.5) * HATS[s % 8], { long: 0.022 });
      if (i > 0 && !half) v.pluck(t.pluck, at(bar, s), notes[(s * 3) % 4] + 12, 0.3 + way * 0.34, { seat: s % 2 ? 0.5 : -0.5, bright: 1200 + way * 2600 });
    }
    // An answer between the seconds: now it is tick and tock.
    for (const s of half ? [4] : [4, 12]) v.ping(t.ping, at(bar, s), 0.4, { note: 74, held: 0.05, ring: 0.3, seat: s === 4 ? 0.5 : -0.5 });
    if (i > 1 && !half) for (const s of i === 4 ? range(0, 8).map((x) => x * 2) : [0, 4, 8, 12]) kick(bar, s, i === 4 ? 0.82 : 0.94);
    if (i < 2) floor(bar, 0.8, [[0, 1, 0], [6, 0.6, -0.4], [12, 0.7, 0.4]]);
    else floor(bar, 0.6 + way * 0.3, half ? [[0, 1, -0.3], [2, 0.8, 0.3], [4, 0.9, -0.3], [6, 1, 0.3]] : undefined);
  });
  // The roll: quarters, eighths, sixteenths, thirty-seconds.
  for (let s = 44; s < 54.9; s += s < 48 ? 0.5 : s < 52 ? 0.25 : s < 54 ? 0.125 : 0.0625) {
    const way = (s - 44) / 11;
    v.snare(t.snare, s, 0.2 + 0.56 * way ** 1.6, { body: 1 - way * 0.4, long: s < 52 ? 0.24 : 0.13 });
  }
  v.wind(t.air, 44, 10.94, 0.55, { from: 300, to: 6200 });
  // Waves over the last three and a half bars, each one higher than the last.
  [57, 60, 63, 69, 62, 65, 70, 74, 65, 68, 71, 77, 72, 79].forEach((n, i) => {
    const s = 48 + i * 0.5, loud = 0.34 + i * 0.045;
    v.bow(t.strings, s - EARLY, 0.46, n, loud, LINE);
    if (i > 3) v.bow(t.strings, s - EARLY, 0.46, n + 12, loud * 0.7, LINE);
    if (i > 7) v.horn(t.horn, s, 0.42, n, loud * 0.7, { bright: 2200 });
  });

  // 55 – 60 s: five blows.
  const blows = [[31, 43, 55, 62, 67], [32, 44, 56, 63, 68], [34, 46, 58, 65, 70], [35, 47, 59, 65, 71], [31, 43, 59, 65, 68, 74]];
  blows.forEach((notes, i) => {
    const s = 55 + i, loud = 0.84 + i * 0.04;
    kick(0, s / STEP, 1);
    v.boom(t.boom, s, 0.5 + i * 0.06, { long: 0.9, from: 120, to: 44 });
    v.snare(t.snare, s, 0.8 * loud, { long: 0.34 });
    v.crash(t.metal, s, 0.7, 1.2);
    for (const [seat, pitch] of [[-0.5, 62], [0.5, 88]]) v.drum(t.floor, s, 0.8 * loud, { seat, pitch });
    notes.forEach((n) => v.horn(t.horn, s, 0.42, n, (n < 40 ? 0.9 : 1.25 * loud) / Math.sqrt(notes.length), { bright: 2500 + i * 200, attack: 0.026, hold: 0.55, leave: 0.34, push: 2.8, players: 8, wide: 0.7, slip: 0.12 }));
    v.bass(t.bass, s, 0.5, notes[0], 0.9, { open: 480, kickback: 3 });
    for (const x of range(0, i === 4 ? 7 : 8)) {
      const way = (i * 8 + x) / 40, a = s + x * STEP;
      if (x) v.bow(t.strings, a - EARLY, 0.1, notes[1] + 12, 0.28 + way * 0.6, { bright: 1000 + way * 2600, players: 8 });
      if (x) v.bow(t.strings, a - EARLY, 0.1, notes[notes.length - 1], 0.16 + way * 0.6, { bright: 1200 + way * 3200 });
      v.tick(t.metal, a, x % 4 === 0 ? 0.7 : 0.42, { pitch: x % 4 === 0 ? 2500 : 3300, seat: x % 2 ? 0.6 : -0.6 });
      if (x === 4) v.drum(t.floor, a, 0.5 + way * 0.3, { pitch: 96, long: 0.3, seat: i % 2 ? 0.4 : -0.4 });
      if (x === 6 || x === 7) v.drum(t.floor, a, 0.36 + way * 0.4, { pitch: 84, long: 0.26, seat: x === 6 ? -0.2 : 0.2 });
    }
  });
  for (let s = 59; s < 59.9; s += s < 59.5 ? 0.125 : 0.0625) if (s > 59) v.snare(t.snare, s, 0.2 + 0.6 * (s - 59) ** 1.5, { long: 0.14, body: 0.7 });
  v.inhale(t.air, 59.96, 2.4, 1);
  v.wind(t.air, 55, 4.94, 0.5, { from: 400, to: 7000, power: 3 });
  return { tracks: t, beats };
}
