// The paper: a network under water, and false messages that rise like a flood. What the
// water reaches changes sides, word and network alike.
import { TAU, clamp, mix, random, smooth } from '../../../scene/math';
import { H, W } from '../plates';
import type { Poster } from '../plates';

const r0 = random(618);
interface Node { x: number; y: number; r: number; to: number }
/** Sensors on the right, each passing its readings on to one above it. */
const NODES: Node[] = [
  { x: 392, y: 92, r: 17, to: -1 }, { x: 322, y: 178, r: 9, to: 0 }, { x: 440, y: 196, r: 9, to: 0 }, { x: 378, y: 268, r: 9, to: 1 }, { x: 292, y: 322, r: 9, to: 1 }, { x: 448, y: 342, r: 9, to: 2 },
  { x: 366, y: 392, r: 9, to: 3 }, { x: 290, y: 452, r: 9, to: 4 }, { x: 436, y: 470, r: 9, to: 5 }, { x: 352, y: 522, r: 9, to: 6 }, { x: 448, y: 590, r: 9, to: 8 }, { x: 290, y: 596, r: 9, to: 7 },
];
/** Seconds after which every sensor calls. */
const beat = NODES.map(() => r0() * 5);
const drops = Array.from({ length: 150 }, () => ({ lane: 1 + Math.floor(r0() * (NODES.length - 1)), at: r0(), side: (r0() - 0.5) * 15, size: 1.6 + r0() * 2.2, from: r0() }));

export const flood: Poster = {
  id: 'flood',
  paper: '#0a1a24',
  inks: [{ name: 'Red', color: '#ff4327', cover: 1 }, { name: 'Ice', color: '#d9f0f6', cover: 1 }],
  alive: true,
  draw(p, v, t) {
    const { g } = p, level = mix(H + 14, -20, clamp(v));
    const top = (x: number, lag = 0) => level + lag + Math.sin(x * 0.021 + t * 1.1) * 6 + Math.sin(x * 0.049 - t * 1.7 + 1) * 3.4;
    const surface = (lag: number) => { g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 10) g.lineTo(x, top(x, lag)); g.lineTo(W, H); g.closePath(); };

    // Everything above the water in ice, everything below in what is left of the paper
    const scene = (above: boolean) => {
      const draw = () => (above ? p.on(1) : p.off(0));
      draw();
      g.save();
      g.translate(40, 656);
      g.rotate(-TAU / 4);
      p.word('FLOOD', 0, 182, 612, 182);
      g.restore();
      g.lineWidth = 1.4;
      g.beginPath();
      for (const n of NODES) if (n.to >= 0) { g.moveTo(n.x, n.y); g.lineTo(NODES[n.to].x, NODES[n.to].y); }
      g.stroke();
      // Calls spread as rings
      g.lineWidth = 1.1;
      NODES.forEach((n, i) => {
        const age = ((t + beat[i]) % 5) / 5;
        for (let k = 0; k < 4; k += 1) {
          const q = age - k * 0.07, rr = n.r + 5 + q * 62;
          if (q <= 0) continue;
          g.globalAlpha = (1 - q) ** 1.6;
          g.beginPath();
          g.arc(n.x, n.y, rr, 0, TAU);
          g.stroke();
        }
        g.globalAlpha = 1;
      });
      p.dots(NODES.map((n) => [n.x, n.y, n.r]));
    };
    scene(true);
    p.off(1);
    p.dots([[NODES[0].x, NODES[0].y, 8]]);
    // The messages: a few honest ones, then more and more false ones
    const busy = mix(10, drops.length, clamp(v) ** 0.8), honest: [number, number, number][] = [], bad: [number, number, number][] = [];
    drops.forEach((d, i) => {
      if (i > busy) return;
      const n = NODES[d.lane], m = NODES[n.to], q = (d.at + t * (i < 10 ? 0.12 : 0.3)) % 1, len = Math.hypot(m.x - n.x, m.y - n.y), nx = (m.y - n.y) / len, ny = (n.x - m.x) / len, fade = smooth(0, 0.12, q) * smooth(1, 0.88, q);
      (i < 10 ? honest : bad).push([mix(n.x, m.x, q) + nx * d.side * (i < 10 ? 0 : 1), mix(n.y, m.y, q) + ny * d.side * (i < 10 ? 0 : 1), d.size * fade * (i < 10 ? 1.3 : 1)]);
    });
    p.on(1);
    p.dots(honest);
    p.off(1);
    p.dots(bad.map(([x, y, r]) => [x, y, r + 1.2]));
    p.on(0);
    p.dots(bad);

    // The water
    p.off(1);
    surface(0);
    g.fill();
    p.on(0);
    surface(0);
    g.fill();
    g.save();
    surface(0);
    g.clip();
    p.off(0);
    g.lineWidth = 1.2;
    for (let i = 1; i < 7; i += 1) {
      g.beginPath();
      for (let x = 0; x <= W; x += 10) { const y = top(x + i * 34, i * (7 + i * 1.6)); if (x) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke();
    }
    scene(false);
    p.on(0);
    p.dots([[NODES[0].x, NODES[0].y, 8]]);
    g.restore();

    const low = level < 660;
    if (low) p.off(0, 1); else p.on(1);
    p.note('Attacks on underwater networks', 466, 648, 'right', 8.4);
    p.note('IEEE Access, 2025', 466, 663, 'right', 8.4);
  },
};
