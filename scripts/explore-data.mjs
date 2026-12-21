#!/usr/bin/env node
/**
 * Turns public map data into the small files the Explore pages draw from.
 *
 *   src/explore/campus/campus.json   outlines of the UVic campus inside and around Ring Road
 *   src/explore/bridge/route.json    line of the Hong Kong–Zhuhai–Macao Bridge with its sections
 *   public/explore/coast-*.webp      heights of the two coasts (grey = height or depth)
 *   src/explore/globe/land.json      which points of a dotted globe are land
 *   public/explore/globe-shore.webp  how far every point of the earth is from the shore
 *   public/explore/telegraph.txt     Chinese characters in the order of their telegraph numbers
 *   public/explore/earth-*.avif      clouds and ground of the half of the earth round the Pacific
 *
 * The raw files are large and stay in the git-ignored .cache/explore/. Fetch them with
 *   node scripts/explore-data.mjs --fetch
 * and rebuild with
 *   node scripts/explore-data.mjs [campus] [route] [coasts] [globe] [shore] [telegraph] [earth]
 *
 * Sources and licences are listed in THIRD_PARTY_NOTICES.md. Outlines come from
 * OpenStreetMap (ODbL), heights from the Mapzen terrain tiles (SRTM, CDEM, 3DEP,
 * ETOPO1), the globe from Natural Earth (public domain), the numbers from Unihan, the
 * pictures of the earth from NASA's Blue Marble (public domain).
 */
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const RAW = new URL('../.cache/explore/', import.meta.url);
const OUT = new URL('../', import.meta.url);
const want = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const on = (name) => !want.length || want.includes(name);

const BOX = {
  campus: '48.4570,-123.3230,48.4700,-123.3030',
  bridge: '22.10,113.50,22.36,114.02',
  estuary: '21.95,113.30,22.60,114.30',
  salish: '48.30,-123.92,48.80,-122.92',
};
const QUERIES = {
  'uvic.json': `[out:json][timeout:90];(${['way["building"]', 'relation["building"]', 'way["highway"]', 'way["leisure"]', 'way["landuse"]', 'way["natural"]', 'way["amenity"]', 'node["amenity"="fountain"]', 'node["natural"="tree"]'].map((q) => `${q}(${BOX.campus});`).join('')});out geom;`,
  'uvic-woods.json': `[out:json][timeout:120];(way["landuse"="forest"](${BOX.campus});relation["natural"="wood"](${BOX.campus});relation["landuse"](${BOX.campus}););out geom;`,
  'bridge.json': `[out:json][timeout:120];(way["highway"~"motorway|trunk"](${BOX.bridge});way["man_made"="bridge"](${BOX.bridge}););out geom;`,
  'estuary.json': `[out:json][timeout:200];way["natural"="coastline"](${BOX.estuary});out geom;`,
  'salish.json': `[out:json][timeout:200];way["natural"="coastline"](${BOX.salish});out geom;`,
};

/** NASA's Blue Marble, once with clouds and once without, as Wikimedia Commons keeps it. */
const MARBLE = { 'earth-clouds.jpg': 'Land_ocean_ice_cloud_hires.jpg', 'earth-clear.jpg': 'Nasa_land_ocean_ice_8192.jpg' };

async function fetchAll() {
  await mkdir(RAW, { recursive: true });
  const agent = { 'user-agent': 'site-model/1.0' };
  for (const [name, query] of Object.entries(QUERIES)) {
    // One request at a time, with longer pauses after each refusal: the server is shared.
    for (let wait = 15; ; wait *= 2) {
      const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: agent, body: new URLSearchParams({ data: query }) });
      if (r.ok) { await writeFile(new URL(name, RAW), Buffer.from(await r.arrayBuffer())); break; }
      if (wait > 500) throw new Error(`${name}: ${r.status}`);
      await new Promise((done) => setTimeout(done, wait * 1000));
    }
    console.log('fetched', name);
  }
  for (const [lat, lon] of [['N22', 'E113'], ['N22', 'E114'], ['N48', 'W124'], ['N48', 'W123']]) {
    const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/skadi/${lat}/${lat}${lon}.hgt.gz`, { headers: agent });
    await writeFile(new URL(`${lat}${lon}.hgt.gz`, RAW), Buffer.from(await r.arrayBuffer()));
    console.log('fetched', lat + lon);
  }
  for (const url of ['https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_land.geojson', 'https://www.unicode.org/Public/UCD/latest/ucd/Unihan.zip']) {
    const r = await fetch(url, { headers: agent }), name = url.split('/').pop();
    await writeFile(new URL(name, RAW), Buffer.from(await r.arrayBuffer()));
    console.log('fetched', name);
  }
  for (const [name, file] of Object.entries(MARBLE)) {
    const r = await fetch(`https://commons.wikimedia.org/wiki/Special:FilePath/${file}`, { headers: agent });
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    await writeFile(new URL(name, RAW), Buffer.from(await r.arrayBuffer()));
    console.log('fetched', name);
  }
}

const load = async (name) => JSON.parse(await readFile(new URL(name, RAW), 'utf8'));
async function save(name, data) {
  const url = new URL(name, OUT);
  await mkdir(new URL('.', url), { recursive: true });
  const text = typeof data === 'string' ? data : `${JSON.stringify(data)}\n`;
  await writeFile(url, text);
  console.log(`${name} ${(text.length / 1024).toFixed(1)} KB`);
}

// ---- plane geometry ---------------------------------------------------------
const area = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const centre = (p) => p.reduce((m, a) => [m[0] + a[0] / p.length, m[1] + a[1] / p.length], [0, 0]);

/** Douglas–Peucker on an open line. */
function thin(pts, e) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts.at(-1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let far = 0, at = 0;
  for (let i = 1; i < pts.length - 1; i += 1) {
    const d = l < 1e-6 ? Math.hypot(pts[i][0] - a[0], pts[i][1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (b[1] - a[1])) / l;
    if (d > far) { far = d; at = i; }
  }
  if (far < e) return [a, b];
  return [...thin(pts.slice(0, at + 1), e).slice(0, -1), ...thin(pts.slice(at), e)];
}
/** The same for a closed ring: split it at its two farthest corners first. */
function thinRing(ring, e) {
  const p = ring.slice();
  if (Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) < 1e-6) p.pop();
  if (p.length < 4) return p;
  let k = 0, best = -1;
  p.forEach((q, i) => { const d = Math.hypot(q[0] - p[0][0], q[1] - p[0][1]); if (d > best) { best = d; k = i; } });
  return [...thin(p.slice(0, k + 1), e).slice(0, -1), ...thin([...p.slice(k), p[0]], e).slice(0, -1)];
}
/** Keep the part of a polygon inside a circle around the origin. */
function inside(poly, R, sides = 144) {
  let out = poly;
  for (let i = 0; i < sides && out.length; i += 1) {
    const a = ((i + 0.5) * 2 * Math.PI) / sides, nx = Math.cos(a), ny = Math.sin(a), d = R * Math.cos(Math.PI / sides);
    const next = [];
    for (let j = 0; j < out.length; j += 1) {
      const p = out[j], q = out[(j + 1) % out.length], s = d - p[0] * nx - p[1] * ny, t = d - q[0] * nx - q[1] * ny;
      if (s >= 0) next.push(p);
      if (s >= 0 !== t >= 0) { const k = s / (s - t); next.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); }
    }
    out = next;
  }
  return out;
}
/** Pieces of an open line inside the circle. */
function within(line, R) {
  const out = [];
  let run = [];
  for (let i = 1; i < line.length; i += 1) {
    const a = line[i - 1], b = line[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4));
    for (let k = i === 1 ? 0 : 1; k <= n; k += 1) {
      const p = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      if (Math.hypot(p[0], p[1]) <= R) run.push(p);
      else { if (run.length > 1) out.push(run); run = []; }
    }
  }
  if (run.length > 1) out.push(run);
  return out;
}
/** Join pieces that share an end into longer lines or closed rings. */
function join(pieces, gap = 0.6) {
  const left = pieces.map((p) => p.slice()), out = [];
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < gap;
  while (left.length) {
    let line = left.pop();
    for (;;) {
      if (line.length > 2 && near(line[0], line.at(-1))) break;
      const i = left.findIndex((w) => near(w[0], line.at(-1)) || near(w.at(-1), line.at(-1)) || near(w.at(-1), line[0]) || near(w[0], line[0]));
      if (i < 0) break;
      const [w] = left.splice(i, 1);
      if (near(w[0], line.at(-1))) line = line.concat(w.slice(1));
      else if (near(w.at(-1), line.at(-1))) line = line.concat([...w].reverse().slice(1));
      else if (near(w.at(-1), line[0])) line = w.concat(line.slice(1));
      else line = [...w].reverse().concat(line.slice(1));
    }
    out.push(line);
  }
  return out;
}

// ---- campus -----------------------------------------------------------------
async function campus() {
  // Ring Road fits a circle of 308 m around this point to within 2 m.
  const C = { lat: 48.463083, lon: -123.312151 }, R = 400;
  const kx = 111320 * Math.cos((C.lat * Math.PI) / 180), ky = 111200;
  const P = (g) => [(g.lon - C.lon) * kx, -(g.lat - C.lat) * ky];
  const raw = await load('uvic.json');
  const woods = await load('uvic-woods.json').catch(() => ({ elements: [] }));
  const all = [...raw.elements, ...woods.elements];
  const seen = new Set();
  const list = all.filter((e) => { const k = e.type + e.id; if (seen.has(k)) return false; seen.add(k); return true; });
  const rings = (e) => {
    if (e.geometry) return { outer: [e.geometry.map(P)], inner: [] };
    const of = (role) => join((e.members ?? []).filter((m) => m.type === 'way' && m.geometry && (m.role || 'outer') === role).map((m) => m.geometry.map(P)));
    return { outer: of('outer'), inner: of('inner') };
  };
  const q = (v) => Math.round(v * 2);
  const flat = (p) => p.flatMap(([x, y]) => [q(x), q(y)]);
  const tidy = (p, e) => { const r = inside(thinRing(p, e), R); return r.length > 2 && Math.abs(area(r)) > 12 ? r : null; };

  // Storeys where the map has none: rounded from how the buildings look, so only an impression.
  const storeys = {
    'Engineering/Computer Science Building': 6, 'Engineering Laboratory Wing': 5, 'Engineering Office Wing': 5, 'Petch Building': 4, 'Cunningham Building': 5,
    'Bob Wright Centre': 4, 'Medical Sciences Building': 4, 'Mearns Centre for Learning': 4, 'Clearihue Building': 4, 'Cornett Building': 4, 'Elliott Building': 5,
    'Elliott Lecture Theatre': 2, 'MacLaurin Building': 5, 'Music Wing': 3, 'Human and Social Development Building': 4, 'Hickman Building': 3, 'David Strong Building': 4,
    'Business and Economics Building': 4, 'Jamie Cassels Centre': 4, 'First Peoples House': 2, 'Fraser Building': 3, 'Student Union Building': 3, 'McKinnon Building': 3,
    'Continuing Studies Building': 4, 'Michael Williams Building': 3, 'Campus Services Building': 2, 'Phoenix Building': 3, 'Fine Arts Building': 3, 'Visual Arts Building': 2,
    'University Club': 1, 'Interfaith Chapel': 1, 'Outdoor Aquatic Unit': 1, 'Cheko’nien House': 8, 'Sngequ House': 8, 'David Turpin Building - A Wing': 5, 'David Turpin Building - B Wing': 3,
    'Sedgewick Building - A Wing': 2, 'Sedgewick Building - C Wing': 2, 'Sedgewick Building - Vanderkerkhove B Wing': 2, 'Bev Glover Greenhouse Facility': 1,
  };
  const buildings = [];
  for (const e of list) {
    const t = e.tags ?? {};
    if (!t.building || t.building === 'roof') continue;
    const { outer, inner } = rings(e);
    for (const ring of outer) {
      if (Math.hypot(...centre(ring)) > R + 60) continue;
      const p = tidy(ring, 0.9);
      if (!p) continue;
      const holes = inner.map((h) => tidy(h, 0.9)).filter((h) => h && Math.hypot(centre(h)[0] - centre(p)[0], centre(h)[1] - centre(p)[1]) < 90);
      const h = Number(t.height) || (Number(t['building:levels']) || storeys[t.name] || (Math.abs(area(p)) > 500 ? 3 : 2)) * 3.9;
      buildings.push({ n: t.name ?? '', h: Math.round(h * 2), p: flat(p), ...(holes.length ? { o: holes.map(flat) } : {}) });
    }
  }
  buildings.sort((a, b) => b.p.length - a.p.length);

  const areas = (test, e = 1.4) => list.filter((x) => test(x.tags ?? {})).flatMap((x) => rings(x).outer.map((r) => tidy(r, e)).filter(Boolean)).map(flat);
  const lines = (test, e = 1.1) => join(list.filter((x) => x.geometry && test(x.tags ?? {})).map((x) => x.geometry.map(P))).flatMap((l) => within(l, R)).map((l) => thin(l, e)).filter((l) => l.length > 1 && l.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0) > 9).map(flat);
  const ring = (t) => /^ring road$/i.test(t.name ?? '');
  const out = {
    buildings,
    grass: areas((t) => t.landuse === 'grass' || t.leisure === 'garden' || t.leisure === 'pitch' || t.leisure === 'park'),
    wood: areas((t) => t.natural === 'wood' || t.landuse === 'forest', 2.4),
    parking: areas((t) => t.amenity === 'parking'),
    water: areas((t) => t.natural === 'water' || t.amenity === 'fountain', 0.8),
    roads: lines((t) => /^(secondary|tertiary|residential|unclassified|secondary_link|tertiary_link)$/.test(t.highway ?? '') && !ring(t)),
    lanes: lines((t) => t.highway === 'service', 1.4),
    paths: lines((t) => /^(footway|path|pedestrian|cycleway|steps)$/.test(t.highway ?? '') && t.area !== 'yes' && t.footway !== 'crossing', 1.3),
    trees: list.filter((e) => e.type === 'node' && e.tags?.natural === 'tree').map(P).filter((p) => Math.hypot(...p) < R - 6).flatMap(([x, y]) => [q(x), q(y)]),
  };
  console.log(Object.entries(out).map(([k, v]) => `${k} ${k === 'trees' ? v.length / 2 : v.length}`).join(', '));
  await save('src/explore/campus/campus.json', out);
}

// ---- the bridge -------------------------------------------------------------
async function route() {
  const raw = await load('bridge.json');
  const C = { lat: 22.28, lon: 113.77 }, kx = 111.32 * Math.cos((C.lat * Math.PI) / 180), ky = 110.75;
  const P = (g) => [(g.lon - C.lon) * kx, -(g.lat - C.lat) * ky];
  // One carriageway is enough. The eastbound one is the way that leaves the Zhuhai island.
  const ways = raw.elements.filter((e) => e.geometry && /Hong Kong-Zhuhai-Mac/.test(e.tags?.['name:en'] ?? '') && /motorway$|trunk$/.test(e.tags.highway));
  const next = new Map();
  const key = (g) => `${g.lat.toFixed(6)},${g.lon.toFixed(6)}`;
  for (const w of ways) next.set(key(w.geometry[0]), [...(next.get(key(w.geometry[0])) ?? []), w]);
  let best = [];
  for (const first of ways.filter((w) => w.geometry[0].lon < 113.6)) {
    const chain = [first], used = new Set([first.id]);
    for (;;) {
      const options = (next.get(key(chain.at(-1).geometry.at(-1))) ?? []).filter((w) => !used.has(w.id));
      if (!options.length) break;
      const w = options.sort((a, b) => b.geometry.length - a.geometry.length)[0];
      used.add(w.id);
      chain.push(w);
    }
    const reach = chain.at(-1).geometry.at(-1).lon - first.geometry[0].lon;
    if (reach > (best.reach ?? -9)) best = Object.assign(chain, { reach });
  }
  const line = [], marks = [];
  let km = 0;
  for (const w of best) {
    const p = w.geometry.map(P), from = km;
    p.forEach((q, i) => {
      if (i) km += Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]);
      if (i || !line.length) line.push([...q, km]);
    });
    marks.push({ from: +from.toFixed(3), to: +km.toFixed(3), kind: w.tags.tunnel ? 'tunnel' : w.tags['bridge:structure'] === 'cable-stayed' ? 'stayed' : w.tags.bridge ? 'bridge' : 'ground', name: w.tags['bridge:name:en'] ?? w.tags['bridge:name'] ?? w.tags['tunnel:name:en'] ?? '' });
  }
  console.log(`${best.length} ways, ${km.toFixed(1)} km`);
  console.log(marks.map((m) => `${m.from}–${m.to} ${m.kind} ${m.name}`).join('\n'));
  const slim = thin(line.map(([x, y]) => [x, y]), 0.02);
  await save('src/explore/bridge/route.json', { length: +km.toFixed(2), line: slim.flatMap(([x, y]) => [+x.toFixed(3), +y.toFixed(3)]), marks });
}

// ---- two coasts -------------------------------------------------------------
async function coasts() {
  const { default: sharp } = await import('sharp');
  const sheets = {
    estuary: { lat: 22.262, lon: 113.765, coast: 'estuary.json', top: 1000 },
    salish: { lat: 48.535, lon: -123.415, coast: 'salish.json', top: 1000 },
  };
  const WIDE = 64, HIGH = 43.2, NX = 960, NY = 648;
  const tiles = new Map();
  const tile = async (la, lo) => {
    const name = `${la >= 0 ? 'N' : 'S'}${String(Math.abs(la)).padStart(2, '0')}${lo >= 0 ? 'E' : 'W'}${String(Math.abs(lo)).padStart(3, '0')}`;
    if (!tiles.has(name)) {
      const b = gunzipSync(await readFile(new URL(`${name}.hgt.gz`, RAW)));
      tiles.set(name, { b, n: Math.round(Math.sqrt(b.length / 2)) });
    }
    return tiles.get(name);
  };
  for (const [name, s] of Object.entries(sheets)) {
    const kx = 111.32 * Math.cos((s.lat * Math.PI) / 180), ky = 111.0;
    const raw = new Float32Array(NX * NY);
    for (let j = 0; j < NY; j += 1) for (let i = 0; i < NX; i += 1) {
      const lat = s.lat + ((0.5 - (j + 0.5) / NY) * HIGH) / ky, lon = s.lon + (((i + 0.5) / NX - 0.5) * WIDE) / kx;
      const la = Math.floor(lat), lo = Math.floor(lon), t = await tile(la, lo);
      // Average a small window, so steep ground does not alias.
      const y = (1 - (lat - la)) * (t.n - 1), x = (lon - lo) * (t.n - 1), step = Math.max(1, ((WIDE / NX / kx) * (t.n - 1)) / 2);
      let sum = 0, w = 0;
      for (const [dy, dx, k] of [[0, 0, 4], [-0.7, 0, 2], [0.7, 0, 2], [0, -0.7, 2], [0, 0.7, 2], [-0.7, -0.7, 1], [0.7, 0.7, 1], [-0.7, 0.7, 1], [0.7, -0.7, 1]]) {
        const a = Math.min(t.n - 1, Math.max(0, Math.round(y + dy * step))), b = Math.min(t.n - 1, Math.max(0, Math.round(x + dx * step)));
        const v = t.b.readInt16BE((a * t.n + b) * 2);
        sum += (v < -9000 ? 0 : v) * k;
        w += k;
      }
      raw[j * NX + i] = sum / w;
    }
    const sea = await water(s, kx, ky);
    // Distance to the coast, positive on land, so the shore can be drawn crisp at any zoom.
    const d = distance(sea);
    const height = new Float32Array(NX * NY);
    for (let k = 0; k < NX * NY; k += 1) height[k] = sea[k] ? Math.min(raw[k], -1) : Math.max(raw[k], 2);
    blurSea(height, sea);
    const land = Buffer.alloc(NX * NY), edge = Buffer.alloc(NX * NY);
    let hi = 0, lo = 0;
    for (let k = 0; k < NX * NY; k += 1) {
      hi = Math.max(hi, height[k]);
      lo = Math.min(lo, height[k]);
      // Roots spend the 256 steps where the ground is low and the eye looks: 0–64 is sea, 64–255 land.
      land[k] = height[k] < 0 ? Math.round(64 - 64 * Math.sqrt(Math.min(1, -height[k] / 400))) : Math.round(64 + 191 * Math.sqrt(Math.min(1, height[k] / s.top)));
      edge[k] = Math.max(0, Math.min(255, Math.round(128 + d[k] * 8)));
    }
    console.log(name, 'highest', hi.toFixed(0), 'm, deepest', lo.toFixed(0), 'm, sea', ((sea.reduce((a, b) => a + b, 0) / sea.length) * 100).toFixed(0), '%');
    await mkdir(new URL('public/explore/', OUT), { recursive: true });
    for (const [kind, data, width, options] of [['', land, NX, { nearLossless: true, quality: 60, effort: 6 }], ['-edge', edge, NX / 2, { quality: 82, effort: 6 }]]) {
      const image = await sharp(data, { raw: { width: NX, height: NY, channels: 1 } }).resize({ width }).webp(options).toBuffer();
      await writeFile(new URL(`public/explore/coast-${name}${kind}.webp`, OUT), image);
      console.log(`  coast-${name}${kind}.webp ${(image.length / 1024).toFixed(0)} KB`);
    }
  }

  /** Rasterise the coastline as a wall, then let each closed area vote: land lies left of every line, sea right. */
  async function water(s, kx, ky) {
    const F = 2, W = NX * F, H = NY * F, wall = new Uint8Array(W * H);
    const data = await load(s.coast);
    const to = (g) => [(((g.lon - s.lon) * kx) / WIDE + 0.5) * W, (0.5 - ((g.lat - s.lat) * ky) / HIGH) * H];
    const sides = [];
    for (const way of data.elements) {
      const p = way.geometry.map(to);
      for (let i = 1; i < p.length; i += 1) {
        const [a, b] = [p[i - 1], p[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l * 2));
        if (l < 1e-6) continue;
        for (let k = 0; k <= n; k += 1) {
          const x = Math.floor(a[0] + ((b[0] - a[0]) * k) / n), y = Math.floor(a[1] + ((b[1] - a[1]) * k) / n);
          if (x >= 0 && y >= 0 && x < W && y < H) wall[y * W + x] = 1;
        }
        const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], o = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
        sides.push([m[0] + o[0] * 1.7, m[1] + o[1] * 1.7, l], [m[0] - o[0] * 1.7, m[1] - o[1] * 1.7, -l]);
      }
    }
    const zone = new Int32Array(W * H), stack = [];
    let zones = 0;
    for (let k = 0; k < W * H; k += 1) {
      if (wall[k] || zone[k]) continue;
      zones += 1;
      zone[k] = zones;
      stack.push(k);
      while (stack.length) {
        const q = stack.pop(), x = q % W;
        for (const [o, ok] of [[-1, x > 0], [1, x < W - 1], [-W, q >= W], [W, q < W * (H - 1)]]) if (ok && !wall[q + o] && !zone[q + o]) { zone[q + o] = zones; stack.push(q + o); }
      }
    }
    const votes = new Float64Array(zones + 1);
    for (const [x, y, l] of sides) if (x >= 0 && y >= 0 && x < W && y < H) votes[zone[Math.floor(y) * W + Math.floor(x)]] += l;
    const out = new Uint8Array(NX * NY);
    for (let j = 0; j < NY; j += 1) for (let i = 0; i < NX; i += 1) {
      let wet = 0, dry = 0;
      for (let a = 0; a < F; a += 1) for (let b = 0; b < F; b += 1) {
        const z = zone[(j * F + a) * W + i * F + b];
        if (z) votes[z] > 0 ? (wet += 1) : (dry += 1);
      }
      out[j * NX + i] = wet > dry ? 1 : 0;
    }
    return out;
  }
  /** Signed distance in cells, by two sweeps. */
  function distance(sea) {
    const far = 1e6, sweep = (test) => {
      const g = new Float32Array(NX * NY).map((_, k) => (test(sea[k]) ? 0 : far));
      const look = (k, o, c) => { if (g[k + o] + c < g[k]) g[k] = g[k + o] + c; };
      for (let j = 0; j < NY; j += 1) for (let i = 0; i < NX; i += 1) { const k = j * NX + i; if (i) look(k, -1, 1); if (j) { look(k, -NX, 1); if (i) look(k, -NX - 1, 1.414); if (i < NX - 1) look(k, -NX + 1, 1.414); } }
      for (let j = NY - 1; j >= 0; j -= 1) for (let i = NX - 1; i >= 0; i -= 1) { const k = j * NX + i; if (i < NX - 1) look(k, 1, 1); if (j < NY - 1) { look(k, NX, 1); if (i < NX - 1) look(k, NX + 1, 1.414); if (i) look(k, NX - 1, 1.414); } }
      return g;
    };
    const toLand = sweep((v) => !v), toSea = sweep((v) => v);
    return toLand.map((v, k) => (sea[k] ? -(v - 0.5) : toSea[k] - 0.5));
  }
  /** The depth soundings are a kilometre apart: smooth them, without touching the land. */
  function blurSea(h, sea) {
    for (let pass = 0; pass < 24; pass += 1) {
      const from = h.slice();
      for (let j = 0; j < NY; j += 1) for (let i = 0; i < NX; i += 1) {
        const k = j * NX + i;
        if (!sea[k]) continue;
        let sum = 0, w = 0;
        for (const [o, ok] of [[-1, i > 0], [1, i < NX - 1], [-NX, j > 0], [NX, j < NY - 1]]) if (ok && sea[k + o]) { sum += from[k + o]; w += 1; }
        if (w) h[k] = Math.min(-1, (from[k] + sum) / (1 + w));
      }
    }
  }
}

// ---- the globe --------------------------------------------------------------
async function globe() {
  const raw = await load('ne_50m_land.geojson');
  const polys = raw.features.flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates)).map((rings) => {
    const xs = rings[0].map((p) => p[0]), ys = rings[0].map((p) => p[1]);
    return { rings, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
  });
  const land = (lon, lat) => polys.some(({ rings, box }) => {
    if (lon < box[0] || lat < box[1] || lon > box[2] || lat > box[3]) return false;
    let odd = false;
    for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i, i += 1) {
      const [xi, yi] = r[i], [xj, yj] = r[j];
      if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) odd = !odd;
    }
    return odd;
  });
  // Points of a golden spiral; the page builds the same spiral and reads one bit per point.
  const N = 26000, bits = Buffer.alloc(Math.ceil(N / 8)), turn = Math.PI * (3 - Math.sqrt(5));
  let n = 0;
  for (let i = 0; i < N; i += 1) {
    const y = 1 - (2 * i + 1) / N, a = i * turn;
    const lat = (Math.asin(y) * 180) / Math.PI, lon = ((((a * 180) / Math.PI) % 360) + 540) % 360 - 180;
    if (land(lon, lat)) { bits[i >> 3] |= 1 << (i & 7); n += 1; }
  }
  console.log(`globe: ${n} of ${N} points on land`);
  await save('src/explore/globe/land.json', { n: N, bits: bits.toString('base64') });
}

// ---- the shore of the whole earth --------------------------------------------
/**
 * For the globe of the page Earth Online: the whole earth from 180° W to 180° E and pole to pole,
 * every cell holding how far it is from the shore, positive on land, 8 steps a cell and the shore at
 * 128. Bilinear filtering of a distance keeps the shore crisp and smooth between the cells.
 */
async function shore() {
  const { default: sharp } = await import('sharp');
  const raw = await load('ne_50m_land.geojson');
  // Filled at twice the size; the distances are then averaged over every four.
  const W = 2048, H = 1024, w = W * 2, h = H * 2, rows = Array.from({ length: h }, () => []);
  for (const f of raw.features) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const rings of polys) for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      const [x0, y0] = ring[j], [x1, y1] = ring[i], a = ((90 - y0) / 180) * h, b = ((90 - y1) / 180) * h;
      // Every row whose middle lies in [a, b): a corner shared by two sides counts once.
      for (let r = Math.max(0, Math.ceil(Math.min(a, b) - 0.5)); r < h && r + 0.5 < Math.max(a, b); r += 1) {
        const t = (r + 0.5 - a) / (b - a);
        rows[r].push((((x0 + (x1 - x0) * t) + 180) / 360) * w);
      }
    }
  }
  const land = new Uint8Array(w * h);
  rows.forEach((xs, r) => {
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let c = Math.max(0, Math.ceil(xs[k] - 0.5)); c < w && c + 0.5 < xs[k + 1]; c += 1) land[r * w + c] = 1;
  });
  // Exact distances, after Felzenszwalb and Huttenlocher; the rows run on round the date line.
  const far = 1e20, pad = 96;
  const line = (f, n) => {
    const d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    let k = 0;
    v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < n; q += 1) {
      let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k -= 1; s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      k += 1; v[k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < n; q += 1) { while (z[k + 1] < q) k += 1; d[q] = (q - v[k]) ** 2 + f[v[k]]; }
    return d;
  };
  const reach = (to) => {
    const g = new Float64Array(w * h);
    for (let k = 0; k < w * h; k += 1) g[k] = land[k] === to ? 0 : far;
    const col = new Float64Array(h);
    for (let c = 0; c < w; c += 1) {
      for (let r = 0; r < h; r += 1) col[r] = g[r * w + c];
      const d = line(col, h);
      for (let r = 0; r < h; r += 1) g[r * w + c] = d[r];
    }
    const row = new Float64Array(w + 2 * pad);
    for (let r = 0; r < h; r += 1) {
      for (let c = 0; c < w + 2 * pad; c += 1) row[c] = g[r * w + ((c - pad + w) % w)];
      const d = line(row, w + 2 * pad);
      for (let c = 0; c < w; c += 1) g[r * w + c] = Math.sqrt(d[c + pad]);
    }
    return g;
  };
  const toSea = reach(0), toLand = reach(1), out = Buffer.alloc(W * H);
  for (let r = 0; r < H; r += 1) for (let c = 0; c < W; c += 1) {
    let sum = 0;
    for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
      const k = (r * 2 + a) * w + c * 2 + b;
      sum += land[k] ? toSea[k] - 0.5 : -(toLand[k] - 0.5);
    }
    // Four fine cells make one: halve the distance into cells of the picture.
    out[r * W + c] = Math.max(0, Math.min(255, Math.round(128 + (sum / 4 / 2) * 8)));
  }
  console.log(`shore: ${((land.reduce((a, b) => a + b, 0) / land.length) * 100).toFixed(1)}% of the cells on land`);
  // Near-lossless moves no cell by more than two steps, a quarter of a cell; lossy moved the shore by a whole one.
  const data = await sharp(out, { raw: { width: W, height: H, channels: 1 } }).webp({ nearLossless: true, quality: 60, effort: 6 }).toBuffer();
  await writeFile(new URL('public/explore/globe-shore.webp', OUT), data);
  console.log(`public/explore/globe-shore.webp ${(data.length / 1024).toFixed(0)} KB`);
}

// ---- telegraph numbers ------------------------------------------------------
async function telegraph() {
  const table = execFileSync('unzip', ['-p', fileURLToPath(new URL('Unihan.zip', RAW)), 'Unihan_OtherMappings.txt'], { encoding: 'utf8', maxBuffer: 1 << 26 });
  // Every character stands where its number says, and a space where a number is not in use.
  const line = [];
  for (const [, hex, number] of table.matchAll(/^U\+([0-9A-F]+)\tkMainlandTelegraph\t(\d{4})$/gm)) line[Number(number)] = String.fromCodePoint(parseInt(hex, 16));
  console.log(`telegraph: ${line.filter(Boolean).length} characters`);
  await save('public/explore/telegraph.txt', Array.from(line, (c) => c ?? ' ').join(''));
}

// ---- the earth behind a window ----------------------------------------------
/** From 90° E across the date line to 90° W: both Zhuhai and Victoria are on this side. */
async function earth() {
  const { default: sharp } = await import('sharp');
  const side = async (name, n) => {
    const file = fileURLToPath(new URL(name, RAW)), { width, height } = await sharp(file).metadata(), quarter = width / 4, half = n / 2, out = Buffer.alloc(n * n * 3);
    const strips = await Promise.all([3 * quarter, 0].map((left) => sharp(file).extract({ left, top: 0, width: quarter, height }).resize(half, n, { fit: 'fill' }).removeAlpha().raw().toBuffer()));
    for (let y = 0; y < n; y += 1) strips.forEach((s, i) => s.copy(out, (y * n + i * half) * 3, y * half * 3, (y + 1) * half * 3));
    return out;
  };
  const N = 1024, [cloudy, clear] = await Promise.all([side('earth-clouds.jpg', N), side('earth-clear.jpg', N)]), cover = Buffer.alloc(N * N);
  // How far every colour has moved from that of the ground towards white. The least of the three is cloud.
  for (let i = 0; i < N * N; i += 1) {
    let c = 1;
    for (let j = 0; j < 3; j += 1) {
      const s = clear[i * 3 + j] / 255, v = cloudy[i * 3 + j] / 255;
      c = Math.min(c, s > 0.9 ? (v > 0.9 ? 0.75 : 0) : (v - s * 1.08) / (1 - s * 1.08));
    }
    cover[i] = Math.round(255 * Math.min(1, Math.max(0, c - 0.04) / 0.9));
  }
  const pictures = { clouds: sharp(cover, { raw: { width: N, height: N, channels: 1 } }).toColourspace('b-w').avif({ quality: 28, effort: 9 }), ground: sharp(clear, { raw: { width: N, height: N, channels: 3 } }).resize(N / 2, N / 2).avif({ quality: 42, effort: 9 }) };
  for (const [name, image] of Object.entries(pictures)) {
    const data = await image.toBuffer();
    await writeFile(new URL(`public/explore/earth-${name}.avif`, OUT), data);
    console.log(`public/explore/earth-${name}.avif ${(data.length / 1024).toFixed(0)} KB`);
  }
}

if (process.argv.includes('--fetch')) await fetchAll();
if (on('campus')) await campus();
if (on('route')) await route();
if (on('coasts')) await coasts();
if (on('globe')) await globe();
if (on('shore')) await shore();
if (on('telegraph')) await telegraph();
if (on('earth')) await earth();
