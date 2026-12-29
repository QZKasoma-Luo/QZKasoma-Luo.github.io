// Which project gets which poster. A project without its own still gets one,
// generated from its name, so adding a Markdown file is enough.
import { fbm } from '../scene/math';
import { bars, hatch, n, note, random, trim, word } from './press';
import type { Poster } from './press';
import { knn } from './knn';
import { line } from './line';
import { liuxi } from './liuxi';
import { pigy } from './pigy';
import { rag } from './rag';

const own: Record<string, () => Poster> = {
  'cuda-knn': knn,
  liuxi,
  pigy,
  'changeover-dashboard': line,
  'rag-demo': rag,
};

function generic(id: string, title: string, year: number): Poster {
  const seed = [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7), r = random(seed);
  const [paper, ink, accent] = [['#f0f1ec', '#15181b', '#ff5a3c'], ['#1b2127', '#f1f4f5', '#ffef00'], ['#ffe900', '#15181b', '#1f4fd8'], ['#cfe3e8', '#15181b', '#ff5a3c']][seed % 4];
  // A dot screen over a noise field, with one solid disc behind it.
  const ox = r() * 40, oy = r() * 40, disc = { x: 130 + r() * 240, y: 260 + r() * 120, r: 74 + r() * 40 };
  const sizes = Array.from({ length: 9 }, () => '');
  for (let j = 0; j < 44; j += 1) for (let i = 0; i < 40; i += 1) {
    const x = 45 + i * 10.5 + (j % 2 ? 5.25 : 0), y = 172 + j * 10.4;
    if (x > 458) continue;
    const v = fbm(ox + i * 0.085, oy + j * 0.085, 4), k = Math.round(Math.min(1, Math.max(0, (v - 0.34) * 3)) * 8);
    if (k) sizes[k] += `M${n(x)} ${n(y)}h0`;
  }
  const field = `<circle cx="${n(disc.x)}" cy="${n(disc.y)}" r="${n(disc.r)}" fill="${accent}"/>${sizes.map((d, k) => (d ? `<path d="${d}" stroke="${ink}" stroke-width="${n(k * 1.28)}" stroke-linecap="round"/>` : '')).join('')}`;
  const name = (title.match(/[A-Za-z0-9]{2,7}/)?.[0] ?? id.slice(0, 6)).toUpperCase();
  return {
    paper, ink, accent,
    art: `${trim(ink)}${word(name, 34, 138, 124, 432, ink)}<path d="M40 152H460" stroke="${ink}" stroke-width="2"/>${field}${bars(name, 40, 641, 98, 26, ink)}${note(String(year), 156, 660, ink)}${hatch(412, 643, accent)}`,
  };
}

/** Two decimals are plenty on a 500-unit sheet; longer fractions only add weight to the page. */
const tidy = (art: string) => art.replace(/\d+\.\d{3,}/g, (v) => String(Math.round(Number(v) * 100) / 100));

export function poster(id: string, title: string, year: number): Poster {
  const sheet = own[id]?.() ?? generic(id, title, year);
  return { ...sheet, art: tidy(sheet.art) };
}
