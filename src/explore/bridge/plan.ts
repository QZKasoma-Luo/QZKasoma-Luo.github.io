// The crossing as a long model. One unit is 20 metres for heights and widths; the
// stretches between the landmarks are shortened. `kilometre` turns a place on the
// model into the real distance along the route, measured on OpenStreetMap.
import { clamp, fbm, mix, ridge, smooth } from '../../scene/math';

export const END = 262;
const along: [number, number][] = [[-4, 0], [12, 0.5], [26, 1.234], [42, 1.925], [62, 7.405], [92, 8.399], [110, 16.872], [142, 18.021], [158, 22.4], [168, 22.86], [212, 28.94], [222, 29.15], [234, 29.8], [END, 41.8]];
const read = (table: [number, number][], v: number, from: 0 | 1) => {
  const to = from ? 0 : 1, n = table.length;
  if (v <= table[0][from]) return table[0][to];
  for (let i = 1; i < n; i += 1) if (v <= table[i][from]) return mix(table[i - 1][to], table[i][to], (v - table[i - 1][from]) / (table[i][from] - table[i - 1][from]));
  return table[n - 1][to];
};
export const kilometre = (x: number) => read(along, x, 0);
export const place = (km: number) => read(along, km, 1);

export interface Stop {
  id: string;
  x: number;
  /** Camera: yaw, pitch, height of the canvas in units, height of the target. */
  yaw: number;
  pitch: number;
  span: number;
  y: number;
  /** Where the dissolve beside the text ends, as a part of the width. */
  clear?: number;
}
export const STOPS: Stop[] = [
  { id: 'zhuhai', x: 9, yaw: -0.36, pitch: 0.22, span: 14, y: 3.2, clear: 0.5 },
  { id: 'jiuzhou', x: 32.4, yaw: -0.78, pitch: 0.12, span: 11.4, y: 3 },
  { id: 'jianghai', x: 67.8, yaw: -0.6, pitch: 0.13, span: 10.6, y: 2.9 },
  { id: 'qingzhou', x: 118, yaw: -0.96, pitch: 0.16, span: 14.8, y: 3.6 },
  { id: 'west', x: 161, yaw: -0.16, pitch: 0.3, span: 9.4, y: -0.6 },
  { id: 'tunnel', x: 190, yaw: 0.24, pitch: 0.1, span: 9, y: -1.5 },
  { id: 'east', x: 219, yaw: 0.3, pitch: 0.3, span: 9.6, y: -0.4 },
  { id: 'hongkong', x: 250, yaw: -0.36, pitch: 0.18, span: 14, y: 3.2 },
];
/** Where the cable-stayed bridges have their towers. */
export const TOWERS = { jiuzhou: [28.4, 39.6], jianghai: [65.5, 75, 84.5], qingzhou: [113, 131] } as const;
/** The two islands: centre, half length, half width. */
export const ISLES = [{ x: 163.5, z: -1.3, a: 10.4, b: 3.5 }, { x: 219.5, z: -1.3, a: 9.6, b: 3.3 }] as const;
/** Portals, and the stretch of tube between them. */
export const TUBE = { from: 166.4, to: 215.6, high: 0.57, wide: 1.9 };

/** Height of the road. */
const road: [number, number][] = [[-12, 0.62], [13, 0.62], [23, 1.75], [34, 2], [47, 1.45], [60, 1.6], [75, 1.95], [90, 1.6], [102, 1.5], [112, 2.3], [122, 2.55], [132, 2.3], [145, 1.35], [154.5, 0.52], [158.5, 0.5], [172, -3.2], [182, -3.72], [200, -3.72], [210, -3.2], [223.5, 0.5], [227.5, 0.52], [238, 1.4], [END + 20, 1.5]];
const slope = road.map((p, i) => {
  const a = road[i - 1] ?? p, b = road[i + 1] ?? p, l = (p[1] - a[1]) / (p[0] - a[0] || 1), r = (b[1] - p[1]) / (b[0] - p[0] || 1);
  return l * r <= 0 ? 0 : (2 * l * r) / (l + r);
});
export function deck(x: number) {
  if (x <= road[0][0]) return road[0][1];
  for (let i = 1; i < road.length; i += 1) if (x <= road[i][0]) {
    const [a, u] = road[i - 1], [b, v] = road[i], w = b - a, t = (x - a) / w, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * u + (t3 - 2 * t2 + t) * w * slope[i - 1] + (3 * t2 - 2 * t3) * v + (t3 - t2) * w * slope[i];
  }
  return road[road.length - 1][1];
}

/** The model is cut open along its front: behind the bridge, and through the near tube of the tunnel. */
export const cut = (x: number) => mix(2.7, 0.62, smooth(150.5, 155, x) * (1 - smooth(227.5, 232, x)));
/** 0 at the water line of an island, 1 on its plateau, below 0 outside. */
export const isle = (x: number, z: number) => Math.max(...ISLES.map((s) => {
  const p = 2.6, q = (Math.abs((x - s.x) / s.a) ** p + Math.abs((z - s.z) / s.b) ** p) ** (1 / p);
  return (1 - q) * s.b;
}));
/** Ground: sea bed, the port on the Zhuhai side, two islands, the hills behind the airport. */
export function ground(x: number, z: number, hills = false) {
  const bed = -1.75 - 0.35 * smooth(150, 190, x) * (1 - smooth(205, 232, x)) + (fbm(x * 0.13 + 4, z * 0.13 + 9, 2) - 0.5) * 0.7 * smooth(-16, -1, z);
  const shelf = (d: number, top: number) => mix(bed, top, smooth(-1.5, 0.12, d));
  let h = bed;
  h = Math.max(h, shelf(Math.min(16 - x, 2.2 - z + 1.2 * smooth(6, 16, x) * -1), 0.5));
  h = Math.max(h, shelf(isle(x, z), 0.46));
  // Hong Kong: the flat airport island, and Lantau rising behind it
  const coast = Math.min(x - 238 + fbm(z * 0.4, 3, 2) * 3, -z - 3.4 + fbm(x * 0.3, 8, 2) * 1.4);
  h = Math.max(h, shelf(coast, 0.4));
  return hills ? h + lantau(x, z) : h;
}
/** The hills, which get a finer mesh of their own. */
export function lantau(x: number, z: number) {
  const foot = smooth(0, 8, Math.min(x - 241, -z - 9.4) + (fbm(x * 0.3, z * 0.3, 2) - 0.5) * 3);
  if (foot <= 0) return 0;
  return foot * (0.5 + 5.2 * ridge(x * 0.085 + 4.2, z * 0.1 + 1.6, 5) * smooth(-7, -20, z) + 1.5 * fbm(x * 0.3, z * 0.3, 3));
}

export const clampX = (x: number) => clamp(x, STOPS[0].x - 6, END - 4);
