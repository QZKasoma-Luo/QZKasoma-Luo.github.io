// Liuxi: in Harkwind the wind has been still for twelve years, and one morning the bell at
// the top of the tower rang by itself. The reader brings the wind back. Still air is rows of
// dots that do not move; wind runs through the belfry, lifts the pennant and swings the bell
// until it rings.
import { TAU, clamp, mix, smooth } from '../../../scene/math';
import { W } from '../plates';
import type { Poster } from '../plates';

const X = W / 2, FOOT = 546;
/** The belfry, top to bottom: pennant pole, roof, beam, posts and sill, then the tower. */
const POLE = 62, APEX = 124, EAVE = 200, BEAM = 212, SILL = 398, BASE = 412;
const POSTS = 138, ROOF = 162, TOWER = 108;
/** The bell turns about its axle under the beam. Mouth: half width and depth below the axle. */
const AXLE = 218, MOUTH = 60, DEEP = 116;
/** Rows of air, and how long a ring is heard. */
const ROWS = 20, LIFE = 2.4, BEAT = 2.4;

let built: { frame: Path2D; bell: Path2D } | null = null;
function build() {
  if (built) return built;
  const frame = new Path2D(), bell = new Path2D();
  // A roof that curves in a little, and turns up at the eaves
  frame.moveTo(X - ROOF, EAVE + 2);
  frame.quadraticCurveTo(X - ROOF * 0.42, EAVE - 18, X, APEX);
  frame.quadraticCurveTo(X + ROOF * 0.42, EAVE - 18, X + ROOF, EAVE + 2);
  frame.lineTo(X + ROOF - 8, EAVE + 10);
  frame.lineTo(X - ROOF + 8, EAVE + 10);
  frame.closePath();
  frame.rect(X - 2, POLE, 4, APEX - POLE + 4);
  frame.rect(X - POSTS - 6, BEAM - 4, POSTS * 2 + 12, 14);
  frame.rect(X - POSTS, BEAM, 17, SILL - BEAM);
  frame.rect(X + POSTS - 17, BEAM, 17, SILL - BEAM);
  frame.rect(X - POSTS - 12, SILL, POSTS * 2 + 24, BASE - SILL);
  frame.rect(X - TOWER, BASE, TOWER * 2, FOOT - BASE);
  // The bell, round at the shoulder and flared at the lip, hanging from a loop
  bell.rect(-7, -6, 14, 22);
  bell.moveTo(-30, 34);
  bell.bezierCurveTo(-30, 8, 30, 8, 30, 34);
  bell.bezierCurveTo(33, 62, 40, 88, MOUTH, DEEP - 4);
  bell.quadraticCurveTo(MOUTH + 3, DEEP + 2, MOUTH - 8, DEEP + 2);
  bell.quadraticCurveTo(0, DEEP - 6, -MOUTH + 8, DEEP + 2);
  bell.quadraticCurveTo(-MOUTH - 3, DEEP + 2, -MOUTH, DEEP - 4);
  bell.bezierCurveTo(-40, 88, -33, 62, -30, 34);
  bell.closePath();
  return (built = { frame, bell });
}

/** Where row `row` of air runs at `x`: it rises over the roof and waves, once the wind blows. */
function air(row: number, x: number, gust: number, t: number) {
  const y0 = mix(92, 532, row / (ROWS - 1)), dx = (x - X) / 170;
  const over = y0 < EAVE + 6 ? -46 * Math.exp(-dx * dx * 1.6) * Math.exp(-Math.max(0, EAVE - 40 - y0) / 70) : 0;
  const wave = gust * (3 + 6 * gust) * Math.sin(x * 0.023 - t * (1.2 + 2.4 * gust) + row * 1.9) * (0.65 + 0.35 * Math.sin(row * 2.7));
  return y0 + over * gust + wave;
}

export const liuxi: Poster = {
  id: 'liuxi',
  paper: '#8fd0f2',
  inks: [{ name: 'White', color: '#fbfdff', cover: 1 }, { name: 'Indigo', color: '#1d2160', cover: 1 }],
  alive: true,
  draw(p, v, t) {
    const { g } = p, { frame, bell } = build(), wind = clamp(v), gust = smooth(0, 0.85, wind);
    // The air. Still, it is dots in rows; in the wind they run together and move along.
    p.on(0);
    g.lineCap = g.lineJoin = 'round';
    for (let row = 0; row < ROWS; row += 1) {
      g.beginPath();
      for (let x = 18; x <= W - 18; x += 5) (x === 18 ? g.moveTo(x, air(row, x, gust, t)) : g.lineTo(x, air(row, x, gust, t)));
      const long = 80 + 110 * (0.5 + 0.5 * Math.sin(row * 3.7));
      g.setLineDash([mix(0.1, long, gust), mix(10, 12 + 22 * (0.5 + 0.5 * Math.cos(row * 1.3)), gust)]);
      g.lineDashOffset = -t * 120 * gust * (0.75 + 0.25 * Math.sin(row * 2.1)) - row * 17 * gust;
      g.lineWidth = mix(2.8, row % 3 ? 2.2 : 3.4, gust);
      g.stroke();
    }
    g.setLineDash([]);

    // The bell swings wider as the wind rises. The clapper follows a little late, and
    // strikes at the end of every swing once the swing is wide enough to reach.
    const turn = 0.5 * smooth(0.12, 1, wind) ** 1.3, swing = turn * Math.sin(t * BEAT), late = turn * 0.55 * Math.sin(t * BEAT - 0.8) - swing;
    const lift = smooth(0, 0.7, wind), flap = (s: number) => Math.sin(s * 8 - t * 12 * wind) * mix(0.6, 5, wind) * s;
    const pennant = new Path2D(), edge = (s: number, side: number): [number, number] => {
      const a = mix(Math.PI / 2 - 0.16, 0.06, lift), len = s * 50, w = (1 - s) * 6 * side + flap(s);
      return [X + 2 + Math.cos(a) * len - Math.sin(a) * w, POLE + 5 + Math.sin(a) * len + Math.cos(a) * w];
    };
    for (let i = 0; i <= 18; i += 1) pennant.lineTo(...edge(i / 18, -1));
    for (let i = 18; i >= 0; i -= 1) pennant.lineTo(...edge(i / 18, 1));
    const swung = (draw: () => void) => {
      g.save();
      g.translate(X, AXLE);
      g.rotate(swing);
      draw();
      g.restore();
    };
    const clapper = () => {
      g.rotate(late);
      g.fillRect(-2.5, 20, 5, DEEP - 8);
      g.beginPath();
      g.arc(0, DEEP + 12, 10, 0, TAU);
      g.fill();
    };

    // Rings: two arcs either side, leaving the bell at every strike and fading on the way out
    const ring = smooth(0.58, 0.92, wind);
    if (ring > 0) {
      p.on(1);
      g.lineCap = 'round';
      const beat = (t * BEAT - Math.PI / 2) / Math.PI, last = Math.floor(beat);
      for (let k = 0; k < 3; k += 1) {
        const q = ((beat - last + k) * Math.PI) / BEAT / LIFE;
        if (q >= 1) continue;
        g.lineWidth = 5.4 * (1 - q) ** 1.3 * ring;
        const r = mix(78, 250, q);
        for (const side of [0, Math.PI]) {
          g.beginPath();
          g.arc(X, AXLE + 74, r, side - 0.42, side + 0.42);
          g.stroke();
        }
      }
    }

    // The air stops short of everything in indigo, so the shapes stand clear of it
    p.off(0);
    g.lineWidth = 12;
    for (const path of [frame, pennant]) { g.fill(path); g.stroke(path); }
    swung(() => { g.fill(bell); g.stroke(bell); clapper(); g.beginPath(); g.arc(0, DEEP + 12, 16, 0, TAU); g.fill(); });

    p.on(1);
    g.fill(frame);
    g.fill(pennant);
    swung(() => g.fill(bell));
    swung(clapper);
    // The axle, two bands round the bell, and the tower's window and courses, in the paper
    p.off(1);
    swung(() => {
      g.fillRect(-27, 40, 54, 2.6);
      g.fillRect(-49, DEEP - 18, 98, 3);
    });
    p.on(1);
    p.dots([[X, AXLE, 6]]);
    p.off(1);
    p.dots([[X, AXLE, 2.4]]);
    g.beginPath();
    g.moveTo(X - 15, 512);
    g.lineTo(X - 15, 462);
    g.arc(X, 462, 15, Math.PI, 0);
    g.lineTo(X + 15, 512);
    g.fill();
    for (const y of [438, 528]) g.fillRect(X - TOWER + 10, y, TOWER * 2 - 20, 2.4);

    p.on(1);
    g.fillRect(0, FOOT, W, 2.4);
    p.word('LIUXI', 34, 664, 432, 96);
    p.line('Harkwind', 34, 50, 15);
    p.note('no wind for twelve years', 34, 66, 'left', 7.6);
    p.line('Build 14', 466, 50, 15, 'right');
    p.note('Godot · macOS', 466, 66, 'right', 7.6);
    p.trim(1, 2);
  },
};
