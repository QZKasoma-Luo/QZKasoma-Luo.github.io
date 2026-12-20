// Light by the hour: where the sun stands, what it gives, and the colours of the sky.
// The path is the one of an equinox at the latitude of the place; the colours are
// chosen by hand for a handful of heights of the sun and mixed in between.
import { TAU, clamp, mix, normalize, smooth } from '../../scene/math';
import type { Vec3 } from '../../scene/math';

export interface Hour {
  /** 0 day, 1 night. */
  night: number;
  /** Where the light comes from, and its colour. After dark that is the moon. */
  dir: Vec3;
  light: Vec3;
  /** Where the sun or the moon is drawn, and which of the two (1 = moon). */
  orb: Vec3;
  moon: number;
  /** Overhead, half-way down, at the horizon; the disc and the glow round it. Linear light. */
  top: Vec3;
  mid: Vec3;
  low: Vec3;
  disc: Vec3;
  glow: Vec3;
  /** Tone of everything that only the sky lights. */
  tint: Vec3;
}

const linear = (hex: number): Vec3 => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((v) => (v / 255) ** 2.2) as Vec3;
const blend = (a: Vec3, b: Vec3, t: number): Vec3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** By height of the sun in degrees: sky top, middle, horizon, disc, glow, tint, sunlight and its strength. */
const KEYS: [number, number, number, number, number, number, number, number, number][] = [
  [-16, 0x0a1117, 0x0f1a23, 0x1b2c38, 0xe9f1f2, 0x2a4152, 0xc9d8e0, 0xb9d2e6, 0.2],
  [-7, 0x15263a, 0x32506b, 0xb07a72, 0xffa27a, 0x8a5a58, 0xb9cde0, 0xb9d2e6, 0.16],
  [-1.5, 0x35506e, 0xb98a86, 0xff9a6b, 0xff5a3c, 0xd9603a, 0xdcc4c0, 0xff8a58, 0.28],
  [5, 0x5f8aa8, 0xc6c9c4, 0xfcdcc0, 0xffb52e, 0xd98f58, 0xefe2d8, 0xffb27a, 0.96],
  [16, 0x6fa0bd, 0xb4d0da, 0xf1eadf, 0xffef00, 0xbfae8c, 0xf4f0ea, 0xffe2ba, 1.06],
  [44, 0x6a9dbd, 0xaccddb, 0xe9efee, 0xfffbe0, 0xa9b6b4, 0xf4f6f6, 0xfff3dc, 1.08],
];
const ready = KEYS.map(([at, ...k]) => ({ at, c: k.slice(0, 7).map(linear), gain: k[7] }));

/** `turn` sets the compass of a model: radians from its −z to true north. */
export function at(hour: number, latitude: number, turn = 0): Hour {
  const phi = (latitude * Math.PI) / 180, h = ((hour - 12) / 24) * TAU, up = Math.cos(phi) * Math.cos(h), east = -Math.sin(h), south = Math.sin(phi) * Math.cos(h);
  const c = Math.cos(turn), s = Math.sin(turn), sun: Vec3 = normalize([east * c - south * s, up, east * s + south * c]), deg = (Math.asin(clamp(up, -1, 1)) * 360) / TAU;
  let i = 1;
  while (i < ready.length - 1 && ready[i].at < deg) i += 1;
  const a = ready[i - 1], b = ready[i], t = smooth(a.at, b.at, deg), k = (n: number) => blend(a.c[n], b.c[n], t), gain = mix(a.gain, b.gain, t);
  // The moon stands where the light of the night scenes has always come from.
  const moon = deg < -5.5 ? 1 : 0, high: Vec3 = normalize([-0.5, 0.62, 0.4]), lit = k(6);
  const dir: Vec3 = moon ? high : normalize([sun[0], Math.max(sun[1], 0.07), sun[2]]);
  return {
    night: 1 - smooth(-8, 3.5, deg), dir, light: [lit[0] * gain, lit[1] * gain, lit[2] * gain],
    orb: moon ? normalize([-sun[0] * 0.9, 0.36, -sun[2] * 0.9]) : sun, moon,
    top: k(0), mid: k(1), low: k(2), disc: k(3), glow: k(4), tint: k(5),
  };
}
