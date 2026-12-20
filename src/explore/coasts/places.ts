// The table: 64 by 43.2 kilometres of coast, drawn 20 units wide. Two windows of
// the same size, one round the mouth of the Pearl River, one round Victoria.
import route from '../bridge/route.json';

export const WIDE = 20;
export const DEEP = 13.5;
/** Kilometres to a unit, and units to a kilometre of height: heights are drawn four times too tall. */
export const KM = 64 / WIDE;
export const TALL = 1.25;
/** Underside of the slab. */
export const BASE = -1.15;
/** How deep the water slider goes, in metres. */
export const LOWEST = -250;

export type Coast = 'estuary' | 'salish';
const CENTRE: Record<Coast, [number, number]> = { estuary: [22.262, 113.765], salish: [48.535, -123.415] };
export const spot = (coast: Coast, lat: number, lon: number): [number, number] => {
  const [a, b] = CENTRE[coast];
  return [((lon - b) * 111.32 * Math.cos((a * Math.PI) / 180)) / KM, -((lat - a) * 111) / KM];
};

export interface Pin {
  id: string;
  coast: Coast;
  at: [number, number];
  /** One of the places in the résumé. */
  own?: boolean;
}
const pin = (id: string, coast: Coast, lat: number, lon: number, own = false): Pin => ({ id, coast, at: spot(coast, lat, lon), own });
export const PINS: Pin[] = [
  pin('zhuhai', 'estuary', 22.272, 113.567, true),
  pin('macao', 'estuary', 22.193, 113.544),
  pin('lantau', 'estuary', 22.249, 113.921),
  pin('victoria', 'salish', 48.4284, -123.3656),
  pin('uvic', 'salish', 48.4631, -123.3121, true),
  pin('sidney', 'salish', 48.6506, -123.3986, true),
];

/** The bridge, from the map. Its own plane is centred a little off the table's. */
const R = { lat: 22.28, lon: 113.77, kx: 111.32 * Math.cos((22.28 * Math.PI) / 180), ky: 110.75 };
export const ROUTE: [number, number][] = [];
for (let i = 0; i < route.line.length; i += 2) ROUTE.push(spot('estuary', R.lat - route.line[i + 1] / R.ky, R.lon + route.line[i] / R.kx));
/** Where the road runs in the tunnel, in kilometres along the route. */
export const TUNNEL = [22.86, 28.94] as const;

/** Ships, on lines drawn by hand through open water. Only an impression of the traffic. */
const lane = (coast: Coast, pace: number, ships: number, big: boolean, line: [number, number][]) => ({ coast, pace, ships, big, line: line.map(([lat, lon]) => spot(coast, lat, lon)) });
export const LANES = [
  lane('estuary', 0.2, 3, true, [[22.07, 113.772], [22.13, 113.776], [22.19, 113.79], [22.23, 113.805], [22.285, 113.815], [22.36, 113.8], [22.41, 113.765], [22.454, 113.74]]),
  lane('estuary', 0.34, 2, false, [[22.234, 113.612], [22.222, 113.67], [22.185, 113.79], [22.172, 113.85], [22.143, 113.9], [22.15, 113.97], [22.168, 114.06]]),
  lane('salish', 0.2, 3, true, [[48.344, -123.42], [48.37, -123.26], [48.42, -123.19], [48.5, -123.215], [48.62, -123.245], [48.68, -123.265], [48.71, -123.23], [48.727, -123.17]]),
  lane('salish', 0.28, 1, false, [[48.415, -123.394], [48.4, -123.398], [48.375, -123.4], [48.344, -123.41]]),
  lane('salish', 0.24, 1, false, [[48.691, -123.404], [48.7065, -123.367], [48.727, -123.351]]),
];
