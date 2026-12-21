// The globe: 26,000 places on one spiral from pole to pole, one bit each for land
// or sea, and the routes between the places I have been to. Everything here is in the
// frame of the earth first (y to the north pole, z to longitude 0) and then turned to the reader.
import { TAU, clamp, smooth } from '../../scene/math';
import type { Vec3 } from '../../scene/math';
import land from '../globe/land.json';
import { CITIES, MIDDLE, ROUTES, apart, onEarth } from '../globe/routes';
import type { City } from '../globe/routes';
import type { Formation, Slots } from './swarm';

const RAD = Math.PI / 180, RING = 15;
/** What lies in the middle at first: see MIDDLE. */
export const HOME = { lon: MIDDLE.lon * RAD, lat: MIDDLE.lat * RAD };
/** How far the reader's eye is from the middle of every model, in units. */
export const EYE = 9;

/**
 * Every route as dots, one for each 0.0162 of a radian, lifted off the ground in the middle by
 * a tenth of its length. A light runs along each from its first city to its second, all at the
 * same speed and each at its own time: `phase`, a share of the 6.25 seconds they all take.
 */
const WAYS = ROUTES.map(([from, to], k) => {
  const A = onEarth(from), B = onEarth(to), angle = apart(from, to);
  return { A, B, angle, dots: Math.max(8, Math.round(angle / 0.0162)), tail: Math.min(0.232, angle / 2), phase: (k * 0.618034) % 1 };
});
/** How far a light gets in one round, in radians: past the end of the longest route with all of its tail. */
const REACH = 2.19;
/** A point of a route, lifted off the ground in the middle. */
const way = ({ A, B, angle }: (typeof WAYS)[number], t: number): Vec3 => {
  const p = Math.sin((1 - t) * angle) / Math.sin(angle), q = Math.sin(t * angle) / Math.sin(angle), up = 1.012 + 0.0925 * angle * Math.sin(Math.PI * t);
  return [(A[0] * p + B[0] * q) * up, (A[1] * p + B[1] * q) * up, (A[2] * p + B[2] * q) * up];
};
/** The cities with a clock have a ring of dots round them; the others one dot, as close ones would run into each other. */
const SPOTS = (Object.keys(CITIES) as City[]).map((city) => ({ city, ring: 'zone' in CITIES[city] }));
const ROUTE_DOTS = WAYS.reduce((sum, w) => sum + w.dots, 0), CITY_DOTS = SPOTS.reduce((sum, c) => sum + (c.ring ? RING : 1), 0);

export { sunOver } from '../globe/sun';

/** Dot sizes on the lit and on the dark side. On paper shade is ink, on a dark sheet it is the lack of light. */
const SIZES = { paper: { land: [0.0073, 0.0101], sea: [0.0023, 0.0064] }, dark: { land: [0.0098, 0.0052], sea: [0.0039, 0.0018] } } as const;

export class Globe implements Formation {
  readonly n = land.n + ROUTE_DOTS + CITY_DOTS;
  lon = HOME.lon;
  lat = HOME.lat;
  sun: Vec3 = [0, 0, 1];
  /** 0: no night anywhere, as on the still. 1: the night as it is. */
  shade = 0;
  /** Dark sheet. */
  dark = false;
  /** How much of every route is drawn, 0–1, and the clock of the lights that run along them. */
  drawn = 1;
  time = 0;
  private at: Float32Array;
  private ground: Uint8Array;
  /** The size of every dot of a city. */
  private spot = new Float32Array(CITY_DOTS);

  constructor() {
    const bits = atob(land.bits), turn = Math.PI * (3 - Math.sqrt(5));
    this.at = new Float32Array(this.n * 3);
    this.ground = new Uint8Array(land.n);
    for (let i = 0; i < land.n; i += 1) {
      const y = 1 - (2 * i + 1) / land.n, r = Math.sqrt(1 - y * y), a = i * turn;
      this.at.set([Math.sin(a) * r, y, Math.cos(a) * r], i * 3);
      this.ground[i] = (bits.charCodeAt(i >> 3) >> (i & 7)) & 1;
    }
    let i = land.n;
    for (const w of WAYS) for (let k = 0; k < w.dots; k += 1, i += 1) this.at.set(way(w, (k + 0.5) / w.dots), i * 3);
    // A ring of dots round a city with a clock, and one in the middle of every city
    for (const { city, ring } of SPOTS) {
      const c = onEarth(city), east: Vec3 = [c[2], 0, -c[0]], l = Math.hypot(...east), e: Vec3 = [east[0] / l, 0, east[2] / l], north: Vec3 = [c[1] * e[2], c[2] * e[0] - c[0] * e[2], -c[1] * e[0]];
      for (let k = ring ? 0 : RING - 1; k < RING; k += 1, i += 1) {
        const a = (k / (RING - 1)) * TAU, r = k === RING - 1 ? 0 : 0.054;
        this.at.set([0, 1, 2].map((j) => (c[j] + (e[j] * Math.cos(a) + north[j] * Math.sin(a)) * r) * 1.014), i * 3);
        this.spot[i - land.n - ROUTE_DOTS] = k < RING - 1 ? 0.0086 : ring ? 0.021 : 0.013;
      }
    }
  }

  /** A point of the earth as the reader sees it. */
  turn(p: Vec3): Vec3 {
    const c = Math.cos(this.lon), s = Math.sin(this.lon), ct = Math.cos(this.lat), st = Math.sin(this.lat), z = p[2] * c + p[0] * s;
    return [p[0] * c - p[2] * s, p[1] * ct - z * st, p[1] * st + z * ct];
  }
  city(name: City): Vec3 {
    return this.turn(onEarth(name, 1.02));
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
    const run = this.time * 0.16;
    let i = land.n;
    for (const w of WAYS) {
      const head = ((run + w.phase) % 1) * REACH;
      for (let k = 0; k < w.dots; k += 1, i += 1) {
        const t = (k + 0.5) / w.dots, behind = (head - t * w.angle) / w.tail;
        hue[i] = 1;
        r[i] = (0.0078 + 0.0074 * (behind > 0 && behind < 1 ? 1 - behind : 0)) * smooth(0, 0.16, z[i] - edge * 0.6) * clamp((this.drawn * 1.02 - t) * 40);
      }
    }
    for (; i < n; i += 1) {
      hue[i] = 1;
      r[i] = this.spot[i - land.n - ROUTE_DOTS] * smooth(0, 0.16, z[i] - edge * 0.6);
    }
  }
}
