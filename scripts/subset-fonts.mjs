#!/usr/bin/env node
/**
 * Cuts the heavy CJK heading faces down to the characters the headings use.
 *
 *   npm run fonts          rebuild public/fonts/hei-{sc,jp,kr}{,-explore}.woff2 and src/explore/hei.css,
 *                          and the letters of the opening, src/opening/{zhuhai,victoria}.woff2
 *   npm run fonts:check    report characters the committed files lack
 *
 * The Explore pages use many characters no other page has. Those stand in files of their own,
 * which src/explore/hei.css adds on these pages only, so the front page stays light.
 *
 * Run it after `npm run build && npm run i18n` when titles, labels or posts
 * changed. The sources (Noto Sans SC / JP / KR, SIL OFL 1.1) are downloaded
 * once into .cache/fonts and are not committed. If a character is missing the
 * browser falls back to the system face for that character, so a forgotten run
 * is a small visual mismatch, never a broken page.
 */
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { load } from 'cheerio';
import subsetFont from 'subset-font';

const CHECK = process.argv.includes('--check');
const DIST = 'dist', CACHE = '.cache/fonts', OUT = 'public/fonts', RECORDS = 'scripts/fonts', CSS = 'src/explore/hei.css';
const SOURCE = 'https://raw.githubusercontent.com/google/fonts/main/ofl';
const FACES = {
  zh: { out: 'hei-sc', family: 'QZ Hei SC', lang: 'zh-Hans', file: 'NotoSansSC.ttf', url: `${SOURCE}/notosanssc/NotoSansSC%5Bwght%5D.ttf` },
  ja: { out: 'hei-jp', family: 'QZ Hei JP', lang: 'ja', file: 'NotoSansJP.ttf', url: `${SOURCE}/notosansjp/NotoSansJP%5Bwght%5D.ttf` },
  ko: { out: 'hei-kr', family: 'QZ Hei KR', lang: 'ko', file: 'NotoSansKR.ttf', url: `${SOURCE}/notosanskr/NotoSansKR%5Bwght%5D.ttf` },
};

/** The two places of the opening, cut from Anybody at widths that make them equally long, and the
    digits of its counter. Vite writes files this small into the stylesheet, so they need no request
    of their own. */
const OPENING = {
  zhuhai: { letters: 'ZHUAI', wdth: 150, where: '.intro-word span:first-child' },
  victoria: { letters: 'VICTORA0123456789,km', wdth: 120, where: '.intro-word span + span, .intro-plate' },
};

/** Everything set in --font-display. Keep in step with the stylesheets. */
const DISPLAY = [
  'h1', 'h2', 'h3', 'h4', '.kind', '.key', '.btn', '.skip-link', '.back-link', '.sec-link', '.eyebrow',
  '.nav-links', '.menu-panel > a', '.footer-links', '.stop', '.note a', '.exp-go', '.contact-lead', '.filter-btn', '.dial', '.intro-corner:not(.intro-foot)',
  // The Explore pages and their section on the front page
  '.stage-up', '.stage-key', '.mark', '.range', '.more', '.rail-name b', '.hub-row b', '.live-page b', '.campus-note a', '.coasts-caption b',
  '.net-share-text', '.net-say', '.net-strip b', '.line-plan legend b', '.pad-hint', '.pad-clear', '.digits-say', '.digits-cap b',
  '.finder-names', '.shutter', '.finder-last', '.finder-films p', '.finder-strip', '.tele-form label', '.tele-code figcaption b',
  // The names of the paints come on when they are chosen. Until then they are on the keys.
  '.hangar-paints span', '.hangar-paints input',
].join(',');

/** CJK letters and punctuation, plus the dashes and quotes Chinese shares with Latin. */
const CHINESE = /[\u2014\u2018\u2019\u201c\u201d\u2026]/;
const CJK = /[\u2014\u2018\u2019\u201c\u201d\u2026\u1100-\u11ff\u2e80-\u303f\u3040-\u30ff\u3130-\u318f\u3400-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/u;

async function pages(dir, out = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await pages(path, out);
    else if (entry.name.endsWith('.html')) out.push(path);
  }
  return out;
}

const record = (name) => join(RECORDS, `${name}.txt`);
const read = async (name) => new Set(existsSync(record(name)) ? await readFile(record(name), 'utf8') : '');
/** U+4E00, U+4E8C-4E8D, … */
function ranges(list) {
  const codes = [...list].map((c) => c.codePointAt(0)).sort((a, b) => a - b), out = [];
  for (const c of codes) {
    if (out.length && out.at(-1)[1] === c - 1) out.at(-1)[1] = c;
    else out.push([c, c]);
  }
  const hex = (c) => c.toString(16).toUpperCase();
  return out.map(([a, b]) => `U+${hex(a)}${b > a ? `-${hex(b)}` : ''}`).join(', ');
}

let missing = 0;
for (const [name, { letters, wdth, where }] of Object.entries(OPENING)) {
  if (CHECK) {
    const $ = load(await readFile(join(DIST, 'index.html'), 'utf8')), used = new Set($(where).toArray().map((el) => ($(el).is('.intro-word *') ? $(el).text().toUpperCase() : $(el).text())).join('').replace(/\s/g, '')), lost = [...used].filter((c) => !letters.includes(c));
    missing += lost.length;
    console.log(`${`${name}.woff2`.padEnd(21)} ${used.size} characters in use, ${lost.length} missing${lost.length ? ` — ${lost.join('')}` : ''}`);
    continue;
  }
  const font = await subsetFont(await readFile(join(OUT, 'anybody.woff2')), letters, { targetFormat: 'woff2', variationAxes: { wght: 900, wdth }, keepFeatures: ['kern'], noHinting: true });
  await writeFile(`src/opening/${name}.woff2`, font);
  console.log(`${`${name}.woff2`.padEnd(21)} ${letters.length} characters, ${(font.length / 1024).toFixed(1)} KB`);
}
const css = ['/* Written by scripts/subset-fonts.mjs (npm run fonts): heading characters that only the Explore\n   pages use. Their files come first in the stack and say which characters they hold. */'];
for (const [lang, face] of Object.entries(FACES)) {
  const main = new Set(), explore = new Set();
  for (const file of await pages(join(DIST, lang))) {
    const $ = load(await readFile(file, 'utf8')), used = file.startsWith(join(DIST, lang, 'explore')) ? explore : main;
    $(DISPLAY).each((_, el) => {
      // Chinese dashes and quotes have a face of their own in global.css, which reads the main file.
      for (const c of $(el).is('input') ? $(el).attr('aria-label') : $(el).text()) if (CJK.test(c)) (CHINESE.test(c) ? main : used).add(c);
    });
  }
  if (main.size === 0) throw new Error(`No ${lang} headings in ${DIST}/${lang}; run npm run build && npm run i18n:offline first`);

  if (CHECK) {
    const have = await read(face.out), more = await read(`${face.out}-explore`);
    const gone = [...main].filter((c) => !have.has(c)), late = [...explore].filter((c) => !have.has(c) && !more.has(c));
    for (const [name, used, lost] of [[face.out, main, gone], [`${face.out}-explore`, explore, late]]) {
      missing += lost.length;
      console.log(`${`${name}.woff2`.padEnd(21)} ${used.size} characters in use, ${lost.length} missing${lost.length ? ` — ${lost.join('')}` : ''}`);
    }
    continue;
  }
  for (const c of main) explore.delete(c);

  const source = join(CACHE, face.file);
  if (!existsSync(source)) {
    await mkdir(CACHE, { recursive: true });
    console.log(`downloading ${face.file}`);
    const response = await fetch(face.url);
    if (!response.ok) throw new Error(`${face.url}: ${response.status}`);
    await writeFile(source, Buffer.from(await response.arrayBuffer()));
  }
  await mkdir(RECORDS, { recursive: true });
  for (const [name, used] of [[face.out, main], [`${face.out}-explore`, explore]]) {
    const list = [...used].sort().join(''), font = await subsetFont(await readFile(source), list, { targetFormat: 'woff2', variationAxes: { wght: 900 } });
    await writeFile(join(OUT, `${name}.woff2`), font);
    await writeFile(record(name), list);
    console.log(`${`${name}.woff2`.padEnd(21)} ${used.size} characters, ${(font.length / 1024).toFixed(1)} KB`);
  }
  css.push(`@font-face {
  font-family: "${face.family} Explore";
  src: url("/fonts/${face.out}-explore.woff2") format("woff2");
  font-weight: 700 900;
  font-display: swap;
  unicode-range: ${ranges(explore)};
}
html[lang="${face.lang}"] {
  --hei-explore: "${face.family} Explore";
}`);
}
if (!CHECK) await writeFile(CSS, `${css.join('\n')}\n`);
if (missing) {
  console.error('Run npm run fonts to add them.');
  process.exitCode = 1;
}
