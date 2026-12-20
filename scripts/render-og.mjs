#!/usr/bin/env node
/**
 * Rebuilds public/og.png, the 1200 × 630 card shown when the site is shared.
 * The card is the real home page with the controls taken away, so it always
 * matches the site. Build and serve first, as for the other QA scripts:
 *
 *   npm run build && npm run i18n:offline
 *   (serve dist/ on 127.0.0.1:4322)
 *   npm run og
 */
import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import sharp from 'sharp';

const base = process.env.BASE_URL || 'http://127.0.0.1:4322/';
const size = { width: 1200, height: 630 };

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: size, deviceScaleFactor: 2, colorScheme: 'light', reducedMotion: 'reduce' });
await page.goto(new URL('?intro=off', base).href, { waitUntil: 'networkidle' });
await page.addStyleTag({
  content: `
    .site-header, .track, .notes, .plate, .hero-pins, .hero-actions .btn-ghost, .hero-actions svg, .section, .research, footer { display: none !important; }
    html, body { overflow: hidden !important; }
    .hero { height: ${size.height}px; margin: 0 !important; border: 0 !important; }
    .hero-view { --cx: 74.5 !important; --zoom: 1; }
    .hero-grid { display: flex !important; flex-direction: column; align-items: flex-start; height: 100% !important; padding: 62px 64px 54px !important; margin: 0; width: 100%; max-width: none; }
    .hero-copy { margin: 0 !important; width: auto; }
    .hero-copy h1 { font-size: 126px !important; }
    .hero-place { margin-top: 30px !important; font-size: 17px !important; }
    .lead { max-width: 20em !important; margin-top: 16px !important; font-size: 22px !important; line-height: 1.42 !important; }
    .hero-actions { margin-top: auto !important; align-items: center; gap: 22px !important; }
    .hero-actions::after { content: "qzkasoma-luo.github.io"; font: 600 14px var(--font-mono); }
  `,
});
await page.evaluate(() => {
  document.querySelector('.lead').textContent = 'Working where security, privacy, and software engineering meet.';
  return document.fonts.ready;
});
await page.waitForTimeout(400);
const shot = await page.screenshot({ clip: { x: 0, y: 0, ...size } });
await browser.close();

const card = await sharp(shot).resize(size.width, size.height, { kernel: 'lanczos3' }).png({ palette: true, colours: 200, effort: 10 }).toBuffer();
await writeFile(new URL('../public/og.png', import.meta.url), card);
console.log(`og.png ${(card.length / 1024).toFixed(0)} KB`);
