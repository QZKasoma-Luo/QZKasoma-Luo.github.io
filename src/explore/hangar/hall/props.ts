// The exhibits of the cabins: models that other Explore pages already have, at a smaller
// scale. They are heavy, so each cabin fetches its own when it is needed (props.worker.ts).
import type { Sheet } from '../../../scene/draft';
import { mix, multiply, pose, smooth } from '../../../scene/math';
import type { Mat4, Vec3 } from '../../../scene/math';
import { build as buildCampus } from '../../campus/model';
import { hand } from '../../line/hand';
import { build as buildLine } from '../../line/model';
import { EXHIBITS } from '../../machines/exhibits';
import type { Stand, State } from '../../machines/rig';
import { Pen } from '../../kit/pen';
import { OWN } from './boards';
import { BELT, ROUND, TANK } from './cabins';
import { HALL_M as H } from './matter';
import type { Cabin } from './plan';

/** One thing in a cabin: which part, where in the cabin's frame, and how it is drawn. */
export type Piece = Pick<Stand, 'part' | 'at' | 'tint' | 'ink' | 'glass'>;
export interface Prop {
  build(): Record<string, Sheet>;
  /** `on`: how awake the cabin is, 0–1. */
  stand(time: number, on: number): Piece[];
  /** Lights that belong to it: place, size, colour, strength. */
  glow?(time: number, on: number): [Vec3, number, Vec3, number][];
}

/** Pictures move to their place on the hall's sheet. Glass gets the colour the hall's glass shader knows as clear. */
function adopt(sheets: Record<string, Sheet>, own: number, keep: string[], glass: string[] = []): Record<string, Sheet> {
  return Object.fromEntries(keep.map((name) => {
    const s = sheets[name], c = s.color;
    for (let i = 0; i < c.length; i += 4) {
      if (glass.includes(name)) c.set([255, 255, 255], i);
      else if (c[i + 3] === 21 && c[i + 2] < 51) { c[i + 2] += own; c[i + 3] = H.board; }
    }
    return [name, s];
  }));
}
const machine = (id: string, keep: string[], glass: string[] = []) => Object.fromEntries(Object.entries(adopt(EXHIBITS[id].build(), OWN[id], keep, glass)).map(([k, s]) => [`${id}.${k}`, s]));
/** The parts of a machine as they stand in its own room, seen from this cabin. */
function rig(id: string, base: Mat4, state: Partial<State>, keep: string[], ink = 0.45): Piece[] {
  const all = EXHIBITS[id].stand({ apart: 0, value: EXHIBITS[id].value, time: 0, turn: 0, ...state });
  return all.filter((t) => !t.hidden && keep.includes(t.part)).map((t) => ({ part: `${id}.${t.part}`, at: multiply(base, t.at), tint: t.tint, glass: t.glass, ink }));
}
/** Stand a machine's plate at a point of the cabin. */
const put = (id: string, x: number, y: number, z: number, s: number, ry: number): Mat4 => pose(x, y - EXHIBITS[id].floor * s, z, ry, 0, 0, s);

const CUT = ['housing', 'guard', 'ring', 'arm', 'table', 'legs', 'press', 'ram', 'motor', 'base', 'box', 'wood', 'bark', 'cut', 'rind', 'chip'];
const CARD = ['shroud', 'fan', 'fins', 'board', 'back', 'bracket', 'stand'], PHONE = ['frame', 'panel', 'glass', 'cameras', 'back', 'stand'], INDEX = ['shell', 'lid', 'drawer', 'full', 'best', 'other', ...Array.from({ length: 9 }, (_, i) => `label${i}`)];
const ROV = ['left', 'right', 'base', 'floatL', 'floatR', 'tube', 'tray', 'cap', 'leads', 'battery', 'collar', 'dome', 'camera', 'nozzle', 'propeller', 'lamp', 'arm', 'claw', 'tether'], NODE = ['frame', 'weight', 'tray', 'core', 'ball', 'cover', 'head', 'leads', 'probe'];

/** The debarker stands across its cabin: how large, which way the logs run, where. */
export const MILL = { s: 0.4, ry: 1.26, x: -0.72, z: -2.35 };
const DEBARK = put('debarker', MILL.x, 0.16, MILL.z, MILL.s, MILL.ry);

/** Water and the panes round it. */
function tank(): Sheet {
  const d = new Pen(), { w, d: deep, h } = TANK, X = w / 2 - 0.03, Z = deep / 2 - 0.03, top = h - 0.22, water = 0x1f9fd8, clear = 0xffffff;
  const round = (x: number, z: number, y0: number, y1: number, color: number) => {
    d.quad([-x, y0, z], [x, y0, z], [x, y1, z], [-x, y1, z], color, H.panel).quad([x, y0, -z], [-x, y0, -z], [-x, y1, -z], [x, y1, -z], color, H.panel);
    d.quad([x, y0, z], [x, y0, -z], [x, y1, -z], [x, y1, z], color, H.panel).quad([-x, y0, -z], [-x, y0, z], [-x, y1, z], [-x, y1, -z], color, H.panel);
  };
  round(X - 0.02, Z - 0.02, 0.02, top, water);
  d.quad([-X, top, Z], [X, top, Z], [X, top, -Z], [-X, top, -Z], water, H.panel);
  round(X + 0.02, Z + 0.02, 0.02, h - 0.02, clear);
  return d.finish();
}

const CYCLE = 5.6, STEP = 1.72, SPOT = -0.95;
export const PROPS: Partial<Record<Cabin, Prop>> = {
  campus: {
    build() { const m = buildCampus(); return { ground: m.ground, own: m.own }; },
    stand(time, on) {
      const { at, lean, r } = ROUND, base = multiply(pose(at[0], at[1], at[2], 0, lean), pose(0, -0.01, 0, 0.9 - time * 0.05, 0, 0, r / 10.04));
      return [{ part: 'ground', at: base, ink: 0.3 }, { part: 'own', at: base, ink: 0.4, tint: [1, 0.8, 0, 0.55 + 0.4 * on] }];
    },
  },
  mill: {
    build: () => machine('debarker', CUT),
    stand: (time, on) => rig('debarker', DEBARK, { time: time * mix(0.35, 1, on), turn: time * 2.1 * mix(0.35, 1, on), value: 0.62 }, CUT),
  },
  line: {
    build() { const m = buildLine(); return { placer: m.placer, bridge: m.bridge, head: m.head, cart: m.cartA, a1: m.a1, a2: m.a2, a3: m.a3, lamp: m.lamp }; },
    stand(time, on) {
      const { y, z } = BELT, base = (x: number, dy = 0, dz = 0) => pose(x, dy, z + dz), t = time * mix(0.5, 1, on) / CYCLE, n = Math.floor(t), q = t - n, go = smooth(0.8, 1, q);
      const out: Piece[] = [{ part: 'placer', at: base(SPOT), ink: 0.5 }, { part: 'cart', at: base(SPOT, 0, 1.28), ink: 0.45 }];
      const [hx, hy, hz] = hand(q < 0.78 ? q / 0.78 : -1, n % 7);
      out.push({ part: 'bridge', at: base(SPOT + hx - 0.26), ink: 0.5 }, { part: 'head', at: base(SPOT + hx - 0.26, y + hy, hz), ink: 0.5 });
      // Boards go one place on when the machine is done with the one it has.
      for (let i = -1; i <= 3; i += 1) { const x = SPOT + (i + go) * STEP, done = i + go > 0.5 ? 'a3' : i + q > 0.4 ? 'a2' : 'a1'; if (Math.abs(x) < 3.1) out.push({ part: i < 0 ? 'a1' : i > 0 ? 'a3' : done, at: base(x, y), ink: 0.6 }); }
      const tone: [number, number, number, number][] = [[1, 0.2, 0.12, 0.25], [1, 0.72, 0.08, 0.25], [0.2, 0.86, 0.42, 1]];
      tone.forEach((c, i) => out.push({ part: 'lamp', at: base(SPOT - 1.1, 2.61 + (2 - i) * 0.135, -0.6), tint: c, ink: 0.4 }));
      return out;
    },
    glow: (_, on) => [[[SPOT - 1.1, 2.68, BELT.z - 0.6], 0.34, [0.2, 0.86, 0.42], 0.5 * on]],
  },
  bench: {
    build: () => ({ ...machine('card', CARD), ...machine('phone', PHONE, ['glass']), ...machine('index', INDEX) }),
    stand(time, on) {
      const t = time * mix(0.2, 1, on);
      return [
        ...rig('card', put('card', -1.2, 0.86, -2.72, 0.225, 0.3), { turn: time * mix(2, 11, on) }, CARD), ...rig('phone', put('phone', 0.12, 0.86, -2.46, 0.1, -0.12), {}, PHONE, 0.3),
        ...rig('index', put('index', 0.84, 0.86, -2.8, 0.145, -0.2), { time: t, value: 0.5 + 0.5 * Math.sin(t * 0.5) }, INDEX, 0.35),
      ];
    },
  },
  lab: {
    build: () => ({ ...machine('rov', ROV, ['dome']), ...machine('node', NODE, ['ball']), tank: tank() }),
    stand(time, on) {
      const [x, y, z] = TANK.at, t = time * 0.6, s = 0.3;
      const swim = multiply(pose(x - 0.28 + 0.16 * Math.sin(t * 0.7), y + 1.2 + 0.07 * Math.sin(t * 1.3), z + 0.06 + 0.1 * Math.cos(t * 0.5), -0.75 + 0.22 * Math.sin(t * 0.6)), pose(0, 0, 0, 0, 0.05 * Math.sin(t), 0.05 * Math.cos(t * 0.8), s));
      return [...rig('rov', swim, { turn: time * mix(1, 6, on), time }, ROV), ...rig('node', put('node', x + 1.2, y + 0.06, z + 0.1, 0.19, -0.5), {}, NODE, 0.35), { part: 'tank', at: pose(x, y, z), glass: true }];
    },
  },
};
/** What the shader needs to end the logs at the machine: its middle and the way through it, in the cabin's frame. */
export const LOG = { at: [MILL.x, MILL.z], way: [Math.sin(MILL.ry) / MILL.s, Math.cos(MILL.ry) / MILL.s], cut: 3.95 };
