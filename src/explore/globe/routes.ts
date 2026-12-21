// The places I have been to on the earth, and the routes between them, as I listed them.
// The globe of the hub and the Earth page both draw from here. A city stands at its middle;
// Iceland, a country, at Reykjavík. `zone`: the two ends of the first route carry a clock.
export const CITIES = {
  zhuhai: { name: 'Zhuhai', at: [22.27, 113.58], zone: 'Asia/Shanghai' },
  victoria: { name: 'Victoria', at: [48.46, -123.31], zone: 'America/Vancouver' },
  calgary: { name: 'Calgary', at: [51.05, -114.07] },
  newyork: { name: 'New York', at: [40.71, -74.01] },
  iceland: { name: 'Iceland', at: [64.15, -21.94] },
  tokyo: { name: 'Tokyo', at: [35.68, 139.77] },
  nagoya: { name: 'Nagoya', at: [35.17, 136.91] },
  seoul: { name: 'Seoul', at: [37.57, 126.98] },
  osaka: { name: 'Osaka', at: [34.69, 135.5] },
  bangkok: { name: 'Bangkok', at: [13.76, 100.5] },
} as const satisfies Record<string, { name: string; at: readonly [number, number]; zone?: string }>;
export type City = keyof typeof CITIES;

/** Each from the first city to the second. */
export const ROUTES: readonly (readonly [City, City])[] = [
  ['zhuhai', 'victoria'],
  ['zhuhai', 'calgary'],
  ['calgary', 'newyork'],
  ['victoria', 'iceland'],
  ['victoria', 'tokyo'],
  ['zhuhai', 'nagoya'],
  ['zhuhai', 'seoul'],
  ['seoul', 'tokyo'],
  ['seoul', 'victoria'],
  ['osaka', 'zhuhai'],
  ['zhuhai', 'bangkok'],
];

/** The point of the earth in the middle of the view at first: the Bering Sea, with every city in sight. */
export const MIDDLE = { lat: 55, lon: 173 };

const RAD = Math.PI / 180;
/** A city on the unit sphere: y to the north pole, z to longitude 0. */
export const onEarth = (city: City, r = 1): [number, number, number] => {
  const [lat, lon] = CITIES[city].at;
  return [Math.cos(lat * RAD) * Math.sin(lon * RAD) * r, Math.sin(lat * RAD) * r, Math.cos(lat * RAD) * Math.cos(lon * RAD) * r];
};
/** The angle between two cities, the length of the shortest way between them on the unit sphere. */
export function apart(a: City, b: City) {
  const p = onEarth(a), q = onEarth(b);
  return Math.acos(Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]));
}
/** The mean radius of the earth, in kilometres. */
export const EARTH_KM = 6371;
