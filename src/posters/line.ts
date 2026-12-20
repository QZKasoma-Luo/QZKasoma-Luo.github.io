// Production dashboard: lines across a shift, with the changeovers between jobs
// marked, because those are what the dashboard was built to show. No real data.
import { bars, hatch, n, note, random, trim, word } from './press';
import type { Poster } from './press';

const paper = '#e6ecee', ink = '#15181b', accent = '#ff5a3c', cool = '#7fb7c4';

export function line(): Poster {
  const r = random(2023), rows = 9, top = 172, step = 25.6, left = 78, right = 460;
  // Bars of one kind share a path.
  const bar = (x: number, y: number, w: number, h = 16) => `M${n(x)} ${n(y)}h${n(w)}v${h}h-${n(w)}z`;
  let labels = '', done = '', open = '', planned = '', cover = '', late = '', early = '';
  const now = 342;
  for (let i = 0; i < rows; i += 1) {
    const y = top + i * step;
    let x = left;
    while (x < right) {
      const w = Math.min(34 + r() * 92, right - x), future = x > now;
      if (future) planned += bar(x, y, w);
      else done += bar(x, y, w);
      if (!future && x + w > now) {
        cover += bar(now, y, x + w - now);
        open += bar(now, y + 0.7, x + w - now - 0.7, 14.6);
      }
      x += w;
      const c = 9 + r() * 15;
      if (x + c < right && x < now) early += bar(x, y, c);
      else if (x + c < right) late += bar(x, y, c);
      x += c;
    }
    labels += note(`L${i + 1}`, 40, y + 12.5, ink);
  }
  // Step chart: a running total, level through every changeover
  let x = left, y = 496, d = `M${left} 496`;
  while (x < now) {
    const run = 15 + r() * 26, rise = 5 + r() * 10;
    x = Math.min(x + run, now);
    y -= rise;
    d += `L${n(x)} ${n(y)}`;
    if (x < now) { x = Math.min(x + 6 + r() * 12, now); d += `H${n(x)}`; }
  }
  const ticks = Array.from({ length: 40 }, (_, i) => `M${n(left + i * 9.8)} 503v${i % 5 ? 5 : 10}`).join('');
  const dials = [0.82, 0.58, 0.7].map((v, i) => {
    const cx = 112 + i * 138, cy = 604, R = 47, a = Math.PI * (1 - v);
    const p = (t: number, q: number) => `${n(cx + Math.cos(t) * q)} ${n(cy - Math.sin(t) * q)}`;
    return `<path d="M${cx - R} ${cy}A${R} ${R} 0 0 1 ${cx + R} ${cy}" fill="none" stroke="${cool}" stroke-width="15"/><path d="M${cx - R} ${cy}A${R} ${R} 0 0 1 ${p(a, R)}" fill="none" stroke="${ink}" stroke-width="15"/><path d="M${cx} ${cy}L${p(a, R + 13)}" stroke="${accent}" stroke-width="4"/><circle cx="${cx}" cy="${cy}" r="6.5" fill="${ink}"/>`;
  }).join('');
  return {
    paper, ink, accent,
    art: `${trim(ink)}
      ${word('SHIFT', 34, 138, 124, 432, ink)}
      <path d="M40 152H460" stroke="${ink}" stroke-width="2"/>
      ${labels}<path d="${done}" fill="${ink}"/><path d="${cover}" fill="${paper}"/>
      <path d="${planned}${open}" fill="none" stroke="${ink}" stroke-width="1.4"/>
      <path d="${early}" fill="${accent}"/><path d="${late}" fill="${paper}" stroke="${accent}" stroke-width="1.4"/>
      <path d="${d}V496H${left}Z" fill="${cool}"/><path d="${d}" fill="none" stroke="${ink}" stroke-width="3"/>
      <path d="${ticks}" stroke="${ink}" stroke-width="1.4"/><path d="M${left} 503H${right}" stroke="${ink}" stroke-width="2"/>
      <path d="M${now} 160V514" stroke="${accent}" stroke-width="3"/><path d="M${now - 8} 156h16l-8 11z" fill="${accent}"/>
      ${dials}
      ${bars('VUE', 40, 641, 98, 26, ink)}
      ${note('Vue.js, ECharts', 156, 652, ink)}${note('ASP.NET', 156, 667, ink)}${note('Internal', 326, 652, ink)}${note('2023', 326, 667, ink)}
      ${hatch(412, 643, accent)}`,
  };
}
