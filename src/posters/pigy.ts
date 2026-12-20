// pigy: the app lock came first, so the poster is a fingerprint. It belongs to a pig.
import { bars, hatch, n, note, random, trim, word } from './press';
import type { Poster } from './press';

const paper = '#14212b', ink = '#ffd9d2', accent = '#ffef00';

/** Points around one ridge. */
const STEPS = 80;

/** A soft line through the midpoints. `t` mirrors the last bend, so each step is one short pair. */
function stroke(p: [number, number][]) {
  if (p.length < 3) return '';
  const mid = (i: number) => [(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2];
  let [x, y] = mid(0).map((v) => Math.round(v * 10) / 10);
  const step = (px: number, py: number) => {
    const dx = n(px - x), dy = n(py - y);
    x += Number(dx);
    y += Number(dy);
    return `${dx}${dy.startsWith('-') ? '' : ' '}${dy}`;
  };
  const bend = `${n(p[1][0] - x)} ${n(p[1][1] - y)} `;
  const end = mid(1);
  let d = `M${n(x)} ${n(y)}q${bend}${step(end[0], end[1])}`;
  for (let i = 2; i < p.length - 1; i += 1) {
    const m = mid(i);
    d += `t${step(m[0], m[1])}`;
  }
  return d;
}

export function pigy(): Poster {
  const r = random(26), cx = 250, cy = 338;
  const ridges: string[] = [];
  // Ridges bend around a snout: ellipses that flatten into arches as they grow.
  for (let i = 0; i < 17; i += 1) {
    const a = 84 + i * 12.4, b = 58 + i * 11.6, k = i / 16;
    const pts: [number, number][] = [];
    for (let s = 0; s <= STEPS; s += 1) {
      const t = (s / STEPS) * Math.PI * 2 - Math.PI / 2 + i * 2.1;
      const ear = Math.max(0, 1 - Math.abs(Math.abs(Math.atan2(Math.cos(t), -Math.sin(t))) - 0.72) / 0.42) * 19 * k;
      const drop = Math.max(0, Math.sin(t)) ** 2 * 26 * k;
      const wob = Math.sin(t * 3 + i * 0.7) * 1.5 + Math.sin(t * 7 + i * 1.9) * 0.9;
      pts.push([cx + Math.cos(t) * (a + wob + ear * 0.4) * (1 - 0.12 * k), cy + Math.sin(t) * (b + wob + ear) + drop]);
    }
    // Broken where skin would not touch the glass
    let d = '', line: [number, number][] = [], skip = 0, run = 8 + r() * 24;
    const lift = () => {
      d += stroke(line);
      line = [];
    };
    for (const [x, y] of pts) {
      if (skip > 0) { skip -= 1; lift(); continue; }
      if (y > 498 || x < 40 || x > 460 || y < 150) { lift(); continue; }
      line.push([x, y]);
      run -= 1;
      if (run <= 0) { skip = i < 2 ? 0 : 1; run = 9 + r() * 31; }
    }
    lift();
    ridges.push(d);
  }
  const nostril = (x: number, s: number) => `<ellipse cx="${x}" cy="${cy + 1}" rx="13.5" ry="23" transform="rotate(${s * 8} ${x} ${cy})" fill="${paper}"/>`;
  const keys = Array.from({ length: 3 }, (_, i) => {
    const x = 40 + i * 144, label = ['PDF', 'Notes', 'Reminders'][i];
    return `<rect x="${x}" y="520" width="132" height="62" fill="none" stroke="${ink}" stroke-width="2"/>${[
      `<path d="M${x + 14} 534h18l9 9v24h-27zM${x + 20} 549h15M${x + 20} 557h15" fill="none" stroke="${ink}" stroke-width="2"/>`,
      `<path d="M${x + 13} 537h28M${x + 13} 547h28M${x + 13} 557h17" fill="none" stroke="${ink}" stroke-width="2"/>`,
      `<path d="M${x + 27} 536a14 14 0 1 1-.1 0M${x + 27} 541v10l7 5" fill="none" stroke="${ink}" stroke-width="2"/>`,
    ][i]}${note(label, x + 50, 556, ink)}`;
  }).join('');
  return {
    paper, ink, accent,
    art: `${trim(ink)}
      ${word('PIGY', 34, 138, 124, 432, ink)}
      <path d="M40 152H460M40 503H460" stroke="${ink}" stroke-width="2"/>
      <g fill="none" stroke="${ink}" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round">${ridges.map((d) => `<path d="${d}"/>`).join('')}</g>
      <ellipse cx="${cx}" cy="${cy}" rx="68" ry="46" fill="${accent}"/>${nostril(cx - 25, 1)}${nostril(cx + 25, -1)}
      <path d="M62 190v-18h18M438 190v-18h-18M62 466v18h18M438 466v18h-18" fill="none" stroke="${accent}" stroke-width="4"/>
      ${keys}
      ${bars('PIGY', 40, 641, 98, 26, ink)}
      ${note('Lock first.', 156, 652, ink)}${note('Stays on the phone.', 156, 667, ink)}${note('Kotlin', 326, 652, ink)}${note('2026', 326, 667, ink)}
      ${hatch(412, 643, accent)}`,
  };
}
