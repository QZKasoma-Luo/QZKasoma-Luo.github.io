// The globe: 26,000 places on one spiral from pole to pole, one bit each for land
// or sea, and the way between two of them. Everything here is in the frame of the
// earth first (y to the north pole, z to longitude 0) and then turned to the reader.
import { TAU, clamp, smooth } from '../../scene/math';
import type { Vec3 } from '../../scene/math';
import land from '../globe/land.json';
import type { Formation, Slots } from './swarm';

const RAD = Math.PI / 180, WAY = 100, RING = 15;
/** Latitude and longitude. */
export const CITIES: Record<'zhuhai' | 'victoria', [number, number]> = { zhuhai: [22.27, 113.58], victoria: [48.46, -123.31] };
/** What lies in the middle at first: the north Pacific, with both cities in view. */
export const HOME = { lon: 175 * RAD, lat: 27 * RAD };
/** How far the reader's eye is from the middle of every model, in units. */
export const EYE = 9;

const on = ([lat, lon]: [number, number], r = 1): Vec3 => [Math.cos(lat * RAD) * Math.sin(lon * RAD) * r, Math.sin(lat * RAD) * r, Math.cos(lat * RAD) * Math.cos(lon * RAD) * r];
const A = on(CITIES.zhuhai), B = on(CITIES.victoria), apart = Math.acos(A[0] * B[0] + A[1] * B[1] + A[2] * B[2]);
/** A point of the way, lifted off the ground in the middle. */
const way = (t: number): Vec3 => {
  const p = Math.sin((1 - t) * apart) / Math.sin(apart), q = Math.sin(t * apart) / Math.sin(apart), up = 1.012 + 0.15 * Math.sin(Math.PI * t);
  return [(A[0] * p + B[0] * q) * up, (A[1] * p + B[1] * q) * up, (A[2] * p + B[2] * q) * up];
};

/**
 * The point of the earth that has the sun straight above it. The Astronomical Almanac's
 * short formula, good to a hundredth of a degree, which is far less than one dot.
 */
export function sunOver(date: Date): Vec3 {
  const d = date.getTime() / 864e5 - 10957.5, g = (357.529 + 0.98560028 * d) * RAD, l = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const tilt = 23.439 * RAD, up = Math.asin(Math.sin(tilt) * Math.sin(l)), right = Math.atan2(Math.cos(tilt) * Math.sin(l), Math.cos(l)), day = (280.4606 + 360.985647 * d) * RAD, lon = right - day;
  return [Math.cos(up) * Math.sin(lon), Math.sin(up), Math.cos(up) * Math.cos(lon)];
}

/** Dot sizes on the lit and on the dark side. On paper shade is ink, on a dark sheet it is the lack of light. */
const SIZES = { paper: { land: [0.0073, 0.0101], sea: [0.0023, 0.0064] }, dark: { land: [0.0098, 0.0052], sea: [0.0039, 0.0018] } } as const;

export class Globe implements Formation {
  readonly n = land.n + WAY + 2 * RING;
  lon = HOME.lon;
  lat = HOME.lat;
  sun: Vec3 = [0, 0, 1];
  /** 0: no night anywhere, as on the still. 1: the night as it is. */
  shade = 0;
  /** Dark sheet. */
  dark = false;
  /** How much of the way is drawn, 0–1, and the clock of the light that runs along it. */
  drawn = 1;
  time = 0;
  private at: Float32Array;
  private ground: Uint8Array;

  constructor() {
    const bits = atob(land.bits), turn = Math.PI * (3 - Math.sqrt(5));
    this.at = new Float32Array(this.n * 3);
    this.ground = new Uint8Array(land.n);
    for (let i = 0; i < land.n; i += 1) {
      const y = 1 - (2 * i + 1) / land.n, r = Math.sqrt(1 - y * y), a = i * turn;
      this.at.set([Math.sin(a) * r, y, Math.cos(a) * r], i * 3);
      this.ground[i] = (bits.charCodeAt(i >> 3) >> (i & 7)) & 1;
    }
    for (let i = 0; i < WAY; i += 1) this.at.set(way((i + 0.5) / WAY), (land.n + i) * 3);
    // Round each end a ring of dots and one in the middle
    [A, B].forEach((c, k) => {
      const east: Vec3 = [c[2], 0, -c[0]], l = Math.hypot(...east), e: Vec3 = [east[0] / l, 0, east[2] / l], north: Vec3 = [c[1] * e[2], c[2] * e[0] - c[0] * e[2], -c[1] * e[0]];
      for (let i = 0; i < RING; i += 1) {
        const a = (i / (RING - 1)) * TAU, r = i === RING - 1 ? 0 : 0.054;
        this.at.set([0, 1, 2].map((j) => (c[j] + (e[j] * Math.cos(a) + north[j] * Math.sin(a)) * r) * 1.014), (land.n + WAY + k * RING + i) * 3);
      }
    });
  }

  /** A point of the earth as the reader sees it. */
  turn(p: Vec3): Vec3 {
    const c = Math.cos(this.lon), s = Math.sin(this.lon), ct = Math.cos(this.lat), st = Math.sin(this.lat), z = p[2] * c + p[0] * s;
    return [p[0] * c - p[2] * s, p[1] * ct - z * st, p[1] * st + z * ct];
  }
  city(name: keyof typeof CITIES): Vec3 {
    return this.turn(on(CITIES[name], 1.02));
  }

  lay(out: Slots) {
    const { at, ground, n, sun, shade } = this, c = Math.cos(this.lon), s = Math.sin(this.lon), ct = Math.cos(this.lat), st = Math.sin(this.lat), size = this.dark ? SIZES.dark : SIZES.paper;
    const [land0, land1] = size.land, [sea0, sea1] = size.sea, edge = 1 / EYE, { x, y, z, r, hue } = out;
    for (let i = 0; i < n; i += 1) {
      const j = i * 3, X = at[j], Y = at[j + 1], Z = at[j + 2], w = Z * c + X * s, front = Y * st + w * ct;
      x[i] = X * c - Z * s;
      y[i] = Y * ct - w * st;
      z[i] = front;
      if (i >= land.n) continue;
      // Beyond the rim nothing shows. Near it the places crowd together, so the dots shrink to keep the same shade.
      const k = front > edge ? Math.sqrt((front - edge) / (1 - edge)) : 0;
      if (!k) {
        r[i] = 0;
        hue[i] = ground[i] ? 0 : 5;
        continue;
      }
      // From full day to night within the width of twilight
      let d = (0.05 - (X * sun[0] + Y * sun[1] + Z * sun[2])) * 5.2;
      d = (d <= 0 ? 0 : d >= 1 ? 1 : d * d * (3 - 2 * d)) * shade;
      r[i] = (ground[i] ? land0 + (land1 - land0) * d : sea0 + (sea1 - sea0) * d) * k;
      hue[i] = ground[i] ? 0 : 5;
    }
    const run = (this.time * 0.16) % 1;
    for (let i = land.n; i < n; i += 1) {
      const k = i - land.n, hidden = smooth(0, 0.16, z[i] - edge * 0.6);
      hue[i] = 1;
      if (k < WAY) {
        const t = k / WAY, behind = (run * 1.35 - t) * 7;
        r[i] = (0.0078 + 0.0074 * (behind > 0 && behind < 1 ? 1 - behind : 0)) * hidden * clamp((this.drawn * 1.02 - t) * 40);
      } else r[i] = ((k - WAY) % RING === RING - 1 ? 0.021 : 0.0086) * hidden;
    }
  }
}
