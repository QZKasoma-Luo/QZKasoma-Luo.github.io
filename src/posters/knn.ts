// k-nearest neighbours: one unknown digit, the distances measured from it, the
// sorted distances underneath. The only figure quoted is the project's own.
import { bars, hatch, n, note, random, trim, word } from './press';
import type { Poster } from './press';

const paper = '#ffe900', ink = '#15181b', accent = '#ff5a3c';

/** Digits as short pen strokes on a 10 × 14 field. */
const PEN: Record<number, string> = {
  0: 'M5 1C1 1 1 13 5 13S9 1 5 1', 1: 'M3 3 5.5 1V13', 2: 'M2 4C2 0 8 0 8 4S3 9 2 13H8.5', 3: 'M2 2C8-1 9 6 5 6.5 10 7 8.5 14 2 12.5',
  4: 'M6.5 13V1L1.5 9H9', 5: 'M8 1H3L2.6 6C9 4.5 9.5 13 2 12.6', 6: 'M7.5 1C1 4 1 13 5 13S8 6.5 2.4 8', 7: 'M2 1.5H8.4L4 13', 8: 'M5 6.6C1 5 2 1 5 1S9 5 5 6.6 1 13 5 13 9 8.4 5 6.6', 9: 'M7.6 5.4C2 9 1 1 5 1S8.6 6 6.6 13',
};

export function knn(): Poster {
  const r = random(9665), q = { x: 262, y: 318 };
  const points: { x: number; y: number; d: number; v: number }[] = [];
  for (let tries = 0; points.length < 92 && tries < 9000; tries += 1) {
    const x = 42 + r() * 416, y = 152 + r() * 336, d = Math.hypot(x - q.x, y - q.y);
    if (d < 58 || points.some((p) => Math.hypot(p.x - x, p.y - y) < 31)) continue;
    const same = r() < Math.exp(-d / 96) * 1.15;
    points.push({ x, y, d, v: same ? 8 : Math.floor(r() * 10) });
  }
  points.sort((a, b) => a.d - b.d);
  const near = points.slice(0, 7), reach = near[6].d + 13;
  // Six of the seven agree; the odd one out is why k is not 1.
  near.forEach((p, i) => { p.v = i === 3 ? 3 : 8; });
  // Digits are drawn once and reused; a group sets their size and colour.
  const pens = Object.entries(PEN).map(([v, d]) => `<path id="knn-${v}" d="${d}"/>`).join('');
  const digits = (set: { x: number; y: number; v: number }[], s: number, stroke: string, w: number) =>
    `<g transform="scale(${s})" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${set.map((p) => `<use href="#knn-${p.v}" x="${n(p.x / s - 5)}" y="${n(p.y / s - 7)}"/>`).join('')}</g>`;
  const rings = [reach, reach + 42, reach + 84, reach + 126].map((v, i) => `<circle cx="${q.x}" cy="${q.y}" r="${n(v)}" fill="${i ? 'none' : paper}" stroke="${ink}" stroke-width="${i ? 1.1 : 2.6}" ${i ? 'stroke-dasharray="1.5 6" stroke-linecap="round"' : ''}/>`).join('');
  const far = digits(points.slice(7), 1.4, ink, 1.15);
  const links = `<path d="${near.map((p) => `M${q.x} ${q.y}L${n(p.x)} ${n(p.y)}`).join('')}" stroke="${ink}" stroke-width="2.4"/>`;
  const close = near.map((p) => `<circle cx="${n(p.x)}" cy="${n(p.y)}" r="15.5" fill="${p.v === 8 ? ink : accent}"/>`).join('')
    + digits(near.filter((p) => p.v === 8), 1.5, paper, 1.5) + digits(near.filter((p) => p.v !== 8), 1.5, '#fff', 1.5);
  // Distances before and after the sort
  const list = points.slice(0, 58), mixed = [...list].sort((a, b) => Math.sin(a.x * 7.1 + a.y) - Math.sin(b.x * 7.1 + b.y));
  const row = (set: typeof list, from: number, y: number, h: number, stroke: string) =>
    `<path d="${set.map((p, i) => `M${n(42.2 + (from + i) * 7.25)} ${y}v-${n((p.d / 250) * h)}`).join('')}" stroke="${stroke}" stroke-width="4.4"/>`;
  return {
    paper, ink, accent,
    art: `${trim(ink)}
      ${word('KNN', 34, 138, 124, 432, ink)}
      <path d="M40 152H460" stroke="${ink}" stroke-width="2"/>
      <defs>${pens}<clipPath id="knn-field"><rect x="30" y="153" width="440" height="349"/></clipPath></defs>
      <g clip-path="url(#knn-field)">${far}${rings}${links}${close}
      <rect x="${q.x - 27}" y="${q.y - 27}" width="54" height="54" fill="#fff" stroke="${ink}" stroke-width="3"/>${digits([{ ...q, v: 8 }], 2.9, ink, 1.55)}</g>
      <path d="M40 503H460" stroke="${ink}" stroke-width="2"/>
      <g opacity=".34">${row(mixed, 0, 560, 47, ink)}</g>${row(list.slice(0, 7), 0, 619, 50, accent)}${row(list.slice(7), 7, 619, 50, ink)}
      ${bars('MNIST', 40, 641, 98, 26, ink)}
      ${note('96.65%', 156, 652, ink)}${note('10,000 test images', 156, 667, ink)}${note('CUDA C++', 326, 652, ink)}${note('2024', 326, 667, ink)}
      ${hatch(412, 643, ink)}`,
  };
}
