// Ring Road. The campus turns under a fixed hand while the lap is driven.
import { TAU, clamp } from '../../../scene/math';
import data from '../../campus/campus.json';
import { H, W } from '../plates';
import type { Poster } from '../plates';

const CX = W / 2, CY = 288, R = 206, K = R / 800, ROAD = 616 * K;
type Line = [number, number][];
const line = (flat: number[]): Line => Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2] * K, flat[i * 2 + 1] * K]);
const inside = (p: Line, r: number) => p.some(([x, y]) => Math.hypot(x, y) < r);
/** Ring Road once round, in metres. */
const LAP = 1933;

let map: { buildings: Line[]; paths: Line[]; trees: [number, number, number][]; woods: Line[] } | null = null;
function read() {
  if (map) return map;
  const trees: [number, number, number][] = [];
  for (let i = 0; i < data.trees.length; i += 2) {
    const x = data.trees[i] * K, y = data.trees[i + 1] * K;
    if (Math.hypot(x, y) < R - 4) trees.push([x, y, 1.5 + ((i * 7) % 5) * 0.18]);
  }
  map = {
    buildings: (data.buildings as { p: number[]; o?: number[][] }[]).flatMap((b) => [line(b.p), ...(b.o ?? []).map(line)]).filter((p) => inside(p, R - 6)),
    paths: data.paths.map(line).filter((p) => inside(p, R - 2)),
    woods: data.wood.map(line),
    trees,
  };
  return map;
}

export const ring: Poster = {
  id: 'ring',
  paper: '#f3f1e7',
  inks: [{ name: 'Yellow', color: '#ffe100', cover: 0.85 }, { name: 'Black', color: '#15181b', cover: 1 }],
  draw(p, v) {
    const m = read(), a = clamp(v) * TAU, { g } = p;
    const disc = (r: number) => { g.beginPath(); g.arc(0, 0, r, 0, TAU); };
    g.save();
    g.translate(CX, CY);
    p.on(0);
    disc(R);
    g.fill();

    // The ground turns so that the head of the lap is always on top.
    g.save();
    g.rotate(a);
    disc(R - 0.5);
    g.clip();
    p.on(1);
    g.lineWidth = 0.75;
    p.shape(m.paths, false).stroke();
    // Woods: lines across, close together
    g.save();
    p.shape(m.woods).clip();
    g.lineWidth = 1.5;
    g.beginPath();
    for (let y = -R; y < R; y += 4.4) { g.moveTo(-R, y); g.lineTo(R, y); }
    g.stroke();
    g.restore();
    p.dots(m.trees);
    p.off(1);
    g.lineWidth = 5;
    g.lineJoin = 'round';
    p.shape(m.buildings).stroke();
    p.on(1);
    p.shape(m.buildings).fill('evenodd');
    p.off(0, 1);
    g.lineWidth = 21;
    disc(ROAD);
    g.stroke();
    p.on(1);
    g.lineWidth = 1;
    for (const r of [ROAD - 10.5, ROAD + 10.5]) { disc(r); g.stroke(); }
    g.setLineDash([7, 8]);
    disc(ROAD);
    g.stroke();
    g.setLineDash([]);
    g.restore();

    // The lap so far, against the clock: that is how the road runs.
    p.on(1);
    g.lineWidth = 21;
    g.beginPath();
    g.arc(0, 0, ROAD, -TAU / 4, -TAU / 4 + a);
    g.stroke();
    p.dots([[0, -ROAD, 15]]);
    p.off(1);
    p.dots([[0, -ROAD, 8.5]]);
    p.on(0);
    p.dots([[0, -ROAD, 8.5]]);

    // Bezel
    p.on(1);
    g.beginPath();
    for (let i = 0; i < 120; i += 1) {
      const q = (i / 120) * TAU, long = i % 10 === 0, r = R + 7;
      g.moveTo(Math.sin(q) * r, -Math.cos(q) * r);
      g.lineTo(Math.sin(q) * (r + (long ? 13 : 6)), -Math.cos(q) * (r + (long ? 13 : 6)));
    }
    g.lineWidth = 1.5;
    g.stroke();
    p.shape([[[0, -R - 5], [-9, -R - 22], [9, -R - 22]]]).fill();
    g.restore();

    p.on(1);
    p.word('RING', 34, 664, 432, 116);
    p.line('Ring Road', 34, 50, 15);
    p.note('University of Victoria', 34, 66, 'left', 7.6);
    p.line(`${Math.round(clamp(v) * LAP).toLocaleString('en')} m`, 466, 50, 15, 'right');
    p.note('of 1,933', 466, 66, 'right', 7.6);
    p.trim(1, 2);
    void H;
  },
};
