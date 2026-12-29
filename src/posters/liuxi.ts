// Liuxi: a town whose wind stopped, and a melody to bring back. The islands hang on five
// strings like notes on a staff, and one string has snapped. The bell that rang is the only
// thing in colour, with the sun going down into the clouds.
import { bars, hatch, n, note, random, trim, word } from './press';
import type { Poster } from './press';

const paper = '#ffd9c4', ink = '#1c1b2b', accent = '#ff5a3c';

/** Where the five strings run. */
const STAFF = { top: 214, gap: 30, left: 40, right: 460 };
const lineY = (i: number, x: number) => STAFF.top + i * STAFF.gap + Math.sin(x * 0.017 + i * 0.9) * 4.5;

/** One string from x0 to x1, as short straight steps along its wave. */
function string(i: number, x0: number, x1: number) {
  let d = `M${n(x0)} ${n(lineY(i, x0))}`;
  for (let x = x0 + 8; x < x1; x += 8) d += `L${n(x)} ${n(lineY(i, x))}`;
  return `${d}L${n(x1)} ${n(lineY(i, x1))}`;
}

/** A floating island: a domed top on string `i`, and a rocky root that narrows to a point. */
function island(r: () => number, i: number, x: number, w: number, h: number) {
  const y = lineY(i, x), tip = x + (r() - 0.5) * w * 0.24, steps = 6;
  let d = `M${n(x - w / 2)} ${n(y)}Q${n(x)} ${n(y - w * 0.12)} ${n(x + w / 2)} ${n(y)}`;
  const side = (from: number, k: number) => {
    const t = k / steps;
    return `L${n(from + (tip - from) * t + (r() - 0.5) * w * 0.1)} ${n(y + h * t ** 1.25 * (k % 2 ? 0.9 : 1))}`;
  };
  for (let k = 1; k <= steps; k += 1) d += side(x + w / 2, k);
  for (let k = steps - 1; k >= 1; k -= 1) d += side(x - w / 2, k);
  return `${d}Z`;
}

/** Rows of cloud tops, each row in front of the one before it and a little bigger. */
function clouds(r: () => number) {
  let out = '';
  for (let row = 0; row < 6; row += 1) {
    const y = 410 + row * 33, size = 46 + row * 12;
    // Starts and ends outside the clip, so no edge of a row is drawn.
    let x = STAFF.left - 20 - r() * size, d = `M${STAFF.left - 30} 640V${n(y)}L${n(x)} ${n(y)}`;
    while (x < STAFF.right + 20) {
      const w = size * (0.7 + r() * 0.6), lift = w * (0.34 + r() * 0.26);
      d += `C${n(x + w * 0.06)} ${n(y - lift)} ${n(x + w * 0.94)} ${n(y - lift)} ${n(x + w)} ${n(y)}`;
      x += w;
    }
    out += `<path d="${d}L${STAFF.right + 30} ${n(y)}V640Z" fill="${paper}" stroke="${ink}" stroke-width="${n(2 + row * 0.3)}" stroke-linejoin="round"/>`;
  }
  // The tops run past the sheet's margins; the margins cut them off.
  return `<clipPath id="liuxi-sea"><rect x="${STAFF.left}" y="300" width="${STAFF.right - STAFF.left}" height="306"/></clipPath><g clip-path="url(#liuxi-sea)">${out}</g>`;
}

/** Two birds on the wind, as a pair of short arcs each. */
const birds = (pts: [number, number, number][]) =>
  pts.map(([x, y, s]) => `M${x - s} ${y}q${s * 0.5} ${-s * 0.55} ${s} 0q${s * 0.5} ${-s * 0.55} ${s} 0`).join('');

export function liuxi(): Poster {
  const r = random(1221);
  // The middle string has snapped, and its two ends curl back.
  const snapped = 2, gapFrom = 300, gapTo = 338;
  let strings = '';
  for (let i = 0; i < 5; i += 1) {
    strings += i === snapped ? `${string(i, STAFF.left, gapFrom)}${string(i, gapTo, STAFF.right)}` : string(i, STAFF.left, STAFF.right);
  }
  const yA = lineY(snapped, gapFrom), yB = lineY(snapped, gapTo);
  const curls = `M${gapFrom} ${n(yA)}q9 -2 8 -10q-1 -6 -7 -3M${gapTo} ${n(yB)}q-9 3 -8 11q1 6 7 3`;

  // The main island and its tower, then smaller ones further off, and bits breaking away.
  const main = { x: 152, i: 3 }, top = lineY(main.i, main.x) - 8;
  const isles = [
    island(r, main.i, main.x, 150, 128),
    island(r, 1, 268, 66, 58),
    island(r, 0, 372, 50, 44),
    island(r, 3, 418, 44, 36),
    island(r, 4, 252, 22, 18),
    island(r, 4, 292, 14, 12),
  ].join('');
  const tower = `M${main.x - 5} ${n(top)}V${n(top - 52)}H${main.x + 5}V${n(top)}Z`;
  // Harkwind: a few roofs and two round trees on the main island's back.
  const surface = (dx: number) => lineY(main.i, main.x) - 9 * (1 - (dx / 75) ** 2) + 1.5;
  const town = [-50, -33, 21, 39].map((dx, k) => {
    const x = main.x + dx, y = surface(dx), w = 11 + (k % 2) * 3, h = 8 + (k % 3) * 2;
    return `M${n(x - w / 2)} ${n(y)}V${n(y - h)}L${n(x)} ${n(y - h - 7)}L${n(x + w / 2)} ${n(y - h)}V${n(y)}Z`;
  }).join('') + [-63, 56].map((dx) => {
    const x = main.x + dx, y = surface(dx) - 7;
    return `M${n(x - 7)} ${n(y)}a7 7 0 1 0 14 0a7 7 0 1 0 -14 0M${n(x - 1.2)} ${n(y)}h2.4v8h-2.4z`;
  }).join('');
  const bellY = top - 52;
  const bell = `M${main.x - 10} ${n(bellY)}C${main.x - 10} ${n(bellY - 21)} ${main.x + 10} ${n(bellY - 21)} ${main.x + 10} ${n(bellY)}Z`;
  const rings = [18, 28].map((s) => `M${main.x - s} ${n(bellY - 4 - s * 0.55)}q${s} ${-s * 0.75} ${s * 2} 0`).join('');

  return {
    paper, ink, accent,
    art: `${trim(ink)}
      ${word('LIUXI', 34, 138, 124, 432, ink)}
      <path d="M40 152H460" stroke="${ink}" stroke-width="2"/>
      <circle cx="338" cy="420" r="74" fill="${accent}"/>
      <path d="${strings}" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
      <path d="${curls}" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
      <path d="${isles}${tower}${town}" fill="${ink}"/>
      <path d="${bell}" fill="${accent}" stroke="${ink}" stroke-width="2"/><circle cx="${main.x}" cy="${n(bellY + 3)}" r="3" fill="${ink}"/>
      <path d="${rings}" fill="none" stroke="${accent}" stroke-width="3" stroke-linecap="round"/>
      <path d="${birds([[388, 182, 9], [414, 194, 6]])}" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      ${clouds(r)}
      <path d="M40 606H460" stroke="${ink}" stroke-width="2"/>
      ${bars('LIUXI', 40, 641, 98, 26, ink)}
      ${note('The wind stopped.', 156, 652, ink)}${note('The bell rang.', 156, 667, ink)}${note('Godot', 326, 652, ink)}${note('2026', 326, 667, ink)}
      ${hatch(412, 643, accent)}`,
  };
}
