// The far shore: Zhuhai, where the production dashboard was built. Four things
// the city is known by, drawn to look right next to each other rather than to
// scale: the sail towers of the bridge, the two shells of the Grand Theatre on
// their island, the Fisher Girl on her rock, and the towers on Lovers' Road.
import { Draft, INK, MAT } from '../draft';
import { TAU, apply, clamp, fbm, mix, noise, pose, random, smooth } from '../math';
import type { Vec3 } from '../math';

/** Its place across the water. Inside, +z looks back at the camera that comes to see it. */
export const FAR = { x: 8.8, z: -35.5, turn: -0.36 };
const placed = pose(FAR.x, 0, FAR.z, FAR.turn);
/** A point of the far shore in the coordinates of the whole model. */
export const across = (p: Vec3): Vec3 => apply(placed, p);

const here = (part: (d: Draft) => void) => (d: Draft) => void d.at(FAR.x, 0, FAR.z, { ry: FAR.turn }, () => part(d));

const GROUND = 0.16, STEP = 0.21;
const SUN = { x: 1.6, z: -0.9, r: 2.0, turn: -0.58 };
const MOON = { x: 4.2, z: 0.75, r: 1.24, turn: -0.42 };
/** How far up its own radius a shell sits. Both are cut off well below the middle. */
const SEAT = 0.42;
/** The top of the larger shell: the page pins its note here, and the sun comes up behind it. */
export const CROWN = across([SUN.x, GROUND + SUN.r * (1 + SEAT) + 0.06, SUN.z]);

// ---- The bridge -------------------------------------------------------------

/** Plan of the deck, from open water to the shore behind the theatre. */
const ROUTE: [number, number][] = [[-46, 13.4], [-31, 9.6], [-18, 6.1], [-9.6, 2.4], [-4.1, -1.6], [-1.5, -3.7], [3.2, -7.8], [7.4, -12.6], [9.4, -17.4], [10, -20]];

const line = (() => {
  const points: Vec3[] = [], far: number[] = [0];
  const curve = (a: number, b: number, c: number, e: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * b - a - 3 * c + e) * t ** 3);
  for (let i = 1; i < ROUTE.length - 2; i += 1) for (let k = 0; k < 24; k += 1) {
    const [a, b, c, e] = [ROUTE[i - 1], ROUTE[i], ROUTE[i + 1], ROUTE[i + 2]];
    points.push([curve(a[0], b[0], c[0], e[0], k / 24), 0, curve(a[1], b[1], c[1], e[1], k / 24)]);
  }
  for (let i = 1; i < points.length; i += 1) far.push(far[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][2] - points[i - 1][2]));
  return { points, far, total: far[far.length - 1] };
})();

/** Where the two sail towers stand, measured along the deck. */
const TOWERS = [-4.1, -1.5].map((x) => line.far[line.points.findIndex((p) => p[0] >= x)]);
const MIDDLE = (TOWERS[0] + TOWERS[1]) / 2;
const deckY = (s: number) => 0.62 + 0.62 * smooth(13, 1.5, Math.abs(s - MIDDLE)) - 0.3 * smooth(MIDDLE + 7, line.total, s);

/** A point on the deck and the direction the road runs there. */
function road(s: number): { at: Vec3; ry: number } {
  const v = clamp(s, 0, line.total);
  let i = 1;
  while (i < line.far.length - 1 && line.far[i] < v) i += 1;
  const a = line.points[i - 1], b = line.points[i], t = (v - line.far[i - 1]) / (line.far[i] - line.far[i - 1] || 1);
  return { at: [mix(a[0], b[0], t), deckY(v), mix(a[2], b[2], t)], ry: Math.atan2(-(b[2] - a[2]), b[0] - a[0]) };
}

/** Length of the road in the model, and points on it, for the buses that cross it. */
export const ROAD = line.total;
export const onRoad = (s: number): Vec3 => {
  const { at } = road(s);
  return across([at[0], at[1] + 0.085, at[2]]);
};

/** A straight mast and a bowed blade, tied together like a sail to its spar. */
function sail(d: Draft, deck: number, side: number) {
  const H = 3.5, foot = 0.42, knee = 0.68, head = H - 0.14, belly = 0.36;
  const bow = (y: number) => side * belly * Math.sin(Math.PI * clamp((y - foot) / (head - foot)) ** 0.86) ** 0.82;
  d.box(0, 0.04, 0, 0.92, 0.14, 0.62, INK.yellow, { mat: MAT.signal });
  d.prism([[-0.085, 0.08], [0.085, 0.08], [0.062, H], [-0.04, H + 0.05], [-0.07, H]], -0.1, 0.1, INK.snow);
  const n = 18;
  for (let i = 0; i < n; i += 1) {
    const a = mix(foot, head, i / n), b = mix(foot, head, (i + 1) / n), A = bow(a), B = bow(b), w = 0.045;
    for (const z of [-0.07, 0.07]) d.quad([A - w, a, z], [A + w, a, z], [B + w, b, z], [B - w, b, z], INK.white);
    for (const e of [-w, w]) {
      d.quad([A + e, a, -0.07], [A + e, a, 0.07], [B + e, b, 0.07], [B + e, b, -0.07], INK.white);
      d.line([A + e, a, 0.07], [B + e, b, 0.07], INK.ink, 0.7);
    }
  }
  // Below the deck the two legs run into one foot.
  d.prism([[-0.085, 0.08], [0.085, 0.08], [side > 0 ? 0.2 : 0.06, knee], [side > 0 ? -0.06 : -0.2, knee]], -0.095, 0.095, INK.white);
  for (let y = deck + 0.24; y + 0.2 < head; y += 0.17) d.box(bow(y) / 2, y, 0, Math.abs(bow(y)), 0.028, 0.06, INK.fog, { edge: false }).line([0, y, 0.04], [bow(y), y, 0.04], INK.ink, 0.6);
  // Stays, parallel as on the real bridge, fixed along the middle of the road
  for (let k = 0; k < 8; k += 1) {
    const y = deck + 0.62 + k * 0.212, reach = 0.44 + k * 0.17;
    for (const s of [-1, 1]) d.line([s === side ? bow(y) : s * 0.06, y, 0], [s * reach, deck + 0.02, 0], INK.ink, 0.72);
  }
}

export const bridge = here((d) => {
  const step = 0.24, n = Math.floor(line.total / step);
  const half = 0.2, rows = Array.from({ length: n + 1 }, (_, i) => {
    const { at, ry } = road(i * step), c = Math.cos(ry), s = Math.sin(ry);
    return ([[half, 0], [half * 0.5, -0.11], [-half * 0.5, -0.11], [-half, 0], [-half, 0.05], [half, 0.05]] as const).map(([o, y]): Vec3 => [at[0] + s * o, at[1] + y, at[2] + c * o]);
  });
  for (let i = 0; i < n; i += 1) {
    const a = rows[i], b = rows[i + 1];
    for (const [p, q, tint] of [[0, 1, INK.fog], [1, 2, INK.silver], [2, 3, INK.fog], [3, 0, INK.grey], [3, 4, INK.white], [0, 5, INK.white]]) d.quad(a[p], b[p], b[q], a[q], tint);
    for (const p of [0, 1, 5]) d.line(a[p], b[p], INK.ink, 0.62);
  }
  // Piers flare out to meet the girder and stand on fendered pile caps.
  const pier = (s: number) => {
    const { at, ry } = road(s), h = at[1] - 0.1;
    d.at(at[0], 0, at[2], { ry }, () => {
      d.prism([[-0.075, 0.05], [0.075, 0.05], [0.075, h - 0.2], [0.17, h], [-0.17, h], [-0.075, h - 0.2]], -0.085, 0.085, INK.white);
      d.box(0, 0.03, 0, 0.42, 0.1, 0.34, INK.yellow, { mat: MAT.signal });
    });
  };
  for (let s = TOWERS[0] - 1.9; s > 0; s -= 1.26) pier(s);
  for (let s = TOWERS[1] + 1.9; s < line.total - 0.6; s += 1.26) pier(s);
  TOWERS.forEach((s, i) => {
    const { at, ry } = road(s);
    d.at(at[0], 0, at[2], { ry }, () => sail(d, at[1], i ? 1 : -1));
  });
  // Lamps: dark by day, lit at night
  for (let s = 0.5; s < line.total; s += 0.84) {
    const { at, ry } = road(s);
    d.at(at[0], at[1], at[2], { ry }, () => {
      d.line([0, 0.05, -0.17], [0, 0.33, -0.17], INK.ink, 0.62).line([0, 0.33, -0.17], [0, 0.35, -0.05], INK.ink, 0.62);
      d.box(0, 0.345, -0.06, 0.035, 0.016, 0.07, INK.glass, { mat: MAT.glass, edge: false });
    });
  }
});

// ---- The theatre ------------------------------------------------------------

/**
 * One shell: two domed leaves standing on edge with a glazed gap between them.
 * Ribs fan out from the foot and the growth lines follow the rim.
 */
function shell(d: Draft, R: number) {
  const gap = R * 0.3, bulge = R * 0.26, lean = 0.07, root = R * 0.18, n = 36, m = 10;
  const edge = Math.atan2(R * Math.sqrt(1 - SEAT * SEAT), root) - 1e-4;
  const leaf = (face: number) => Array.from({ length: m + 1 }, (_, k) => Array.from({ length: n + 1 }, (_, i): Vec3 => {
    const a = mix(-edge, edge, i / n), c = Math.cos(a), seat = SEAT * R + root;
    const from = root / c, to = seat * c + Math.sqrt(seat * seat * c * c + R * R - seat * seat);
    const s = mix(from, to, (k / m) ** 0.92), x = Math.sin(a) * s, y = c * s - root;
    const dome = Math.max(0, 1 - (x * x + (y - SEAT * R) ** 2) / (R * R));
    return [x, Math.max(y, 0), face * (gap / 2 + bulge * dome + y * lean)];
  }));
  for (const face of [1, -1]) {
    const rows = leaf(face), rim = rows[m];
    d.net(rows, INK.snow);
    for (let i = 2; i < n - 1; i += 2) d.path(rows.map((r) => r[i]), INK.ink, i % 4 ? 0.26 : 0.42);
    for (let k = 2; k < m; k += 2) d.path(rows[k], INK.ink, 0.2);
    d.path(rim, INK.ink, 0.85);
    // Edge of the shell, and the truss that stiffens it on the inside
    const inner = rim.map(([x, y, z]): Vec3 => {
      const l = Math.hypot(x, y - SEAT * R) || 1;
      return [x - (x / l) * R * 0.035, Math.max(0, y - ((y - SEAT * R) / l) * R * 0.035), z - face * R * 0.045];
    });
    for (let i = 0; i < n; i += 1) d.quad(rim[i], rim[i + 1], inner[i + 1], inner[i], INK.fog);
    d.path(inner, INK.ink, 0.45);
    const brace = rows[m - 1].map(([x, y, z]): Vec3 => [x, y, z - face * 0.012]);
    for (let i = 1; i < n; i += 1) d.line(i % 2 ? inner[i] : brace[i], i % 2 ? brace[i + 1] : inner[i + 1], INK.ink, 0.34);
  }
  // Glazing arches over the halls between the leaves: dark by day, lit at night.
  const r = R * 0.91, half = Math.acos(clamp((-SEAT * R) / r, -1, 1));
  const arch = (z: number) => Array.from({ length: 25 }, (_, i): Vec3 => {
    const a = mix(-half, half, i / 24), y = SEAT * R + Math.cos(a) * r;
    return [Math.sin(a) * r, Math.max(0, y), z + Math.sign(z) * y * lean];
  });
  const front = arch(gap / 2), back = arch(-gap / 2);
  d.net([front, back], INK.glass, { mat: MAT.glass });
  for (let i = 1; i < 24; i += 1) d.line(front[i], back[i], INK.silver, 0.6);
}

const oval = (x: number, z: number, a: number, b: number, n = 36, rough = 0): [number, number][] => Array.from({ length: n }, (_, i) => {
  const t = (TAU * i) / n, k = 1 + rough * (noise(Math.cos(t) * 2.1 + x + 9, Math.sin(t) * 2.1 + z + 40) - 0.5);
  return [x + Math.cos(t) * a * k, z - Math.sin(t) * b * k];
});

function palm(d: Draft, x: number, y: number, z: number, h: number, turn: number) {
  const lean = 0.05 * Math.sin(turn * 3), top: Vec3 = [x + lean, y + h, z];
  d.rod([x, y - 0.03, z], top, 0.011, INK.steel, { n: 4 });
  for (let i = 0; i < 8; i += 1) {
    const a = turn + (TAU * i) / 8, l = h * 0.46, c = Math.cos(a), s = Math.sin(a), w = 0.026;
    const mid: Vec3 = [top[0] + c * l * 0.55, top[1] + h * 0.1, top[2] + s * l * 0.55], tip: Vec3 = [top[0] + c * l, top[1] - h * 0.13, top[2] + s * l];
    d.tri(top, [mid[0] - s * w, mid[1], mid[2] + c * w], [mid[0] + s * w, mid[1], mid[2] - c * w], INK.grey);
    d.tri(tip, [mid[0] - s * w, mid[1], mid[2] + c * w], [mid[0] + s * w, mid[1], mid[2] - c * w], INK.grey);
  }
}

/** A weathered boulder, flat underneath. */
function boulder(d: Draft, x: number, y: number, z: number, w: number, h: number, seed: number, tint: number) {
  const n = 18, m = 8;
  const rows = Array.from({ length: m + 1 }, (_, k) => Array.from({ length: n }, (_, i): Vec3 => {
    const a = (TAU * i) / n, t = k / m, up = Math.sin((t * Math.PI) / 2) ** 0.8, out = Math.cos((t * Math.PI) / 2) ** 0.52;
    const rough = 0.86 + 0.4 * (fbm(Math.cos(a) * 1.3 + seed, Math.sin(a) * 1.3 + t * 1.6 + seed, 3) - 0.35);
    return [x + Math.cos(a) * w * out * rough, y + h * up * (0.9 + 0.12 * Math.cos(a + seed)), z + Math.sin(a) * w * 0.8 * out * rough];
  }));
  d.net(rows, tint, { round: true });
  return rows;
}

/** A block of granite standing in the sea: steep sides, a tilted top, flat facets. */
function crag(d: Draft, x: number, z: number, w: number, h: number, seed: number) {
  const n = 13, at = (k: number, i: number): Vec3 => {
    const a = (TAU * (i % n)) / n + 0.35 * (noise(i % n, seed) - 0.5), t = [-0.3, 0.06, 0.42, 0.8, 1][k], r = [1.06, 1.02, 0.97, 0.8, 0.42][k];
    const bite = 0.8 + 0.42 * noise(Math.cos(a) * 1.7 + seed, Math.sin(a) * 1.7 + k * 0.55 + seed);
    const tilt = 1 - 0.14 * Math.cos(a) * smooth(0.3, 1, t);
    return [x + Math.cos(a) * w * r * bite, h * t * tilt, z + Math.sin(a) * w * 0.82 * r * bite];
  };
  const peak: Vec3 = [x, h * 1.01, z];
  for (let k = 0; k < 4; k += 1) for (let i = 0; i < n; i += 1) {
    const tint = noise(i * 1.7, k * 2.3 + seed) > 0.5 ? INK.silver : INK.fog;
    d.tri(at(k, i), at(k, i + 1), at(k + 1, i + 1), tint).tri(at(k, i), at(k + 1, i + 1), at(k + 1, i), tint);
    if (noise(i * 2.9 + 4, k + seed) > 0.44) d.line(at(k, i), at(k + 1, i), INK.ink, 0.5);
  }
  for (let i = 0; i < n; i += 1) d.tri(at(4, i), at(4, i + 1), peak, INK.fog);
}

export const theatre = here((d) => {
  const r = random(1990);
  // Island, armoured with stone
  const coast = oval(2.75, -0.35, 4.75, 2.35, 48, 0.1);
  d.slab(coast, -0.5, GROUND - 0.05, INK.fog, { side: INK.silver });
  coast.forEach(([x, z], i) => {
    for (let k = 0; k < 2; k += 1) {
      const [u, v] = coast[(i + 1) % coast.length], t = r();
      boulder(d, mix(x, u, t), -0.06 - k * 0.05, mix(z, v, t) + k * 0.04, 0.07 + r() * 0.09, 0.1 + r() * 0.1, i + k * 7, r() > 0.5 ? INK.silver : INK.grey);
    }
  });
  d.slab(oval(2.7, -0.4, 4.1, 1.85), GROUND - 0.05, GROUND, INK.white);
  d.slab(oval(2.75, -0.35, 3.35, 1.42), GROUND, STEP, INK.snow);
  for (const { x, z, r: size, turn } of [SUN, MOON]) d.at(x, GROUND, z, { ry: turn }, () => shell(d, size));
  // Entrance: a dark wedge that runs in under the larger shell
  d.at(SUN.x + 0.15, GROUND, SUN.z + 1.32, { ry: SUN.turn + 0.1 }, () => {
    d.prism([[-0.78, 0], [0.78, 0], [0.3, 0.34], [-0.52, 0.34]], -0.5, 0.02, INK.glass, { mat: MAT.glass });
    d.box(-0.1, 0.36, -0.24, 1.0, 0.03, 0.62, INK.snow);
  });
  // Terraced pavilions on the seaward end
  for (const [x, z, a, floors] of [[-1.05, 0.42, 0.62, 3], [-0.05, 1.1, 0.46, 2]]) {
    for (let k = 0; k < floors; k += 1) {
      const q = 1 - k * 0.17, y = GROUND + k * 0.125, at = x + k * 0.05;
      d.slab(oval(at, z, a * q * 0.93, a * 0.5 * q * 0.93, 24), y, y + 0.08, INK.glass, { mat: MAT.glass, edge: false });
      d.slab(oval(at, z, a * q, a * 0.5 * q, 24), y + 0.08, y + 0.125, INK.snow);
    }
  }
  for (const [x, z] of [[-1.7, -0.2], [-0.35, 1.6], [0.5, 1.72], [1.35, 1.78], [2.3, 1.8], [3.1, 1.74], [3.85, 1.66], [5.6, 1.1], [6.15, 0.7], [6.6, 0.1], [-1.2, 1.15]]) palm(d, x, GROUND - 0.02, z, 0.4 + r() * 0.16, r() * 6);
});

// ---- The Fisher Girl --------------------------------------------------------

/** Her rock stands clear of the island, nearer to the camera. */
export const GIRL = { x: -4.05, z: 12.4, s: 1.34 };

export const fisher = here((d) => {
  const { x, z, s } = GIRL, top = 0.56;
  crag(d, x + 0.08, z, 0.78, top, 23);
  crag(d, x + 1.12, z + 0.2, 0.24, 0.14, 4);
  crag(d, x + 1.5, z - 0.45, 0.13, 0.07, 9);
  d.at(x - 0.05, top - 0.02, z, { ry: 0.18, s }, () => {
    // Ankles to neck: [height, centre, half width, half depth]. She leans, hip to one side.
    const body: [number, number, number, number][] = [
      [0, 0.086, 0.146, 0.1], [0.025, 0.083, 0.138, 0.096], [0.09, 0.062, 0.112, 0.085], [0.2, 0.038, 0.094, 0.076], [0.32, 0.014, 0.086, 0.073],
      [0.42, -0.012, 0.088, 0.074], [0.48, -0.004, 0.073, 0.064], [0.535, 0.014, 0.05, 0.046], [0.585, 0.014, 0.056, 0.052], [0.63, 0.01, 0.063, 0.056],
      [0.672, 0.006, 0.06, 0.042], [0.7, 0.004, 0.03, 0.028], [0.725, 0.003, 0.02, 0.02], [0.745, 0.003, 0.02, 0.02],
    ];
    const n = 16, ring = ([y, c, a, b]: [number, number, number, number], fold: number) => Array.from({ length: n }, (_, i): Vec3 => {
      const t = (TAU * i) / n, k = 1 + fold * Math.cos(t * 5 + y * 4);
      return [c + Math.cos(t) * a * k, y, Math.sin(t) * b * k];
    });
    const rows = body.map((b) => ring(b, 0.1 * smooth(0.46, 0.05, b[0])));
    d.net(rows, INK.white, { round: true });
    // Folds of the skirt, the net at her hip, the shoulder line
    for (const i of [2, 4, 6]) d.path(rows.slice(0, 6).map((row) => row[i]), INK.ink, 0.5);
    for (const k of [5, 7, 10]) d.path(rows[k], INK.ink, 0.5, true);
    for (let i = 0; i < 7; i += 1) d.line(rows[6][i], rows[4][(i + 2) % n], INK.ink, 0.4).line(rows[6][i + 1], rows[4][i], INK.ink, 0.4);
    d.net([[0, 0.742], [0.02, 0.75], [0.038, 0.772], [0.041, 0.795], [0.03, 0.82], [0, 0.832]].map(([q, y]) => Array.from({ length: 12 }, (_, i): Vec3 => [0.004 + Math.cos((TAU * i) / 12) * q, y, 0.006 + Math.sin((TAU * i) / 12) * q])), INK.white, { round: true });
    d.net([[0, 0.818], [0.02, 0.822], [0.022, 0.84], [0, 0.855]].map(([q, y]) => Array.from({ length: 8 }, (_, i): Vec3 => [0.004 + Math.cos((TAU * i) / 8) * q, y, -0.02 + Math.sin((TAU * i) / 8) * q])), INK.fog, { round: true });
    // Both arms up, framing her head, and the pearl she holds to the sea
    for (const q of [-1, 1]) {
      const arm: Vec3[] = [[q * 0.052, 0.672, 0], [q * 0.088, 0.73, 0.004], [q * 0.104, 0.79, 0.006], [q * 0.08, 0.85, 0.008], [q * 0.034, 0.908, 0.01], [q * 0.02, 0.945, 0.01]];
      arm.slice(1).forEach((p, i) => d.rod(arm[i], p, 0.019 - i * 0.002, INK.white, { n: 8 }));
      d.path(arm, INK.ink, 0.4);
    }
    d.tube([[-0.07, 0.6, 0.02], [-0.118, 0.53, 0.03], [-0.122, 0.45, 0.03], [-0.085, 0.4, 0.03]], 0.014, INK.white, { n: 6 });
    d.net(Array.from({ length: 7 }, (_, k) => Array.from({ length: 12 }, (_, i): Vec3 => {
      const b = (Math.PI * k) / 6, a = (TAU * i) / 12, q = 0.036;
      return [Math.sin(b) * Math.cos(a) * q, 0.975 - Math.cos(b) * q, 0.01 + Math.sin(b) * Math.sin(a) * q];
    })), INK.yellow, { round: true, mat: MAT.signal });
  });
});

// ---- Lovers' Road -----------------------------------------------------------

export const city = here((d) => {
  const r = random(1980);
  // Sea wall, balustrade and palms along the road
  const wall: [number, number][] = [[0.2, -17.2], [3.5, -16.5], [7, -16.1], [10.5, -15.2], [14, -13.6], [18, -12.4], [23, -12.5], [27.5, -13.7], [31, -15.8], [33.4, -18.8], [34.2, -22.5], [32, -29], [10, -26], [-1, -22]];
  d.slab(wall, -0.4, 0.17, INK.white, { side: INK.fog });
  for (let i = 0; i < 9; i += 1) {
    const [a, b] = [wall[i], wall[i + 1]], n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3);
    d.rail([[a[0], 0.17, a[1] - 0.05], [b[0], 0.17, b[1] - 0.05]], 0.1, 0.3, INK.white);
    for (let k = 0; k < n; k += 3) palm(d, mix(a[0], b[0], (k + 0.5) / n), 0.17, mix(a[1], b[1], (k + 0.5) / n) - 0.42, 0.44 + r() * 0.12, r() * 6);
  }
  // Apartment towers: stacked floors, a few rooms lit
  const block = (x: number, z: number, w: number, h: number, deep: number, tint: number) => {
    const base = 0.17, turn = (r() - 0.5) * 0.3;
    d.at(x, base, z, { ry: turn }, () => {
      d.box(0, h / 2, 0, w, h, deep, tint);
      for (let y = 0.2; y < h - 0.04; y += 0.145) d.line([-w / 2, y, deep / 2], [w / 2, y, deep / 2], INK.ink, 0.22);
      const bays = Math.max(2, Math.round(w / 0.13));
      for (let i = 0; i < bays; i += 1) for (let y = 0.2; y < h - 0.14; y += 0.145) {
        if (r() < 0.42) d.box(((i + 0.5) / bays - 0.5) * w, y + 0.07, deep / 2 + 0.004, (w / bays) * 0.56, 0.062, 0.008, INK.glass, { mat: MAT.glass, edge: false });
      }
      d.box(0, h + 0.04, 0, w * 0.5, 0.08, deep * 0.5, INK.fog);
      if (h > 2.3) d.line([0, h + 0.08, 0], [0, h + 0.42, 0], INK.ink, 0.7);
    });
  };
  for (let x = 0.5; x < 29; ) {
    const w = 0.3 + r() * 0.26, tall = 0.5 + 0.5 * Math.sin(x * 0.72 + 0.9), h = (0.75 + tall * 1.15 + r() * 0.85) * mix(0.4, 1, smooth(30, 21, x));
    block(x, -18.2 - r() * 1.5, w, h, 0.3 + r() * 0.14, r() > 0.6 ? INK.snow : r() > 0.4 ? INK.white : INK.fog);
    x += w + 0.1 + r() * 0.34;
  }
});
