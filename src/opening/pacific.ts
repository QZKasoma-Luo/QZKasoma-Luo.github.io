// What lies behind the opening: the Pacific in dots, and the great circle from Zhuhai to Victoria.
// Both are worked out while the site is built, from the land points of the globe on /explore/.
//
// The unit is the one of Opening.astro: 100 of them are the width of the stage. The origin is the
// middle between the two cities, on the latitude of Zhuhai.
import land from '../explore/globe/land.json';

/** Latitude and longitude. Longitudes run on to the east past 180. */
type Place = [number, number];
const ZHUHAI: Place = [22.3, 113.6], VICTORIA: Place = [48.4, 236.6];
/** How far that is in kilometres (WGS 84), to the nearest ten. */
const KILOMETRES = 10350;

const RAD = Math.PI / 180, MIDDLE = (ZHUHAI[1] + VICTORIA[1]) / 2;
/** Units to a degree of longitude and of latitude: shapes are right at 40° north. */
const WIDE = 0.626, HIGH = WIDE / Math.cos(40 * RAD);
const at = ([lat, lon]: Place): Place => [(lon - MIDDLE) * WIDE, (ZHUHAI[0] - lat) * HIGH];

/** The globe keeps one bit for each point of a spiral from pole to pole. The nearest one answers. */
const bits = Buffer.from(land.bits, 'base64'), TURN = Math.PI * (3 - Math.sqrt(5)), REACH = 320;
function isLand([lat, lon]: Place) {
  const y = Math.sin(lat * RAD), r = Math.cos(lat * RAD), x = Math.sin(lon * RAD) * r, z = Math.cos(lon * RAD) * r;
  const here = Math.round(((1 - y) * land.n - 1) / 2);
  let best = -2, nearest = 0;
  for (let i = Math.max(0, here - REACH); i < Math.min(land.n, here + REACH); i += 1) {
    const h = 1 - (2 * i + 1) / land.n, s = Math.sqrt(1 - h * h), near = x * Math.sin(i * TURN) * s + y * h + z * Math.cos(i * TURN) * s;
    if (near > best) [best, nearest] = [near, i];
  }
  return ((bits[nearest >> 3] >> (nearest & 7)) & 1) === 1;
}

/** The dots stand in a grid. A row is drawn as dashes, so a stretch of land is one short line. */
export const CELL = 1.16;
const COLUMNS = [-62, 61], ROWS = [-39, 52];
function rows() {
  let path = '';
  for (let row = ROWS[0]; row <= ROWS[1]; row += 1) {
    let from: number | null = null, end: number | null = null;
    for (let column = COLUMNS[0]; column <= COLUMNS[1] + 1; column += 1) {
      const dot = column <= COLUMNS[1] && isLand([ZHUHAI[0] - (row * CELL) / HIGH, MIDDLE + (column * CELL) / WIDE]);
      if (dot) from ??= column;
      else if (from !== null) {
        path += `${end === null ? `M${from} ${row}` : `m${from - end} 0`}h${column - from}`;
        end = column;
        from = null;
      }
    }
  }
  return path;
}

/** The shortest way over the globe: the place after a part of it, from 0 to 1. */
const ball = ([lat, lon]: Place) => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
const A = ball(ZHUHAI), B = ball(VICTORIA), APART = Math.acos(A[0] * B[0] + A[1] * B[1] + A[2] * B[2]);
function along(part: number): Place {
  const a = Math.sin((1 - part) * APART) / Math.sin(APART), b = Math.sin(part * APART) / Math.sin(APART);
  const [x, y, z] = A.map((v, k) => v * a + B[k] * b), lon = Math.atan2(y, x) / RAD;
  return [Math.asin(z) / RAD, lon < 0 ? lon + 360 : lon];
}

/** The same way on the flat map: a few points of it, and a smooth curve through them. */
function way(steps = 9) {
  // One more point before and behind, for the direction at both ends.
  const points = Array.from({ length: steps + 3 }, (_, i) => at(along((i - 1) / steps)));
  const write = (x: number, y: number) => `${x.toFixed(2)} ${y.toFixed(2)}`;
  let path = `M${write(...points[1])}`;
  for (let i = 1; i <= steps; i += 1) {
    const [p, q, r, s] = points.slice(i - 1, i + 3);
    path += `C${write(q[0] + (r[0] - p[0]) / 6, q[1] + (r[1] - p[1]) / 6)} ${write(r[0] - (s[0] - q[0]) / 6, r[1] - (s[1] - q[1]) / 6)} ${write(...r)}`;
  }
  return path;
}

/** How the crossing speeds up and slows down, as the numbers of a CSS cubic-bezier(). */
export const SAIL = [0.6, 0, 0.18, 1];
function eased(time: number) {
  const [x1, y1, x2, y2] = SAIL, curve = (a: number, b: number, t: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3;
  let low = 0, high = 1;
  for (let i = 0; i < 40; i += 1) {
    const t = (low + high) / 2;
    if (curve(x1, x2, t) < time) low = t;
    else high = t;
  }
  return curve(y1, y2, (low + high) / 2);
}
/** What part of the way over the globe lies behind the head of the line in every frame. The line
    grows by its length on the flat map, so that is what tells. */
export const FRAMES = 51;
function parts(fine = 4000) {
  const places = Array.from({ length: fine + 1 }, (_, i) => along(i / fine)), run = [0];
  places.map(at).forEach(([x, y], i, all) => i && run.push(run[i - 1] + Math.hypot(x - all[i - 1][0], y - all[i - 1][1])));
  return Array.from({ length: FRAMES + 1 }, (_, i) => {
    const far = eased(i / FRAMES) * run[fine], here = run.findIndex((v) => v >= far - 1e-9);
    return (here < 0 ? fine : here) / fine;
  });
}

/** Crosses where every 30th meridian meets every 20th parallel. */
const MERIDIANS = [120, 150, 180, 210, 240];
const crosses = () =>
  MERIDIANS.flatMap((lon) =>
    [-20, 0, 20, 40, 60].map((lat) => {
      const [x, y] = at([lat, lon]);
      return `M${(x - 0.45).toFixed(2)} ${y.toFixed(2)}h.9m-.45-.45v.9`;
    }),
  ).join('');

export const CROSSES = crosses();
/** The scale under the map: where it starts, its small and its large steps, and what stands on it. */
export const SCALE = { from: (70 - MIDDLE) * WIDE, small: 2 * WIDE, large: 10 * WIDE };
export const LONGITUDES = MERIDIANS.map((lon) => ({ x: (lon - MIDDLE) * WIDE, name: lon === 180 ? '180°' : lon < 180 ? `${lon}°E` : `${360 - lon}°W` }));
export const DOTS = rows();
export const WAY = way();
const PARTS = parts();
/** What the counter reads in every frame: the kilometres so far. */
export const READINGS = PARTS.map((part) => String(Math.round(part * KILOMETRES)).padStart(5, '0').replace(/(?=...$)/, ','));
/** What part of its way the hand on the scale has gone to stay right under it, for a CSS linear(). */
export const HAND = PARTS.map((part) => Number(((along(part)[1] - ZHUHAI[1]) / (VICTORIA[1] - ZHUHAI[1])).toFixed(3)));
/** The two ends of it, as left and top in units. */
export const FROM = at(ZHUHAI), TO = at(VICTORIA);
