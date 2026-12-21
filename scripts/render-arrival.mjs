#!/usr/bin/env node
/**
 * Draws the hangar's arrival (src/opening/arrival.ts): the ship of the opening (scripts/explore/ship.ts)
 * seen from ahead as it comes out of warp, and the earth below it. Twice: for a wide screen and for a
 * tall one.
 *
 *   public/arrival/ship-<shape>-<width>.avif   the ship, cut to itself, with its alpha
 *   public/arrival/earth-<shape>-<width>.avif  the top of the earth and the air over it, on black
 *   src/opening/arrival.json                   for each shape: where in its picture the ship's way
 *                                              vanishes, where its lights and the windows of its hall
 *                                              are, and where the earth stands
 *
 * The camera looks along the ship's way, from ahead of its bow, out to port and above it: as the ship
 * comes nearer, its picture grows about the point where the way vanishes, and the arrival draws that.
 * Usage: npm run arrival. TRY=<folder> writes PNGs there instead, with the marks drawn in.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { createServer } from 'vite';

// The camera in the ship's world (scripts/explore/ship.ts): the bow points along −z, its tip at BOW.
// The camera stands `front` ahead of the tip, `side` to port and at height `y`, and looks back along
// +z. `f` is its focal length and `v` the point where the way vanishes, in pixels of the frame.
const BOW = -15.7;
const SHAPES = {
  wide: { side: 8, y: 4, front: 10, f: 3700, v: [3150, 1050], sizes: [1000, 1800] },
  tall: { side: 3, y: 7, front: 8, f: 3800, v: [3000, 400], sizes: [700, 1100] },
};
const AHEAD = 10, W = 1600, H = 1600, SCALE = 2;
const TRY = process.env.TRY;
/** ONLY=ship or ONLY=earth draws only that, and keeps what the other part wrote last. */
const ONLY = process.env.ONLY;

// The earth, seen by the same camera, far beyond the ship: its middle and its radius in focal lengths
// from the point where the way vanishes (y down), and the part of it that is drawn, in its radii from
// its middle: left, top, right, bottom. Above the edge is the air.
const EARTH = {
  wide: { x: -0.49, y: 1.18, r: 1.08, part: [-0.55, -1.16, 1.0, -0.45], sizes: [1300, 2600] },
  tall: { x: -0.23, y: 1.17, r: 0.59, part: [-0.6, -1.16, 0.8, -0.3], sizes: [800, 1300] },
};
// The earth itself: the point under the camera, and the sun as seen on the disc (x right, y up, z
// towards the camera): to the right, above, and behind the camera, as it is for the ship.
const GLOBE = { lat: -8, lon: 172, sun: [0.6, 0.45, 0.66] };

const JSON_FILE = TRY ? `${TRY}/arrival.json` : new URL('../src/opening/arrival.json', import.meta.url);
const out = ONLY ? await readFile(JSON_FILE, 'utf8').then(JSON.parse, () => ({})) : {};
if (ONLY !== 'earth') await ships();
if (ONLY !== 'ship') await earths();
await writeFile(JSON_FILE, `${JSON.stringify(out)}\n`);

async function ships() {
const server = await createServer({ configFile: false, root: process.cwd(), logLevel: 'error', server: { port: 4394, strictPort: true, host: '127.0.0.1', hmr: false, watch: null }, appType: 'mpa' });
await server.listen();
const browser = await chromium.launch({ channel: 'chromium' });
try {
  const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: SCALE })).newPage();
  page.on('pageerror', (e) => console.error(String(e)));
  await page.goto('http://127.0.0.1:4394/scripts/explore/index.html');
  await page.waitForFunction(() => window.shootExplore, null, { timeout: 90000 });
  const marks = await page.evaluate(() => import('/scripts/explore/ship.ts').then((m) => m.ARRIVAL_MARKS));
  for (const [shape, cam] of Object.entries(SHAPES)) {
    const eye = [-cam.side, cam.y, BOW - cam.front], [vx, vy] = cam.v;
    // Looking along +z, port (−x) is on the right.
    const frame = ([x, y, z]) => [vx - (cam.f * (x - eye[0])) / (z - eye[2]), vy - (cam.f * (y - eye[1])) / (z - eye[2])];
    const view = { target: [eye[0], eye[1], eye[2] + AHEAD], yaw: Math.PI, pitch: 0, dist: AHEAD, near: 1, far: 200, span: (AHEAD * H * SCALE) / cam.f, cx: vx / (W * SCALE), cy: vy / (H * SCALE) };
    if (!(await page.evaluate((o) => window.shootExplore(o), { scene: 'arrival', width: W, height: H, scale: SCALE, view }))) throw new Error('The ship did not render');
    const png = await page.screenshot({ omitBackground: true });
    const { data, info } = await sharp(png).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true });
    const left = -info.trimOffsetLeft, top = -info.trimOffsetTop, w = info.width, h = info.height;
    if (!left || !top || left + w >= W * SCALE || top + h >= H * SCALE) console.warn(`${shape}: the ship touches the edge of the frame`);
    const at = ([x, y]) => [+((x - left) / w).toFixed(4), +((y - top) / h).toFixed(4)];
    const ship = { aspect: +(w / h).toFixed(4), vp: at(cam.v), f: +(cam.f / w).toFixed(4), sizes: [...cam.sizes].sort((a, b) => a - b) };
    for (const [k, list] of Object.entries(marks)) ship[k] = list.map((p) => at(frame(p)));
    out[shape] = { ...out[shape], ...ship };
    if (TRY) {
      await mkdir(TRY, { recursive: true });
      const colors = { hall: '#0ff', red: '#f00', strobes: '#ff0', nose: '#fff', engines: '#38f' };
      const dots = Object.entries(colors).flatMap(([k, color]) => ship[k].map((p) => `<circle cx="${p[0] * w}" cy="${p[1] * h}" r="10" fill="none" stroke="${color}" stroke-width="4"/>`));
      await writeFile(`${TRY}/ship-${shape}-alpha.png`, data);
      await sharp(data).flatten({ background: '#0b1020' }).composite([{ input: Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">${dots.join('')}</svg>`) }]).png().toFile(`${TRY}/ship-${shape}.png`);
      console.log(shape, JSON.stringify(ship), w, h);
      continue;
    }
    await mkdir(new URL('../public/arrival/', import.meta.url), { recursive: true });
    for (const width of cam.sizes) {
      const file = await sharp(data).resize({ width }).avif({ quality: 56, effort: 8 }).toBuffer();
      await writeFile(new URL(`../public/arrival/ship-${shape}-${width}.avif`, import.meta.url), file);
      console.log(`ship-${shape}-${width}.avif`.padEnd(25), `${(file.length / 1024).toFixed(0)} KB`);
    }
  }
} finally {
  await browser.close();
  await server.close();
}
}

/**
 * The top of the earth for each shape, drawn here and not in a browser: from NASA's Blue Marble at
 * full size (npm run explore-data -- --fetch), in the light of the hangar's window (src/explore/hangar/
 * hall/light.ts, earth()), nine samples to a pixel. On black, for the arrival adds it to the sky.
 */
async function earths() {
  const RAW = new URL('../.cache/explore/', import.meta.url);
  const read = (name) => sharp(fileURLToPath(new URL(name, RAW)), { limitInputPixels: false }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const [{ data: clear, info }, { data: cloudy }] = await Promise.all([read('earth-clear.jpg'), read('earth-clouds.jpg')]);
  const TW = info.width, TH = info.height, cover = new Uint8Array(TW * TH);
  // How far every colour has moved from that of the ground towards white, as explore-data.mjs has it.
  for (let i = 0; i < TW * TH; i += 1) {
    let c = 1;
    for (let j = 0; j < 3; j += 1) {
      const s = clear[i * 3 + j] / 255, v = cloudy[i * 3 + j] / 255;
      c = Math.min(c, s > 0.9 ? (v > 0.9 ? 0.75 : 0) : (v - s * 1.08) / (1 - s * 1.08));
    }
    cover[i] = Math.round(255 * Math.min(1, Math.max(0, c - 0.04) / 0.9));
  }
  /** Bilinear, round the world and clamped at the poles. */
  const texel = (map, channels, u, v, out) => {
    const x = u * TW - 0.5, y = Math.min(TH - 1, Math.max(0, v * TH - 0.5)), x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const xa = ((x0 % TW) + TW) % TW, xb = (xa + 1) % TW, ya = y0, yb = Math.min(TH - 1, y0 + 1);
    for (let c = 0; c < channels; c += 1) {
      const a = map[(ya * TW + xa) * channels + c], b = map[(ya * TW + xb) * channels + c], d = map[(yb * TW + xa) * channels + c], e = map[(yb * TW + xb) * channels + c];
      out[c] = ((a * (1 - fx) + b * fx) * (1 - fy) + (d * (1 - fx) + e * fx) * fy) / 255;
    }
    return out;
  };
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const len = Math.hypot(...GLOBE.sun), sun = GLOBE.sun.map((v) => v / len), lat0 = (GLOBE.lat * Math.PI) / 180, cl = Math.cos(lat0), sl = Math.sin(lat0);
  const g = [0, 0, 0], w = [0];
  /** Light from a point on the disc, its edge at 1, y up. */
  const shade = (qx, qy, out) => {
    const r = Math.hypot(qx, qy), side = smooth(-0.75, 0.8, (qx * sun[0] + qy * sun[1]) / Math.max(r, 1e-4) + sun[2] * 0.55);
    // The air is drawn thinner than behind the window: here the earth is many times larger.
    const halo = (Math.exp(-Math.max(r - 1, 0) * 70) * 0.55 + Math.exp(-Math.max(r - 1, 0) * 22) * 0.1) * side * 1.35 * smooth(1.15, 1.06, r);
    if (r >= 1) {
      out[0] += 0.17 * halo; out[1] += 0.46 * halo; out[2] += halo;
      return;
    }
    // From a geostationary orbit, 6.61 radii from the middle
    const vl = Math.hypot(qx * 0.1531, qy * 0.1531, 1), vx = (qx * 0.1531) / vl, vy = (qy * 0.1531) / vl, vz = -1 / vl;
    const b = 6.61 * vz, t = -b - Math.sqrt(Math.max(b * b - 42.6921, 0)), nx = vx * t, ny = vy * t, nz = 6.61 + vz * t;
    // Where that is on the earth
    const ey = ny * cl + nz * sl, ez = -ny * sl + nz * cl, lat = Math.asin(Math.min(1, Math.max(-1, ey))), lon = (GLOBE.lon * Math.PI) / 180 + Math.atan2(nx, ez);
    const u = (((lon / (2 * Math.PI) + 0.5) % 1) + 1) % 1, v = 0.5 - lat / Math.PI;
    texel(clear, 3, u, v, g);
    texel(cover, 1, u, v, w);
    for (let c = 0; c < 3; c += 1) g[c] *= g[c];
    const sea = smooth(0.02, 0, g[0] - g[2] * 0.55), high = nx * sun[0] + ny * sun[1] + nz * sun[2], day = smooth(-0.16, 0.5, high), low = 1 - smooth(0.1, 0.75, high);
    const rim = 1 - Math.max(-(nx * vx + ny * vy + nz * vz), 0);
    const hx = sun[0] - vx, hy = sun[1] - vy, hz = sun[2] - vz, hl = Math.hypot(hx, hy, hz), glint = Math.max((nx * hx + ny * hy + nz * hz) / hl, 0) ** 140 * 0.22 * sea;
    const cloud = [0.93 + 0.07 * low * day * 0.8, 0.96 - 0.22 * low * day * 0.8, 1 - 0.5 * low * day * 0.8], k = w[0] * w[0] * (3 - 2 * w[0]) * 0.94, deep = [0.01, 0.052, 0.135], tint = [0.75, 0.72, 0.62], air = [0.1, 0.34, 0.86], far = [0.02, 0.05, 0.1];
    for (let c = 0; c < 3; c += 1) {
      const ground = (g[c] * 1.5 + 0.012) * (1 - sea) + (deep[c] + g[c] * 0.5) * sea + tint[c] * glint;
      out[c] += (ground * (1 - k) + cloud[c] * k) * day + air[c] * rim ** 2.6 * day * 1.1 + far[c] * rim * rim * 0.25;
    }
  };
  const film = (x) => { x *= 0.92; return Math.min(1, Math.max(0, (x * (2.35 * x + 0.04)) / (x * (2.2 * x + 0.62) + 0.12))); };
  const dir = TRY ?? fileURLToPath(new URL('../public/arrival/', import.meta.url));
  await mkdir(dir, { recursive: true });
  for (const [shape, e] of Object.entries(EARTH)) {
    const [l, t, r, b] = e.part, PW = Math.max(...e.sizes), PH = Math.round((PW * (b - t)) / (r - l)), px = new Uint8Array(PW * PH * 3), acc = [0, 0, 0];
    for (let y = 0; y < PH; y += 1) for (let x = 0; x < PW; x += 1) {
      acc[0] = acc[1] = acc[2] = 0;
      for (let i = 0; i < 9; i += 1) shade(l + ((x + ((i % 3) + 0.5) / 3) / PW) * (r - l), -(t + ((y + (Math.floor(i / 3) + 0.5) / 3) / PH) * (b - t)), acc);
      for (let c = 0; c < 3; c += 1) px[(y * PW + x) * 3 + c] = Math.round(255 * film((acc[c] / 9) * 0.82) ** (1 / 2.2));
    }
    const picture = sharp(px, { raw: { width: PW, height: PH, channels: 3 } });
    if (TRY) await picture.clone().png().toFile(`${dir}/earth-${shape}.png`);
    else for (const width of e.sizes) {
      const file = await picture.clone().resize({ width }).avif({ quality: 50, effort: 8 }).toBuffer();
      await writeFile(`${dir}/earth-${shape}-${width}.avif`, file);
      console.log(`earth-${shape}-${width}.avif`.padEnd(25), `${(file.length / 1024).toFixed(0)} KB`);
    }
    out[shape] = { ...out[shape], earth: { x: e.x, y: e.y, r: e.r, part: e.part, sizes: [...e.sizes].sort((p, q) => p - q) } };
  }
}
