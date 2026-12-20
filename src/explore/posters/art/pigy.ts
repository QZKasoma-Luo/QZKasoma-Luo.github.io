// pigy: the lock came first, so the poster is a fingerprint. It belongs to a pig. A line
// of light reads it from top to bottom, and then the lock opens.
import { TAU, clamp, mix, random, smooth } from '../../../scene/math';
import { W } from '../plates';
import type { Poster } from '../plates';

const CX = W / 2, CY = 296, FOOT = 548, N = 96;
type Line = [number, number][];
let lines: Line[] | null = null;
/** Ridges round a snout: ellipses that grow ears and a chin on the way out. */
function ridges() {
  if (lines) return lines;
  const r = random(26);
  lines = [];
  for (let i = 0; i < 27; i += 1) {
    const a = 86 + i * 13.2, b = 60 + i * 12.6, k = Math.min(1, i / 15), all: Line = [];
    for (let s = 0; s <= N; s += 1) {
      const t = (s / N) * TAU - TAU / 4 + i * 2.1, ear = Math.max(0, 1 - Math.abs(Math.abs(Math.atan2(Math.cos(t), -Math.sin(t))) - 0.72) / 0.42) * 22 * k, drop = Math.max(0, Math.sin(t)) ** 2 * 24 * k;
      const wob = Math.sin(t * 3 + i * 0.7) * 1.6 + Math.sin(t * 7 + i * 1.9);
      all.push([CX + Math.cos(t) * (a + wob + ear * 0.4) * (1 - 0.1 * k), CY + Math.sin(t) * (b + wob + ear) + drop]);
    }
    // Broken where skin would not touch the glass
    let run = 8 + r() * 24, part: Line = [];
    all.forEach((q) => {
      run -= 1;
      if (run <= 0) {
        if (part.length > 2) lines!.push(part);
        part = [];
        run = 10 + r() * 34;
        return;
      }
      part.push(q);
    });
    if (part.length > 2) lines.push(part);
  }
  return lines;
}

export const pigy: Poster = {
  id: 'pigy',
  paper: '#ffc4bd',
  inks: [{ name: 'Yellow', color: '#ffe600', cover: 1 }, { name: 'Navy', color: '#14212b', cover: 1 }],
  alive: true,
  draw(p, v, t) {
    const { g } = p, at = mix(-30, FOOT + 34, clamp(v)), open = smooth(0.94, 1, clamp(v)), path = new Path2D();
    for (const l of ridges()) {
      path.moveTo(...l[0]);
      for (let i = 1; i < l.length - 1; i += 1) path.quadraticCurveTo(l[i][0], l[i][1], (l[i][0] + l[i + 1][0]) / 2, (l[i][1] + l[i + 1][1]) / 2);
    }
    const part = (y0: number, y1: number, draw: () => void) => {
      if (y1 <= y0) return;
      g.save();
      g.beginPath();
      g.rect(0, Math.max(0, y0), W, Math.min(FOOT, y1) - Math.max(0, y0));
      g.clip();
      draw();
      g.restore();
    };
    g.lineCap = g.lineJoin = 'round';
    // Read already: full ridges. Still to come: a row of dots for each.
    part(0, at, () => { p.on(1); g.lineWidth = 7.2; g.stroke(path); });
    part(at, FOOT, () => { p.on(1); g.lineWidth = 2.6; g.setLineDash([0.1, 6.6]); g.stroke(path); g.setLineDash([]); });
    g.lineCap = 'butt';
    // The light, thinning out behind the line in a screen of rules
    const glow = 46;
    part(at - glow, at + 3, () => {
      p.on(0);
      for (let i = 0; i < 12; i += 1) g.fillRect(0, at - i * 4 - 4, W, 4 * (1 - i / 12) ** 1.2);
      p.off(1);
      g.fillRect(0, at - 3, W, 3);
    });

    // Snout and nostrils. It takes a breath now and then.
    const puff = 1 + 0.022 * Math.sin(t * 1.9);
    g.save();
    g.translate(CX, CY);
    g.scale(puff, puff);
    const oval = (x: number, y: number, rx: number, ry: number, turn = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, TAU); };
    p.off(0, 1);
    oval(0, 0, 80, 55);
    g.fill();
    p.on(0);
    oval(0, 0, 72, 48);
    g.fill();
    p.off(0);
    for (const s of [-1, 1]) { oval(s * 26, 1, 14, 24, s * 0.14); g.fill(); }
    p.on(1);
    for (const s of [-1, 1]) { oval(s * 26, 1, 14, 24, s * 0.14); g.fill(); }
    g.restore();

    p.on(1);
    g.fillRect(0, FOOT, W, 2.4);
    p.word('PIGY', 34, 664, 326, 92);
    // The lock
    const x = 392, y = 604;
    g.fillRect(x, y, 74, 60);
    g.lineWidth = 11;
    g.beginPath();
    const up = open * 9, side = open * 0;
    g.moveTo(x + 16 + side, y + 2);
    g.lineTo(x + 16, y - 12 - up);
    g.arc(x + 37, y - 12 - up, 21, TAU / 2, 0);
    g.lineTo(x + 58, y + 2 - up * 1.9);
    g.stroke();
    p.off(1);
    const hole = open > 0.5 ? 0 : 1;
    if (hole) { p.dots([[x + 37, y + 24, 8]]); g.fillRect(x + 33.5, y + 26, 7, 19); }
    else { g.lineWidth = 7; p.shape([[[x + 20, y + 30], [x + 32, y + 42], [x + 55, y + 18]]], false).stroke(); }
    p.trim(1, 2);
  },
};
