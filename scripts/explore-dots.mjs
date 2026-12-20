#!/usr/bin/env node
/**
 * Turns the model of every Explore page into some thousand dots for the hub:
 *
 *   public/explore/dots-<page>-<day|night>.bin
 *
 * The model is drawn with the page's own code. Then dots are pushed around on the
 * picture until each of them stands for the same amount of ink (weighted Voronoi
 * stippling), and every dot takes its colour and its distance from the picture.
 * By day a dot is dark on light, by night light on dark, so there are two sets.
 *
 * Run it after changing how a model looks. The outputs are committed.
 * Usage: npm run explore:dots [-- page page …]
 */
import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { createServer } from 'vite';

const OUT = new URL('../public/explore/', import.meta.url);
const N = 9000, WIDE = 1100;
/** Where a picture goes on the hub, in units: the globe is two units high. */
const ROOM = [2.62, 1.84];

/**
 * hues: colours a dot of this page may have besides ink. `dark`: the page is always dark, and with
 * `lit` its light counts as ink on paper too. soft: share of the frame over which a picture that
 * runs on beyond it thins out. wide: units across, where the page's own
 * view is too wide, and tall, cx, cy with it.
 * day, night: how much ink a brightness gets, as [none at, all at, exponent].
 */
const PAGES = {
  hangar: { hues: ['coral', 'blue'], state: { bare: true }, wide: 7.4, tall: 0.6, cx: 0.5, cy: 0.56, night: [0.04, 0.55, 0.62] },
  campus: { hues: ['yellow'], night: [0.15, 0.9, 0.85] },
  coasts: { hues: ['yellow', 'blue'] },
  bridge: { hues: ['yellow'], soft: 0.2, wide: 27, tall: 0.7, cy: 0.56 },
  machines: { hues: ['yellow', 'blue'], state: { id: 'rov' }, dark: true },
  network: { hues: ['yellow', 'blue'], dark: true, lit: true, soft: 0.2, wide: 33, tall: 20 / 33, cy: 0.5, day: [0.14, 0.75, 1.1], night: [0.14, 0.75, 1.1] },
  line: { hues: ['yellow', 'coral', 'blue', 'green'], night: [0.19, 0.8, 0.8] },
  digits: { hues: ['yellow'], night: [0.27, 0.8, 0.8] },
  posters: { hues: ['yellow', 'coral', 'blue'] },
  scenes: { hues: ['yellow'], scene: 'camera' },
  teleprinter: { hues: ['yellow'] },
};
const HUES = ['ink', 'yellow', 'coral', 'blue', 'green'];
const wanted = process.argv.slice(2).filter((a) => !a.startsWith('-')), names = wanted.length ? wanted : Object.keys(PAGES);

function random(seed) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 48271) >>> 0) % 0x7fffffff;
    return s / 0x7fffffff;
  };
}

/** Dots that each cover the same weight. Returns their places and, for every pixel, whose it is. */
function stipple(weight, w, h, n, rounds = 46) {
  const next = random(20260901), X = new Float64Array(n), Y = new Float64Array(n), sum = new Float64Array(w * h);
  let total = 0, inked = 0;
  for (let i = 0; i < w * h; i += 1) {
    total += weight[i];
    sum[i] = total;
    if (weight[i] > 0) inked += 1;
  }
  for (let k = 0; k < n; k += 1) {
    const t = ((k + next()) / n) * total;
    let a = 0, b = w * h - 1;
    while (a < b) {
      const m = (a + b) >> 1;
      if (sum[m] < t) a = m + 1;
      else b = m;
    }
    X[k] = (a % w) + next();
    Y[k] = Math.floor(a / w) + next();
  }
  const cell = Math.max(2, Math.sqrt(inked / n)), gw = Math.ceil(w / cell), gh = Math.ceil(h / cell), whose = new Int32Array(w * h).fill(-1);
  const clampX = (v) => Math.min(gw - 1, Math.max(0, Math.floor(v / cell))), clampY = (v) => Math.min(gh - 1, Math.max(0, Math.floor(v / cell)));
  for (let round = 0; round <= rounds; round += 1) {
    const head = new Int32Array(gw * gh).fill(-1), link = new Int32Array(n), mass = new Float64Array(n), sx = new Float64Array(n), sy = new Float64Array(n);
    for (let k = 0; k < n; k += 1) {
      const c = clampY(Y[k]) * gw + clampX(X[k]);
      link[k] = head[c];
      head[c] = k;
    }
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const i = y * w + x, q = weight[i];
      if (q <= 0) continue;
      const px = x + 0.5, py = y + 0.5, cx = clampX(px), cy = clampY(py);
      let best = Infinity, who = -1;
      for (let ring = 0; ring < 16; ring += 1) {
        if (who >= 0 && ring > 1 && ((ring - 1) * cell) ** 2 > best) break;
        for (let gy = Math.max(0, cy - ring); gy <= Math.min(gh - 1, cy + ring); gy += 1) {
          const rim = gy === cy - ring || gy === cy + ring;
          for (let gx = cx - ring; gx <= cx + ring; gx += rim || !ring ? 1 : 2 * ring) {
            if (gx < 0 || gx >= gw) continue;
            for (let k = head[gy * gw + gx]; k >= 0; k = link[k]) {
              const d = (X[k] - px) ** 2 + (Y[k] - py) ** 2;
              if (d < best) {
                best = d;
                who = k;
              }
            }
          }
        }
      }
      whose[i] = who;
      if (who < 0) continue;
      mass[who] += q;
      sx[who] += q * px;
      sy[who] += q * py;
    }
    if (round === rounds) return { X, Y, whose };
    // A step beyond the centre settles in fewer rounds.
    const over = round < rounds - 8 ? 1.5 : 1;
    for (let k = 0; k < n; k += 1) {
      if (!mass[k]) continue;
      X[k] = Math.min(w - 0.01, Math.max(0, X[k] + (sx[k] / mass[k] - X[k]) * over));
      Y[k] = Math.min(h - 0.01, Math.max(0, Y[k] + (sy[k] / mass[k] - Y[k]) * over));
    }
  }
}

/** Hue angle and strength of a colour, the way an eye sees it (OKLab). */
function eye(r, g, b) {
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), [R, G, B] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122 * R + 0.5363 * G + 0.0515 * B), m = Math.cbrt(0.2119 * R + 0.6807 * G + 0.1074 * B), s = Math.cbrt(0.0883 * R + 0.2817 * G + 0.63 * B);
  const A = 1.978 * l - 2.4286 * m + 0.4506 * s, q = 0.0259 * l + 0.7828 * m - 0.8087 * s;
  return { chroma: Math.hypot(A, q), angle: ((Math.atan2(q, A) * 180) / Math.PI + 360) % 360 };
}
function hue(r, g, b, allowed) {
  const { chroma, angle } = eye(r, g, b);
  // Water is pale, so blue counts early.
  if (chroma < (angle > 188 && angle < 312 ? 0.032 : 0.055)) return 0;
  const name = angle < 12 || angle > 312 ? 'coral' : angle < 58 ? (allowed.includes('coral') ? 'coral' : 'yellow') : angle < 125 ? 'yellow' : angle < 188 ? 'green' : 'blue';
  if (name === 'yellow' && chroma < 0.08) return 0;
  return allowed.includes(name) ? HUES.indexOf(name) : 0;
}

function dots(png, relief, page, night) {
  const { data, info } = png, w = info.width, h = info.height, depth = Buffer.from(relief.data, 'base64');
  const { hues, soft = 0, dark = false, lit = false } = page, light = night || lit, [lo, hi, power] = page[night ? 'night' : 'day'] ?? (light ? [0.1, 0.95, 0.72] : [0.04, 0.95, 0.72]);
  const tone = new Float32Array(w * h), weight = new Float32Array(w * h), kept = new Float32Array(w * h).fill(1);
  const rim = (v) => { const t = Math.min(1, Math.max(0, v / soft)); return t * t * (3 - 2 * t); };
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = y * w + x, a = data[i * 4 + 3] / 255;
    if (a < 0.25) continue;
    const lum = (0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2]) / 255, v = light ? lum * a : 1 - (lum * a + (1 - a));
    tone[i] = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
    // Yellow is nearly as light as paper. It gets ink for its colour.
    if (!light && hues.includes('yellow') && data[i * 4] > 140 && data[i * 4 + 1] > 100 && data[i * 4 + 2] < data[i * 4 + 1] * 0.6) tone[i] = Math.max(tone[i], 0.6 * a);
    const fade = soft ? rim(Math.min(x, w - x) / w) * rim((Math.min(y, h - y) / h) * 1.1) : 1;
    kept[i] = fade;
    tone[i] *= fade;
    weight[i] = tone[i] > 0.015 ? tone[i] ** power * fade : 0;
  }
  const { X, Y, whose } = stipple(weight, w, h, N);

  // What every dot stands for: its ink, its colour, and the nearest thing that gave it ink
  const area = new Float64Array(N), ink = new Float64Array(N), most = new Float64Array(N), rgb = new Float64Array(N * 3), far = new Float64Array(N).fill(-Infinity);
  for (let i = 0; i < w * h; i += 1) {
    const k = whose[i];
    if (k < 0) continue;
    area[k] += 1;
    ink[k] += tone[i];
    most[k] = Math.max(most[k], tone[i]);
  }
  const share = new Float64Array(N);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = y * w + x, k = whose[i];
    if (k < 0 || tone[i] < most[k] * 0.55) continue;
    for (let c = 0; c < 3; c += 1) rgb[k * 3 + c] += data[i * 4 + c] / 255;
    share[k] += 1;
    const j = ((h - 1 - y) * w + x) * 2, v = ((depth[j] * 256 + depth[j + 1]) / 65535) * 2 - 1;
    if (v > -0.999) far[k] = Math.max(far[k], v);
  }
  const good = Array.from({ length: N }, (_, k) => k).filter((k) => area[k] > 0);
  const edge = (list, at) => { const s = good.map((k) => list[k]).sort((a, b) => a - b); return s[Math.round(at * (s.length - 1))]; };
  const box = [edge(X, 0.001), edge(X, 0.999), edge(Y, 0.001), edge(Y, 0.999)], per = Math.max((box[1] - box[0]) / ROOM[0], (box[3] - box[2]) / ROOM[1]);
  const cx = (box[0] + box[1]) / 2, cy = (box[2] + box[3]) / 2, world = (relief.dist * h) / relief.span / per;
  const known = good.map((k) => far[k]).filter(Number.isFinite).sort((a, b) => a - b), middle = known[known.length >> 1], z = (k) => (Number.isFinite(far[k]) ? far[k] : middle);
  const n = good.length, out = { n, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), r: new Float32Array(n), hue: new Uint8Array(n) };
  good.forEach((k, i) => {
    const tint = hue(rgb[k * 3] / share[k], rgb[k * 3 + 1] / share[k], rgb[k * 3 + 2] / share[k], hues);
    out.x[i] = (X[k] - cx) / per;
    out.y[i] = (cy - Y[k]) / per;
    out.z[i] = Math.min(1.5, Math.max(-1.5, (z(k) - middle) * world));
    // Where a picture thins out, the dots grow rare, not large.
    const thin = kept[Math.min(w * h - 1, Math.floor(Y[k]) * w + Math.floor(X[k]))];
    out.r[i] = Math.sqrt((Math.min(1, (ink[k] / area[k]) * (dark && !night ? 1.15 : 1.35)) * area[k] * thin) / Math.PI) / per;
    out.hue[i] = tint;
  });
  return out;
}

const server = await createServer({ configFile: false, root: process.cwd(), logLevel: 'error', server: { port: 4392, strictPort: true, host: '127.0.0.1', hmr: false, watch: null }, appType: 'mpa' });
await server.listen();
const browser = await chromium.launch({ channel: 'chromium' });
const { pack, unpack } = await server.ssrLoadModule('/src/explore/hub/pack.ts');
let bytes = 0;
try {
  for (const name of names) {
    const page = PAGES[name];
    if (!page) throw new Error(`No page called ${name}`);
    const scene = page.scene ?? name, tab = await (await browser.newContext({ viewport: { width: WIDE, height: 800 }, deviceScaleFactor: 1 })).newPage();
    tab.on('pageerror', (e) => console.error(String(e)));
    await tab.goto('http://127.0.0.1:4392/scripts/explore/index.html');
    await tab.waitForFunction(() => window.shootExplore, null, { timeout: 60000 });
    const height = Math.round(WIDE * (page.tall ?? (scene === 'camera' ? 2 / 3 : await tab.evaluate((s) => window.tallExplore(s, 'wide'), scene))));
    await tab.setViewportSize({ width: WIDE, height });
    for (const night of [false, true]) {
      const order = { scene, width: WIDE, height, scale: 1, look: 'wide', night: page.dark ? true : night, state: page.state, view: page.wide && { span: (height / WIDE) * page.wide, cy: page.cy, ...(page.cx && { cx: page.cx }) } };
      if (!(await tab.evaluate((o) => window.shootExplore(o), order))) throw new Error(`${scene} did not render`);
      const relief = await tab.evaluate(() => window.reliefExplore());
      const png = await sharp(await tab.screenshot({ omitBackground: true })).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const set = dots(png, relief, page, night), data = await pack(set), back = await unpack(data.buffer.slice(data.byteOffset, data.byteOffset + data.length));
      if (back.n !== set.n) throw new Error(`${name}: ${back.n} of ${set.n} dots came back`);
      await writeFile(new URL(`dots-${name}-${night ? 'night' : 'day'}.bin`, OUT), data);
      bytes += data.length;
      const count = HUES.map((h, i) => `${h} ${set.hue.filter((v) => v === i).length}`).filter((t) => !t.endsWith(' 0')).join(', ');
      console.log(`${`dots-${name}-${night ? 'night' : 'day'}`.padEnd(22)} ${(data.length / 1024).toFixed(0).padStart(3)} KB  ${set.n}: ${count}; deep ${Math.min(...set.z).toFixed(2)}…${Math.max(...set.z).toFixed(2)}`);
    }
    await tab.context().close();
  }
  console.log(`${(bytes / 1024).toFixed(0)} KB in all`);
} finally {
  await browser.close();
  await server.close();
}
