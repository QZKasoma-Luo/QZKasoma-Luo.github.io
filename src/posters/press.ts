// Shared pieces for the project posters. Each poster is a 500 × 700 SVG drawn
// at build time, with a seeded generator so it never changes between builds.
import { random } from '../scene/math';

export { random };
export const W = 500;
export const H = 700;

export interface Poster {
  paper: string;
  ink: string;
  accent: string;
  /** SVG markup. Fonts come from the page. */
  art: string;
}

export const n = (v: number) => String(Math.round(v * 10) / 10);
export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Wide display word, squeezed to an exact width so it always fills the sheet. */
export const word = (text: string, x: number, y: number, size: number, width: number, fill: string, extra = '') =>
  `<text x="${x}" y="${y}" class="pw" font-size="${size}" textLength="${width}" lengthAdjust="spacingAndGlyphs" fill="${fill}" ${extra}>${esc(text)}</text>`;

export const note = (text: string, x: number, y: number, fill: string, extra = '') =>
  `<text x="${x}" y="${y}" class="pn" fill="${fill}" ${extra}>${esc(text)}</text>`;

/** Corner ticks, the trim marks of a proof. */
export const trim = (ink: string, m = 18, l = 13) =>
  `<path fill="none" stroke="${ink}" stroke-width="1.6" d="M${m} ${m + l}v-${l}h${l}M${W - m - l} ${m}h${l}v${l}M${W - m} ${H - m - l}v${l}h-${l}M${m + l} ${H - m}h-${l}v-${l}"/>`;

/** Bars from the letters of a name. Decorative, not a scannable code. */
export function bars(text: string, x: number, y: number, w: number, h: number, ink: string) {
  const bits: number[] = [2, 1, 1, 2];
  for (const c of text) {
    const v = c.charCodeAt(0);
    for (let k = 0; k < 4; k += 1) bits.push(1 + ((v >> k) & 1) * (1 + (k % 2)), 1 + ((v >> (k + 2)) & 1));
  }
  bits.push(2, 1, 1, 2);
  if (bits.length % 2 === 0) bits.pop();
  const unit = w / bits.reduce((a, b) => a + b, 0);
  let at = x, d = '';
  bits.forEach((b, i) => {
    if (i % 2 === 0) d += `M${n(at)} ${y}h${n(b * unit)}v${h}h-${n(b * unit)}z`;
    at += b * unit;
  });
  return `<path fill="${ink}" d="${d}"/>`;
}

export const hatch = (x: number, y: number, ink: string, count = 3, size = 15) =>
  `<path fill="${ink}" d="${Array.from({ length: count }, (_, i) => `M${x + i * size} ${y}h${size * 0.62}l${size * 0.5} ${size}h-${size * 0.62}z`).join('')}"/>`;
