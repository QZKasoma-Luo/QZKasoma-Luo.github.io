// The globe of Earth Online in numbers: how large it is, where every place stands on it and
// the line of every route. In the frame of the earth, as in ../globe/routes.ts: y to the north
// pole, z to longitude 0 on the equator.
import type { Vec3 } from '../../scene/math';
import { CITIES, EARTH_KM, MIDDLE, ROUTES, apart, onEarth } from '../globe/routes';
import type { City } from '../globe/routes';

/** Radius of the earth, in units. */
export const R = 5;
/** How high the head of a marker stands over the ground. Every route starts and ends there. */
export const MAST = 0.2;
/** How much a route rises in its middle for every radian of its length. */
const RISE = 0.42;

const RAD = Math.PI / 180;
/** Where the camera looks from at first: over the middle of every place. */
export const HOME = { yaw: MIDDLE.lon * RAD, pitch: MIDDLE.lat * RAD };

/** Every place, and the way up from the ground there. */
export const PLACES = (Object.keys(CITIES) as City[]).map((city) => ({ city, up: onEarth(city) }));

export interface Route {
  from: City;
  to: City;
  /** Its length over the earth, in kilometres. */
  km: number;
  /** The same in radians. */
  angle: number;
  /** Points along it, the first over `from`. */
  line: Vec3[];
  /** Where to look from to see all of it: over the middle of the ground it crosses. */
  view: { yaw: number; pitch: number };
}
/** The shortest way between the two ends over the earth, lifted off it in the middle. */
export const WAYS: Route[] = ROUTES.map(([from, to]) => {
  const A = onEarth(from), B = onEarth(to), angle = apart(from, to), n = Math.max(16, Math.round(angle * 90));
  const line = Array.from({ length: n + 1 }, (_, i): Vec3 => {
    const t = i / n, p = Math.sin((1 - t) * angle) / Math.sin(angle), q = Math.sin(t * angle) / Math.sin(angle), r = R + MAST + RISE * angle * Math.sin(Math.PI * t);
    return [(A[0] * p + B[0] * q) * r, (A[1] * p + B[1] * q) * r, (A[2] * p + B[2] * q) * r];
  });
  const m = [A[0] + B[0], A[1] + B[1], A[2] + B[2]], l = Math.hypot(m[0], m[1], m[2]);
  return { from, to, km: Math.round(angle * EARTH_KM), angle, line, view: { yaw: Math.atan2(m[0], m[2]), pitch: Math.asin(m[1] / l) } };
});
