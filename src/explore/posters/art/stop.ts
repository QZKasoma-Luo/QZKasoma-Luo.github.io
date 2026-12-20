// A changeover as a dial: the black part is the time the line stands still. Every job
// that is done while the line still runs takes a piece away. The line is the invented
// one of the page "Production line".
import { TAU, clamp, mix, smooth } from '../../../scene/math';
import { JOBS, plan } from '../../line/plan';
import { W } from '../plates';
import type { Poster } from '../plates';

const CX = W / 2, CY = 276, R = 196;
const AHEAD = JOBS.filter((j) => j.ahead).map((j) => j.id);
/** The changeover with none, one, two … jobs done early. */
const PLANS = Array.from({ length: AHEAD.length + 1 }, (_, n) => plan((id) => AHEAD.slice(0, n).includes(id)));

export const stop: Poster = {
  id: 'stop',
  paper: '#ff5c3e',
  inks: [{ name: 'Cream', color: '#fbf1df', cover: 1 }, { name: 'Black', color: '#15181b', cover: 1 }],
  draw(p, v) {
    const { g } = p, s = clamp(v) * (PLANS.length - 1), n = Math.min(PLANS.length - 2, Math.floor(s)), k = smooth(0, 1, s - n), minutes = mix(PLANS[n].stop, PLANS[n + 1].stop, k), to = (minutes / 60) * TAU;
    const sector = (r: number, a: number, b: number) => { g.beginPath(); g.moveTo(CX, CY); g.arc(CX, CY, r, a - TAU / 4, b - TAU / 4); g.closePath(); };

    p.on(0);
    p.dots([[CX, CY, R]]);
    p.on(1);
    sector(R, 0, to);
    g.fill();
    p.off(0);
    sector(R + 1, 0, to);
    g.fill();
    // What was saved: the old edge of the stop, as fine rays
    p.on(1);
    g.lineWidth = 1.3;
    g.beginPath();
    for (let a = to + 0.035; a < (PLANS[0].stop / 60) * TAU - 0.01; a += 0.035) { g.moveTo(CX + Math.sin(a) * 112, CY - Math.cos(a) * 112); g.lineTo(CX + Math.sin(a) * R, CY - Math.cos(a) * R); }
    g.stroke();
    // Minutes round the rim
    g.beginPath();
    for (let i = 0; i < 60; i += 1) {
      const a = (i / 60) * TAU, long = i % 5 === 0;
      g.moveTo(CX + Math.sin(a) * (R + 7), CY - Math.cos(a) * (R + 7));
      g.lineTo(CX + Math.sin(a) * (R + (long ? 20 : 13)), CY - Math.cos(a) * (R + (long ? 20 : 13)));
    }
    g.lineWidth = 2;
    g.stroke();
    // Hand
    g.save();
    g.translate(CX, CY);
    g.rotate(to);
    p.off(0, 1);
    p.shape([[[-9, 34], [9, 34], [5, -R - 2], [-5, -R - 2]]]).fill();
    p.on(1);
    p.shape([[[-5.5, 30], [5.5, 30], [2.4, -R - 22], [-2.4, -R - 22]]]).fill();
    g.restore();
    p.off(1);
    p.dots([[CX, CY, 99]]);
    p.on(0);
    p.dots([[CX, CY, 92]]);
    p.off(1);
    p.dots([[CX, CY, 92]]);
    p.on(1);
    const label = String(Math.round(minutes));
    p.word(label, CX - 72, CY + 35, 144, 84);
    p.line('minutes', CX, CY + 60, 15, 'center');

    // The jobs. Those on the left of the line are done before it stops.
    const a = PLANS[n].bars, b = PLANS[n + 1].bars, x = (m: number) => 34 + ((m + 25) / 65) * 432, top = 512;
    g.fillRect(x(0) - 1, top - 8, 2, 70);
    a.forEach((job, i) => {
      const from = mix(job.from, b[i].from, k), till = mix(job.to, b[i].to, k), early = clamp((x(0) - x(from)) / (x(till) - x(from)));
      if (early > 0.5) {
        p.off(1);
        p.on(0);
      } else p.on(1);
      g.fillRect(x(from), top + i * 6.4, Math.max(1.5, x(till) - x(from) - 1.2), 4.4);
    });
    p.on(1);
    p.word('STOP', 34, 668, 432, 82);
    p.trim(1, 2);
  },
};
