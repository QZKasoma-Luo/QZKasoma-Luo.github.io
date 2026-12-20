// Retrieval-augmented generation: pages, the few passages that were found, and
// the answer they feed. Still being built, so the title is only an outline.
import { bars, hatch, n, note, random, trim, word } from './press';
import type { Poster } from './press';

const paper = '#1f4fd8', ink = '#eef3ff', accent = '#ffef00';

export function rag(): Poster {
  const r = random(404), hits = new Set(['1-1', '3-0', '4-2']);
  let sheets = '', found = '', lines = '', marks = '', threads = '';
  const target: [number, number] = [250, 470];
  for (let c = 0; c < 6; c += 1) for (let q = 0; q < 3; q += 1) {
    const x = 42 + c * 70.6, y = 170 + q * 84, hit = hits.has(`${c}-${q}`);
    const outline = `M${n(x)} ${y}h46l13 13v57h-59z`;
    if (hit) found += outline;
    else sheets += outline;
    const at = hit ? 2 + Math.floor(r() * 2) : -1;
    for (let l = 0; l < 6; l += 1) {
      const w = l === 5 ? 18 + r() * 16 : 36 + r() * 9;
      const rule = `M${n(x + 7)} ${n(y + 18 + l * 8.6)}h${n(w)}`;
      if (hit && (l === at || l === at + 1)) marks += rule;
      else lines += rule;
    }
    if (hit) {
      const sx = x + 29, sy = y + 70;
      threads += `M${n(sx)} ${sy}C${n(sx)} ${sy + 60} ${target[0]} ${target[1] - 90} ${target[0]} ${target[1] - 22}`;
    }
  }
  const ruler = Array.from({ length: 43 }, (_, i) => `M${40 + i * 10} 503v${i % 5 ? 5 : 11}`).join('');
  return {
    paper, ink, accent,
    art: `${trim(ink)}
      ${word('RAG', 34, 138, 124, 432, paper, `stroke="${ink}" stroke-width="5" paint-order="stroke" stroke-linejoin="round"`)}
      <path d="M40 152H460M40 503H460" stroke="${ink}" stroke-width="2"/><path d="${ruler}" stroke="${ink}" stroke-width="1.3"/>
      <path d="${sheets}" fill="none" stroke="${ink}" stroke-width="1.6"/><path d="${found}" fill="${paper}" stroke="${ink}" stroke-width="1.6"/>
      <path d="${lines}" stroke="${ink}" stroke-width="1.8" opacity=".7"/><path d="${marks}" stroke="${accent}" stroke-width="6"/>
      <path d="${threads}" fill="none" stroke="${accent}" stroke-width="2.6"/>
      <rect x="98" y="448" width="304" height="44" fill="${accent}"/><path d="M114 464h196M114 477h132" stroke="${paper}" stroke-width="4.5"/><path d="M254 468v17" stroke="${paper}" stroke-width="3"/>
      <g transform="rotate(-7 250 575)"><rect x="-20" y="549" width="540" height="52" fill="${accent}"/>${Array.from({ length: 4 }, (_, i) => word('In progress', 2 + i * 146, 583, 23, 128, paper)).join('')}</g>
      ${bars('RAG', 40, 641, 98, 26, ink)}
      ${note('Retrieve,', 156, 652, ink)}${note('then generate.', 156, 667, ink)}${note('Details', 326, 652, ink)}${note('to follow', 326, 667, ink)}
      ${hatch(412, 643, accent)}`,
  };
}
