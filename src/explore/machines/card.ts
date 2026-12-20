// Graphics card: shroud, fans, fins with heat pipes, the board with its chip, and the
// back plate, stacked along z. Fans towards +z, the slot contacts at the bottom.
import { TAU, mix, pose, smooth } from '../../scene/math';
import type { Vec3 } from '../../scene/math';
import { INK, M, Pen, circle, rounded } from '../kit/pen';
import type { Point } from '../kit/pen';
import { on, out, write } from './rig';
import type { Exhibit, State } from './rig';

const DARK = 0x2a3138, BLACK = 0x15191d, YELLOW = 0xffd400, WHITE = 0xe3e8ea, COPPER = 0xd08a55;
const FANS = [-1.98, 1.62], HUB = 1.36;

const along = (d: Pen, profile: Point[], color: number | number[], look: Parameters<Pen['turn']>[2] = {}) => d.at(0, 0, 0, { rx: Math.PI / 2 }, () => d.turn(profile, color, look));

function shroud() {
  const d = new Pen();
  const shape: Point[] = [[-3.9, -1.62], [-3.3, -1.82], [3.5, -1.82], [3.9, -1.42], [3.9, 1.2], [3.52, 1.82], [-3.0, 1.82], [-3.9, 1.5]];
  d.cut(shape, FANS.map((x) => circle(HUB + 0.1, 72, x, 0)), 0.62, 0.84, DARK, { bevel: 0.07, mat: M.paint, smooth: 0.3 });
  // Skirt round the edge, open at the ends where the air leaves
  for (const y of [-1.74, 1.74]) d.block(0.15, y, 0.3, 6.9, 0.12, 0.78, 0.03, DARK, { mat: M.paint });
  // Rims and the bars between the fans
  for (const x of FANS) d.at(x, 0, 0, null, () => along(d, [[HUB + 0.04, 0.66], [HUB + 0.14, 0.66], [HUB + 0.17, 0.86], [HUB + 0.13, 0.9], [HUB + 0.07, 0.88], [HUB + 0.04, 0.66]], [BLACK, YELLOW, YELLOW, YELLOW, BLACK], { n: 88, mat: M.paint, crease: 0.9, edge: false }));
  const bar = (p: Point[], color: number, z = 0.9) => d.cut(p, [], 0.8, z, color, { bevel: 0.025, mat: color === YELLOW ? M.signal : M.paint });
  bar([[-0.62, -1.6], [-0.3, -1.6], [0.36, 1.6], [0.04, 1.6]], WHITE);
  bar([[-0.16, -1.6], [-0.06, -1.6], [0.6, 1.6], [0.5, 1.6]], YELLOW);
  bar([[3.2, -1.62], [3.5, -1.62], [3.76, -1.34], [3.76, -0.9]], YELLOW);
  bar([[-3.74, 0.9], [-3.74, 1.38], [-3.02, 1.64], [-2.62, 1.64]], WHITE);
  for (const [x, y] of [[-3.62, -1.4], [3.62, 1.1], [-0.46, 1.5], [0.42, -1.5], [3.3, 1.62], [-3.1, -1.62]]) d.at(x, y, 0.84, { rx: Math.PI / 2 }, () => d.bolts(0, 0, 1, 0.06, INK.silver));
  d.tile([[3.06, -0.86, 0.846], [3.82, -0.86, 0.846], [3.82, 0.9, 0.846], [3.06, 0.9, 0.846]], 1);
  // Name on the upper edge, read from above and from the front
  d.tile([[-0.9, 1.806, 0.62], [2.3, 1.806, 0.62], [2.3, 1.806, 0.0], [-0.9, 1.806, 0.0]], 0);
  return d.finish();
}
function fan() {
  const d = new Pen(), n = 11;
  along(d, [[0.44, -0.26], [0.46, 0.06], [0.42, 0.14], [0.16, 0.17], [0, 0.17]], [BLACK, BLACK, BLACK, YELLOW], { n: 44, mats: [M.paint, M.paint, M.paint, M.signal], crease: 0.5 });
  for (let b = 0; b < n; b += 1) d.at(0, 0, 0, { rz: (b / n) * TAU }, () => {
    const rows: Vec3[][] = [];
    for (let i = 0; i <= 9; i += 1) {
      const t = i / 9, r = mix(0.42, HUB - 0.05, t), sweep = 0.62 * t * t + 0.1 * t, half = mix(0.25, 0.235, t) * (1 + 0.5 * t), tilt = mix(0.62, 0.36, t);
      rows.push([-1, -0.5, 0, 0.5, 1].map((k): Vec3 => { const a = sweep + (k * half * Math.cos(tilt)) / Math.max(r, 0.6); return [Math.sin(a) * r, Math.cos(a) * r, -k * half * Math.sin(tilt) * 1.1 - 0.04 + 0.05 * (1 - k * k)]; }));
    }
    d.net(rows, 0x39424b, { mat: M.paint });
  });
  // A thin ring ties the blade tips together
  along(d, [[HUB - 0.07, -0.1], [HUB - 0.02, -0.1], [HUB - 0.02, 0.08], [HUB - 0.07, 0.08], [HUB - 0.07, -0.1]], 0x39424b, { n: 80, mat: M.paint, edge: false });
  return d.finish();
}
function fins() {
  const d = new Pen();
  for (const [x0, x1] of [[-3.55, -1.05], [-0.72, 3.5]]) {
    const n = Math.round((x1 - x0) / 0.088);
    for (let i = 0; i <= n; i += 1) d.box(mix(x0, x1, i / n), 0, 0.28, 0.022, 3.1, 0.62, 0xc3cbd0, { mat: M.metal, edge: i % 6 === 0 });
    for (const y of [-1.2, 1.2]) d.box((x0 + x1) / 2, y, 0.595, x1 - x0, 0.1, 0.012, 0xc3cbd0, { mat: M.metal, edge: false });
  }
  // Cold plate over the chip
  d.block(-0.2, 0, -0.09, 2.0, 1.9, 0.12, 0.03, COPPER, { mat: M.brass });
  return d.finish();
}
function pipes() {
  const d = new Pen();
  for (let i = 0; i < 5; i += 1) {
    const y = -0.72 + i * 0.36, spread = (i - 2) * 0.24, pts: Vec3[] = [];
    const key: Vec3[] = [[-3.5, y + spread, 0.36], [-2.3, y + spread, 0.36], [-1.3, y + spread * 0.5, 0.22], [-0.8, y * 0.9, 0.0], [0.4, y * 0.9, 0.0], [0.95, y + spread * 0.5, 0.2], [1.9, y + spread, 0.36], [3.46, y + spread, 0.36]];
    for (let k = 0; k < key.length - 1; k += 1) for (let j = 0; j < 8; j += 1) {
      const [a, b, c, e] = [key[Math.max(0, k - 1)], key[k], key[k + 1], key[Math.min(key.length - 1, k + 2)]], t = j / 8;
      pts.push([0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + e[q]) * t ** 3)) as Vec3);
    }
    pts.push(key[key.length - 1]);
    d.pipe(pts, 0.085, COPPER, { n: 12, mat: M.brass });
  }
  return d.finish();
}

function board() {
  const d = new Pen();
  const shape: Point[] = [[-3.82, -1.5], [-2.72, -1.5], [-2.72, -1.86], [-0.36, -1.86], [-0.36, -1.5], [3.72, -1.5], [3.8, -1.42], [3.8, 1.5], [-3.82, 1.5]];
  d.cut(shape, [circle(0.08, 14, -3.6, 1.28), circle(0.08, 14, 3.58, 1.28), circle(0.08, 14, 3.58, -1.28), circle(0.08, 14, -3.6, -1.28)], -0.3, -0.23, 0x12392f, { mat: 23, side: 0x0d2b24, edge: true });
  for (let i = 0; i < 34; i += 1) { const x = -2.64 + i * 0.066; if (i === 9 || i === 10) continue; for (const z of [-0.222, -0.308]) d.block(x, -1.7, z, 0.05, 0.28, 0.016, 0.002, 0xf0c552, { mat: M.paint }); }
  // The chip on its carrier
  d.block(-0.2, 0, -0.2, 1.72, 1.72, 0.06, 0.02, 0x1e4a3a, { mat: M.paint, edge: true });
  for (const s of [-1, 1]) for (const t of [-1, 1]) for (let i = 0; i < 5; i += 1) d.block(-0.2 + s * (0.68 - i * 0.12), t * 0.74, -0.165, 0.06, 0.09, 0.03, 0.006, 0xb5a58a, { mat: M.paint });
  // Memory round the chip
  for (const [x, y, turn] of [[-1.62, 0.62, 0], [-1.62, -0.28, 0], [-1.62, -1.1, 0], [1.22, 0.62, 0], [1.22, -0.28, 0], [1.22, -1.1, 0], [-0.62, 1.22, 1], [0.24, 1.22, 1]]) {
    d.block(x, y, -0.185, turn ? 0.72 : 0.52, turn ? 0.5 : 0.72, 0.09, 0.02, BLACK, { mat: M.paint, edge: true });
    d.at(x - (turn ? 0.28 : 0.18), y + (turn ? 0.16 : 0.27), -0.138, { rx: Math.PI / 2 }, () => d.turn([[0.03, 0], [0.03, 0.004], [0, 0.004]], WHITE, { n: 12, edge: false }));
  }
  // Supply: coils, switches, capacitors
  for (let i = 0; i < 10; i += 1) {
    const y = 1.22 - i * 0.272;
    d.block(2.42, y, -0.12, 0.34, 0.22, 0.22, 0.03, 0x4a545d, { mat: M.paint, edge: true });
    d.block(2.02, y, -0.195, 0.2, 0.2, 0.07, 0.01, BLACK, { mat: M.paint });
    d.at(2.86, y, -0.23, { rx: Math.PI / 2 }, () => d.turn([[0.1, 0], [0.1, 0.24], [0.085, 0.26], [0, 0.26]], [INK.silver, INK.silver, i % 2 ? INK.silver : 0x39424b], { n: 18, mat: M.metal, edge: false }));
  }
  for (let i = 0; i < 5; i += 1) {
    const y = 1.1 - i * 0.48;
    d.block(-2.46, y, -0.12, 0.34, 0.34, 0.22, 0.03, 0x4a545d, { mat: M.paint, edge: true });
    d.at(-2.96, y, -0.23, { rx: Math.PI / 2 }, () => d.turn([[0.1, 0], [0.1, 0.24], [0.085, 0.26], [0, 0.26]], INK.silver, { n: 18, mat: M.metal, edge: false }));
  }
  let seed = 7;
  const r = () => ((seed = (seed * 137 + 59) % 997) / 997);
  for (let i = 0; i < 150; i += 1) {
    const x = mix(-3.5, 3.6, r()), y = mix(-1.36, 1.36, r());
    if (Math.abs(x + 0.2) < 2.05 && Math.abs(y) < 1.5 && (Math.abs(x + 0.2) < 1.0 || Math.abs(x + 0.2) > 1.1)) continue;
    if (Math.abs(x - 2.45) < 0.62 || Math.abs(x + 2.7) < 0.5) continue;
    d.block(x, y, -0.215, 0.05 + 0.05 * r(), 0.05 + 0.03 * r(), 0.04, 0.005, r() > 0.5 ? 0xb5a58a : BLACK, { mat: M.paint });
  }
  // Power socket on the upper edge
  d.block(3.12, 1.46, -0.06, 1.0, 0.36, 0.3, 0.03, BLACK, { mat: M.paint, edge: true });
  for (let i = 0; i < 12; i += 1) d.block(2.73 + (i % 6) * 0.156, 1.645, -0.12 + Math.floor(i / 6) * 0.13, 0.1, 0.01, 0.08, 0.002, 0x050607, { mat: M.clay });
  return d.finish();
}
/** The die: bare silicon, its cells drawn by the shader. */
function die() {
  const d = new Pen();
  d.block(-0.2, 0, -0.15, 1.02, 1.02, 0.05, 0.008, 0x3f4a55, { mat: 23, edge: true });
  return d.finish();
}
function back() {
  const d = new Pen();
  const slots = Array.from({ length: 9 }, (_, i) => { const x = 1.95 + i * 0.19; return [[x, -1.0], [x + 0.09, -1.0], [x + 0.36, 0.95], [x + 0.27, 0.95]] as Point[]; });
  d.cut([[-3.84, -1.46], [3.44, -1.46], [3.84, -1.06], [3.84, 1.52], [-3.84, 1.52]], slots.slice(0, 8), -0.54, -0.44, DARK, { bevel: 0.025, mat: M.paint });
  // Read from behind: left is +x
  d.tile([[1.5, -0.62, -0.548], [-3.1, -0.62, -0.548], [-3.1, 0.82, -0.548], [1.5, 0.82, -0.548]], 2);
  for (const [x, y] of [[-3.6, 1.28], [3.58, 1.28], [3.58, -0.98], [-3.6, -1.22], [-0.2, 1.24], [-0.2, -1.2]]) d.at(x, y, -0.54, { rx: -Math.PI / 2 }, () => d.bolts(0, 0, 1, 0.06, INK.silver));
  return d.finish();
}
function bracket() {
  const d = new Pen();
  d.at(-4.02, 0, 0, { ry: -Math.PI / 2 }, () => {
    // Local x runs along world z
    const ports: [number, number, number][] = [[0.98, 0.36, 0.5], [0.42, 0.36, 0.5], [-0.14, 0.36, 0.5], [-0.74, 0.34, 0.6]];
    d.cut(rounded(1.46, 4.3, 0.06, 3, 0.17, 0.1), [...ports.map(([y, w, h]) => rounded(w * 0.6, h * 0.82, 0.05, 2, -0.02, y)), ...Array.from({ length: 4 }, (_, i) => rounded(0.14, 1.7, 0.06, 3, 0.36 + i * 0.16 - 0.04, 0.12))], -0.03, 0.03, INK.silver, { bevel: 0.01, mat: M.metal });
    for (const [y, w, h] of ports) { d.block(-0.02, y, -0.2, w * 0.58, h * 0.8, 0.4, 0.03, BLACK, { mat: M.paint }); d.block(-0.02, y, 0.005, w * 0.24, h * 0.6, 0.02, 0.005, 0x59656f, { mat: M.metal }); }
    d.block(0.17, 2.25, -0.2, 1.46, 0.05, 0.46, 0.012, INK.silver, { mat: M.metal });
  });
  return d.finish();
}
/** Foot the card stands on in the show. */
function stand() {
  const d = new Pen();
  for (const x of [-2.4, 2.4]) d.at(x, -2.28, 0.1, { ry: Math.PI / 2 }, () => d.cut([[-1.0, -0.2], [1.0, -0.2], [1.0, -0.1], [0.62, 0.34], [0.52, 0.34], [0.52, 0.02], [-0.62, 0.02], [-0.62, 0.34], [-0.72, 0.34], [-1.0, -0.1]], [], -0.12, 0.12, WHITE, { bevel: 0.02, mat: M.paint }));
  d.rod([-2.4, -2.36, 0.1], [2.4, -2.36, 0.1], 0.07, INK.silver, { n: 16, mat: M.chrome });
  return d.finish();
}

export const card: Exhibit = {
  yaw: 0.5, pitch: 0.2, turned: [0.72, 0.4], spread: 1.5, centre: [0, -0.35, 0], middle: [0, 0.35, 0.4], floor: -2.49, value: 0.55,
  pace: (value) => 1.5 + value * 16,
  build: () => ({ shroud: shroud(), fan: fan(), fins: fins(), pipes: pipes(), board: board(), die: die(), back: back(), bracket: bracket(), stand: stand() }),
  stand(s: State) {
    // Apart, the layers stand like stairs, so that none hides the chip.
    const cover = out(s, [0, -0.3, 4.1], 0, 0.85), blades = out(s, [0, -0.2, 3.1], 0.05, 0.9), cold = out(s, [0, -0.1, 1.9], 0.12, 1), raised = out(s, [0, 1.75, -0.3], 0.2, 1);
    return [
      { part: 'shroud', at: cover }, ...FANS.map((x, i) => ({ part: 'fan', key: `fan${i}`, at: on(blades, pose(x, 0, 0.66, 0, 0, i ? s.turn : -s.turn)) })),
      { part: 'fins', at: cold }, { part: 'pipes', at: cold }, { part: 'board', at: raised }, { part: 'die', at: on(raised, out(s, [0, 0, 0.16], 0.5, 1)) },
      { part: 'back', at: out(s, [0, 2.3, -2.1], 0.05, 0.9) }, { part: 'bracket', at: out(s, [-1.3, 0.9, -0.3], 0.1, 0.9) }, { part: 'stand', at: out(s, [0, 0, 0]) },
    ];
  },
  marks: [['shroud', 'shroud', [2.4, 1.82, 0.6]], ['fans', 'fan0', [0, 1.3, 0]], ['fins', 'fins', [2.4, 1.55, 0.3]], ['pipes', 'pipes', [-3.5, 1.2, 0.36]], ['chip', 'die', [-0.2, 0.5, -0.12]], ['memory', 'board', [0.24, 1.4, -0.15]], ['contacts', 'board', [-1.5, -1.8, -0.2]], ['plate', 'back', [-1.0, 1.52, -0.5]], ['ports', 'bracket', [-4.0, 2.2, 0.2]]],
  pictures: [
    { w: 900, h: 174, draw(g, w, h) { g.fillStyle = '#2a3138'; g.fillRect(0, 0, w, h); write(g, 'NEAREST NEIGHBOURS', 30, 122, 104, { color: '#ffd400', fit: w - 60 }); } },
    { w: 210, h: 486, draw(g, w, h) { g.fillStyle = '#2a3138'; g.fillRect(0, 0, w, h); g.save(); g.translate(150, h - 24); g.rotate(-Math.PI / 2); write(g, 'QZ—03', 0, 0, 120, { color: '#e3e8ea', fit: h - 48 }); g.restore(); } },
    { w: 1000, h: 312, draw(g, w, h) { g.fillStyle = '#2a3138'; g.fillRect(0, 0, w, h); write(g, 'k-NN', 20, 236, 270, { color: '#ffd400', fit: 620 }); write(g, 'DISTANCE', 670, 120, 70, { color: '#e3e8ea', fit: 310 }); write(g, 'SORT', 670, 178, 70, { color: '#e3e8ea', fit: 310 }); write(g, 'VOTE', 670, 236, 70, { color: '#e3e8ea', fit: 310 }); } },
  ],
  light(s, at, glows) {
    glows.add(at('die', [-0.2, 0, -0.05]), 1.5, [1, 0.8, 0.2], 0.28 * s.value * smooth(0.3, 1, s.apart));
  },
  values: (s) => ({ u_a: s.value }),
};
