// Films the opening for docs/media: the ship cruises a while, a click sends it off, and the film ends
// a moment after the page is there. Convert the .webm files to .mp4 with ffmpeg afterwards.
import { chromium } from 'playwright';
import { mkdir, rm } from 'node:fs/promises';

const base = process.env.BASE_URL || 'http://127.0.0.1:4322/';
const outDir = 'docs/media';
const tmpDir = '/tmp/qz-intro-video';
await mkdir(outDir, { recursive: true });
await rm(tmpDir, { recursive: true, force: true });
await mkdir(tmpDir, { recursive: true });

const browser = await chromium.launch();
const shots = [
  { name: 'desktop', viewport: { width: 1440, height: 900 } },
  { name: 'mobile', viewport: { width: 390, height: 844 } },
];

for (const shot of shots) {
  const context = await browser.newContext({
    viewport: shot.viewport,
    recordVideo: { dir: tmpDir, size: shot.viewport },
  });
  const page = await context.newPage();
  await page.goto(base, { waitUntil: 'load' });
  await page.waitForFunction(() => document.getElementById('qz-intro')?.dataset.ship, null, { timeout: 20000 });
  await page.waitForTimeout(2200);
  await page.mouse.click(shot.viewport.width / 2, shot.viewport.height / 2);
  await page.waitForFunction(() => !document.getElementById('qz-intro'), null, { timeout: 12000 });
  await page.waitForTimeout(700);
  const video = page.video();
  await context.close();
  const path = `${outDir}/opening-${shot.name}.webm`;
  await video.saveAs(path);
  console.log(path);
}

await browser.close();
