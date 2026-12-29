#!/usr/bin/env node
/**
 * Screenshots for the project pages, copied in from the project's own folder:
 *
 *   public/images/projects/<project>/<name>.{avif,webp}     1280 × 720
 *   public/images/projects/<project>/<name>-s.{avif,webp}   640 × 360
 *
 * Every shot is cropped to 16:9 around its centre, so the pages can lay them out
 * without knowing their sizes. The originals stay where they were made (the game's
 * repository is private); only these small copies are committed.
 *
 * Usage: npm run shots [-- <project>]. LIUXI=<folder> if the game is not in ~/projects/liuxi.
 * Which shot is which, with its caption, is in the project's Markdown file (`shots`).
 */
import { access, mkdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

const SOURCES = {
  liuxi: {
    root: process.env.LIUXI || join(homedir(), 'projects/liuxi'),
    files: {
      glide: 'docs/screenshots/2026-12-27/r22_rim_大风送上来.jpg',
      bell: 'docs/screenshots/2026-12-27/r22_feel_浊钟.jpg',
      rim: 'docs/screenshots/2026-12-27/r22_rim_全景_南边_傍晚.jpg',
      wingrest: 'docs/screenshots/2026-12-27/r21_ab_a_h13.jpg',
      valley: 'docs/screenshots/2026-12-27/r21_ground_landmark_wheel.jpg',
      cliff: 'docs/screenshots/2026-12-27/r21_relax_坐3黄昏_望风崖.jpg',
      soundbox: 'docs/screenshots/2026-12-27/r21_under_hall.jpg',
      sketchbook: 'docs/screenshots/2026-12-27/r21_book_画册_一对.jpg',
    },
  },
};

/** Width, AVIF quality, and the WebP quality for browsers without AVIF. */
const SIZES = [
  { suffix: '', width: 1280, avif: 58, webp: 80 },
  { suffix: '-s', width: 640, avif: 52, webp: 76 },
];

const { default: sharp } = await import('sharp');
const only = process.argv[2];
let failed = 0;

for (const [project, { root, files }] of Object.entries(SOURCES)) {
  if (only && only !== project) continue;
  const out = new URL(`../public/images/projects/${project}/`, import.meta.url);
  await mkdir(out, { recursive: true });
  for (const [name, file] of Object.entries(files)) {
    const path = join(root, file);
    try {
      await access(path);
    } catch {
      console.error(`missing ${project}/${name}: ${path}`);
      failed += 1;
      continue;
    }
    const { width, height } = await sharp(path).metadata();
    // The largest 16:9 frame that fits, centred.
    const w = Math.min(width, Math.round((height * 16) / 9)), h = Math.round((w * 9) / 16);
    const frame = { left: Math.floor((width - w) / 2), top: Math.floor((height - h) / 2), width: w, height: h };
    if (w < SIZES[0].width) console.warn(`${project}/${name} is only ${w}px wide; it will be enlarged`);
    const sizes = [];
    for (const size of SIZES) {
      const image = sharp(path).extract(frame).resize(size.width, Math.round((size.width * 9) / 16), { kernel: 'lanczos3' });
      const avif = await image.clone().avif({ quality: size.avif, effort: 6 }).toBuffer();
      const webp = await image.clone().webp({ quality: size.webp, effort: 6 }).toBuffer();
      await writeFile(new URL(`${name}${size.suffix}.avif`, out), avif);
      await writeFile(new URL(`${name}${size.suffix}.webp`, out), webp);
      sizes.push(`${size.width}px avif ${(avif.length / 1024).toFixed(0)} KB webp ${(webp.length / 1024).toFixed(0)} KB`);
    }
    console.log(`${project}/${name}  ${width}×${height} → ${sizes.join(' · ')}`);
  }
}
if (failed) process.exit(1);
