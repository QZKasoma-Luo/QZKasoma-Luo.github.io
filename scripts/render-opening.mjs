#!/usr/bin/env node
/**
 * Draws the ship of the opening (scripts/explore/ship.ts) from behind, on nothing, as the camera of
 * the opening sees it. Twice: from port and high for a wide screen, and nearly from straight behind
 * for a tall one, where the road has to vanish above the ship.
 *
 *   public/opening/ship-<shape>-<width>.avif   the ship, cut to itself, with its alpha
 *   src/opening/ship.json                      for each shape: where in its picture the road vanishes,
 *                                              and where its engines and its lights are
 *
 * The opening draws the road, the stars and the light round the picture with the same camera, so a
 * change here needs none there. Usage: npm run opening. TRY=<folder> writes PNGs there instead, with
 * the marks drawn in.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { createServer } from 'vite';

// The camera, in the ship's world, where the road runs along −z at y = 0 and the stern stands at
// z = 0. It looks straight down the road, from `back` behind the stern, `side` to port of the middle
// and `y` above the road. `f` is its focal length and `v` the point where the road vanishes, both in
// pixels of the frame.
const SHAPES = {
  wide: { side: 7, y: 5.4, back: 11, f: 3800, v: [-900, 560], sizes: [1400, 760] },
  tall: { side: 1.2, y: 9.5, back: 12, f: 4400, v: [1300, -300], sizes: [1000] },
};
const AHEAD = 10, W = 1600, H = 1600, SCALE = 2;
const TRY = process.env.TRY;

const server = await createServer({ configFile: false, root: process.cwd(), logLevel: 'error', server: { port: 4392, strictPort: true, host: '127.0.0.1', hmr: false, watch: null }, appType: 'mpa' });
await server.listen();
const browser = await chromium.launch({ channel: 'chromium' });
const ships = {};
try {
  const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: SCALE })).newPage();
  page.on('pageerror', (e) => console.error(String(e)));
  await page.goto('http://127.0.0.1:4392/scripts/explore/index.html');
  await page.waitForFunction(() => window.shootExplore, null, { timeout: 90000 });
  const marks = await page.evaluate(() => import('/scripts/explore/ship.ts').then((m) => m.MARKS));
  for (const [shape, cam] of Object.entries(SHAPES)) {
    const eye = [-cam.side, cam.y, cam.back], [vx, vy] = cam.v;
    /** A point of the world on the frame, in device pixels. */
    const frame = ([x, y, z]) => [vx + (cam.f * (x - eye[0])) / (eye[2] - z), vy - (cam.f * (y - eye[1])) / (eye[2] - z)];
    const view = { target: [eye[0], eye[1], eye[2] - AHEAD], yaw: 0, pitch: 0, dist: AHEAD, near: 1, far: 200, span: (AHEAD * H * SCALE) / cam.f, cx: vx / (W * SCALE), cy: vy / (H * SCALE) };
    if (!(await page.evaluate((o) => window.shootExplore(o), { scene: 'ship', width: W, height: H, scale: SCALE, view }))) throw new Error('The ship did not render');
    const png = await page.screenshot({ omitBackground: true });
    const { data, info } = await sharp(png).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true });
    const left = -info.trimOffsetLeft, top = -info.trimOffsetTop, w = info.width, h = info.height;
    if (!left || !top || left + w >= W * SCALE || top + h >= H * SCALE) console.warn(`${shape}: the ship touches the edge of the frame`);
    const at = ([x, y]) => [+((x - left) / w).toFixed(4), +((y - top) / h).toFixed(4)];
    const ship = { aspect: +(w / h).toFixed(4), vp: at(cam.v), f: +(cam.f / w).toFixed(4), eye: cam.y, side: cam.side, back: cam.back, sizes: [...cam.sizes].sort((a, b) => a - b) };
    for (const [k, list] of Object.entries(marks)) ship[k] = list.map((p) => at(frame(p)));
    ships[shape] = ship;
    if (TRY) {
      await mkdir(TRY, { recursive: true });
      const colors = { engines: '#0ff', pods: '#f0f', red: '#f00', green: '#0f0', strobes: '#ff0' };
      const dots = Object.entries(colors).flatMap(([k, color]) => ship[k].map((p) => `<circle cx="${p[0] * w}" cy="${p[1] * h}" r="10" fill="none" stroke="${color}" stroke-width="4"/>`));
      await sharp(data).flatten({ background: '#0b1020' }).composite([{ input: Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">${dots.join('')}</svg>`) }]).png().toFile(`${TRY}/ship-${shape}.png`);
      await writeFile(`${TRY}/ship-${shape}-alpha.png`, data);
      console.log(shape, JSON.stringify(ship), w, h);
      continue;
    }
    await mkdir(new URL('../public/opening/', import.meta.url), { recursive: true });
    for (const width of cam.sizes) {
      const out = await sharp(data).resize({ width }).avif({ quality: 56, effort: 8 }).toBuffer();
      await writeFile(new URL(`../public/opening/ship-${shape}-${width}.avif`, import.meta.url), out);
      console.log(`ship-${shape}-${width}.avif`.padEnd(25), `${(out.length / 1024).toFixed(0)} KB`);
    }
  }
  if (TRY) await writeFile(`${TRY}/ship.json`, `${JSON.stringify(ships)}\n`);
  else await writeFile(new URL('../src/opening/ship.json', import.meta.url), `${JSON.stringify(ships)}\n`);
} finally {
  await browser.close();
  await server.close();
}
