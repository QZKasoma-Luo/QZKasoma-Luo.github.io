#!/usr/bin/env node
/**
 * Draws the stills of the Explore pages with the same code the live views use:
 *
 *   public/explore/<scene>-{wide,tall}-{day,night}.avif   first paint of a page
 *   public/explore/print-<scene>-{day,night}.avif         small print for the rail
 *   public/explore/sheet-<scene>.avif                     the same by night, larger, for the front page
 *   public/explore/hub-{wide,tall}-{day,night}.avif       the globe on the page above them all
 *   public/explore/machines-<machine>{,-s}.avif           one still and one key for each machine
 *   public/explore/hangar-<stop>-<day|night>.avif         the car on its table and at every cabin
 *   public/explore/hangar-<cabin>-s.avif                  a look into the cabin, for the résumé under the other pages
 *   public/explore/posters-<poster>{,-m,-s}.avif          every poster as a flat print, in three sizes
 *   public/explore/scenes-<place>-<day|night>{,-s}.avif   what the camera sees at each place, and the picture in it
 *
 * Run it after changing a scene in src/explore/. The outputs are committed, so CI
 * never needs a browser. Usage: npm run explore [-- scene scene …] [-- --prints]
 * With --prints only the prints and sheets are written.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { createServer } from 'vite';

const OUT = new URL('../public/explore/', import.meta.url);
await mkdir(OUT, { recursive: true });

/** `print` is the part of the wide still shown on prints and sheets, as fractions: x, y, width. */
const SCENES = {
  // The first print on the front page is two wide.
  hangar: { stops: ['car', 'campus', 'mill', 'line', 'bench', 'class', 'lab'], print: [0.3, 0.2, 0.68], sheet: 1.5 },
  campus: { print: [0.2, 0.14, 0.6] },
  bridge: { print: [0.22, 0.02, 0.62] },
  coasts: { print: [0.2, 0.06, 0.62] },
  // Always dark, so the stills exist for the night only. The print shows it busy.
  network: { print: [0.16, 0.0417, 0.7], dark: '#0a141b', busy: { flood: 14, guard: 5 } },
  line: { print: [0.06, 0.1, 0.62] },
  // 4,096 small things: fine grain costs a lot and shows little
  digits: { print: [0.2, 0.1, 0.6], quality: 36 },
  posters: { print: [0.08, 0.16, 0.8], quality: [44, 30], size: { tall: 960 }, flats: true },
  teleprinter: { print: [0.13, 0.33, 0.87], busy: { lines: ['HELLO FROM VICTORIA'], seconds: 3.2 }, size: { tall: 1280 } },
  // Always dark, one still for every screen shape
  machines: { print: [0.02, 0.1, 0.96], each: ['rov', 'debarker', 'card', 'phone', 'node', 'index'] },
  scenes: { places: ['strait', 'zhuhai', 'bridge', 'campus', 'line', 'seabed'], rail: 'bridge' },
  // Thousands of sharp dots cost far more than a soft picture, so there are fewer pixels of them
  hub: { quality: 30, size: { wide: 900, tall: 720 } },
};
const PRINTS = process.argv.includes('--prints'), wanted = process.argv.slice(2).filter((a) => !a.startsWith('-')), names = wanted.length ? wanted : Object.keys(SCENES);

const server = await createServer({ configFile: false, root: process.cwd(), logLevel: 'error', server: { port: 4391, strictPort: true, host: '127.0.0.1', hmr: false, watch: null }, appType: 'mpa' });
await server.listen();
const browser = await chromium.launch({ channel: 'chromium' });
const paper = { day: '#f5f5f3', night: '#14181c', sheet: '#1d242b' };
async function file(as, image, quality) {
  if (PRINTS && !/^(?:print|sheet)-/.test(as)) return;
  const data = await image.avif({ quality, effort: 6 }).toBuffer();
  await writeFile(new URL(`${as}.avif`, OUT), data);
  console.log(`${as.padEnd(26)} ${(data.length / 1024).toFixed(0).padStart(4)} KB`);
}
const small = { width: 336, height: 210, fit: 'cover' }, large = { width: 672, height: 420, fit: 'cover' };
async function open(width, height, scale) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale }), page = await context.newPage();
  page.on('pageerror', (e) => console.error(String(e)));
  await page.goto('http://127.0.0.1:4391/scripts/explore/index.html');
  await page.waitForFunction(() => window.shootExplore, null, { timeout: 60000 });
  return page;
}
async function shoot(page, order) {
  if (!(await page.evaluate((o) => window.shootExplore(o), order))) throw new Error(`${order.scene} did not render`);
  return page.screenshot({ omitBackground: true });
}
/** A scene with several things on one stage. */
async function set(name, { each, print }) {
  const scale = 2, width = 1100, page = await open(width, 800, scale), height = Math.round(width * (await page.evaluate((s) => window.tallExplore(s, 'wide'), name)));
  await page.setViewportSize({ width, height });
  for (const id of each) {
    const order = { scene: name, width, height, scale, look: 'wide', night: true }, png = await shoot(page, { ...order, state: { id } });
    await file(`${name}-${id}`, sharp(png).resize({ width: 1500 }), 48);
    const key = await sharp(await shoot(page, { ...order, state: { id, bare: true } })).trim({ threshold: 4 }).toBuffer();
    await file(`${name}-${id}-s`, sharp(key).resize({ width: 288, height: 240, fit: 'contain', background: '#0000' }).extend({ top: 16, bottom: 16, left: 16, right: 16, background: '#0000' }), 52);
    if (id !== each[0]) continue;
    const [x, y, w] = print.map((v, i) => Math.round(v * scale * (i === 1 ? height : width))), flat = await sharp(png).flatten({ background: '#1d252c' }).extract({ left: x, top: y, width: w, height: Math.round(w / 1.6) }).toBuffer();
    for (const tone of ['day', 'night']) await file(`print-${name}-${tone}`, sharp(flat).resize(small), 50);
    await file(`sheet-${name}`, sharp(flat).resize(large), 46);
  }
  await page.context().close();
}
/** The prints of a page: `print` of its wide still, small for the rail and larger for the front page. */
async function prints(name, { print: [x, y, w], dark, sheet = 1 }, png, tone) {
  const { width: W, height: H } = await sharp(png).metadata(), cut = { left: Math.round(x * W), top: Math.round(y * H), width: Math.round(w * W), height: Math.round((w * W) / 1.6) };
  cut.height = Math.min(cut.height, H - cut.top);
  const on = async (background) => sharp(await sharp(png).flatten({ background }).extract(cut).toBuffer());
  for (const as of dark ? ['day', 'night'] : [tone]) await file(`print-${name}-${as}`, (await on(dark ?? paper[tone])).resize(small), 50);
  if (tone === 'night') await file(`sheet-${name}`, (await on(dark ?? paper.sheet)).resize({ ...large, width: large.width * sheet, height: large.height * sheet }), 46);
}
/** One still of every stop of a page that looks at one hall from several sides, by day and by night. */
async function stops(name, scene) {
  const scale = 2, width = 1200, page = await open(width, 800, scale), height = Math.round(width * (await page.evaluate((s) => window.tallExplore(s, 'wide'), name)));
  await page.setViewportSize({ width, height });
  for (const place of scene.stops) for (const tone of ['day', 'night']) {
    const png = await shoot(page, { scene: name, width, height, scale, look: 'wide', night: tone === 'night', state: { place } });
    await file(`${name}-${place}-${tone}`, sharp(png).resize({ width: 1680 }), 40);
    if (place === scene.stops[0]) await prints(name, scene, png, tone);
  }
  const wide = 800, high = 500;
  await page.setViewportSize({ width: wide, height: high });
  for (const place of scene.stops.slice(1)) {
    const png = await shoot(page, { scene: name, width: wide, height: high, scale, look: 'wide', night: true, state: { place, close: true }, view: { span: 4.5, cx: 0.5, cy: 0.5 } });
    if (!PRINTS) await file(`${name}-${place}-s`, sharp(png).resize({ width: wide }), 46);
  }
  await page.context().close();
}
/** One still of every place by day and by night. The picture itself is the middle of it, 36 by 24 millimetres. */
async function places(name, { places: each, rail }) {
  const scale = 1.5, width = 1440;
  for (const id of each) {
    const page = await open(width, 800, scale), { w, h, x, y } = await page.evaluate((s) => window.lookExplore(s, 'wide'), name), height = Math.round((width * h) / w), per = (width * scale) / w;
    await page.setViewportSize({ width, height });
    const cut = { left: Math.round((x * w - 18) * per), top: Math.round((y * h - 12) * per), width: Math.round(36 * per), height: Math.round(24 * per) };
    for (const night of [false, true]) {
      const tone = night ? 'night' : 'day', png = await shoot(page, { scene: name, width, height, scale, look: 'wide', night, state: { id } });
      await file(`${name}-${id}-${tone}`, sharp(png).resize({ width: 1720 }), night ? 42 : 44);
      const picture = await sharp(png).extract(cut).toBuffer();
      await file(`${name}-${id}-${tone}-s`, sharp(picture).resize({ width: 480, height: 320, fit: 'cover' }), 46);
      if (id !== rail) continue;
      await file(`print-${name}-${tone}`, sharp(picture).resize(small), 50);
      if (night) await file(`sheet-${name}`, sharp(picture).resize(large), 46);
    }
    await page.context().close();
  }
}
async function flats(name) {
  const page = await open(400, 400, 1);
  for (const [id, url] of await page.evaluate(() => window.printPosters(1500))) {
    const png = Buffer.from(url.split(',')[1], 'base64');
    await file(`${name}-${id}`, sharp(png).resize({ width: 750 }), 46);
    await file(`${name}-${id}-m`, sharp(png).resize({ width: 420 }), 46);
    await file(`${name}-${id}-s`, sharp(png).resize({ width: 120 }), 50);
  }
  await page.context().close();
}
try {
  for (const name of names) {
    const scene = SCENES[name];
    if (!scene) throw new Error(`No scene called ${name}`);
    if (scene.each) {
      await set(name, scene);
      continue;
    }
    if (scene.places) {
      await places(name, scene);
      continue;
    }
    if (scene.stops) {
      await stops(name, scene);
      continue;
    }
    if (scene.flats) await flats(name);
    for (const look of ['wide', 'tall']) {
      const scale = 2, width = look === 'wide' ? 1400 : 780;
      const page = await open(width, 800, scale);
      const height = Math.round(width * (await page.evaluate(([s, l]) => window.tallExplore(s, l), [name, look])));
      await page.setViewportSize({ width, height });
      for (const night of scene.dark ? [true] : [false, true]) {
        const tone = night ? 'night' : 'day', order = { scene: name, width, height, scale, look, night }, png = await shoot(page, order);
        await file(`${name}-${look}-${tone}`, sharp(png).resize({ width: scene.size?.[look] ?? (look === 'wide' ? 1680 : 1080) }), (Array.isArray(scene.quality) ? scene.quality[night ? 1 : 0] : scene.quality) ?? (night ? 46 : 50));
        if (look === 'wide' && scene.print) await prints(name, scene, scene.busy ? await shoot(page, { ...order, state: scene.busy }) : png, tone);
      }
      await page.context().close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
