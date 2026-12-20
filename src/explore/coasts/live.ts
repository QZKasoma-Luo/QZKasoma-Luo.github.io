// The table while it is live: push the gantry, turn the table, let the water out.
import { Spring, clamp, mix, smooth } from '../../scene/math';
import { inWorker } from '../kit/inworker';
import { Player, gesture } from '../kit/player';
import type { Now } from '../kit/player';
import { OPEN, camera, contain, createStudio, locate } from '../kit/studio';
import type { View } from '../kit/studio';
import { LOOKS } from './looks';
import { BEAM, ENDS, RAIL, build } from './model';
import { DEEP, LOWEST, PINS, WIDE } from './places';
import type { Coast } from './places';
import { read } from './relief';
import type { Relief } from './relief';
import { CHUNK, START, Show, penAt } from './scene';

export interface Table {
  /** 0–1 along the rails. */
  push(to: number): void;
  above(on: boolean): void;
  keep(on: boolean): void;
  /** Metres. */
  water(level: number): void;
}
export interface Told {
  /** The gantry moved: 0–1 along the rails. */
  moved(at: number): void;
  /** Heights under the beam from north to south on both coasts, in metres. */
  section(estuary: Float32Array, salish: Float32Array): void;
  /** Where the pen is, 0–1 from the north, and what it reads. */
  pen(at: number, estuary: number, salish: number): void;
}
const SAMPLES = 145;

async function relief(coast: Coast): Promise<Relief> {
  const r = await inWorker<Relief | null>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: coast }), () => read(coast));
  return r ?? read(coast);
}

export async function mount(host: HTMLElement, canvas: HTMLCanvasElement, tell: Told): Promise<Table> {
  const reliefs = await Promise.all([relief('estuary'), relief('salish')]);
  const studio = createStudio(canvas, CHUNK), phone = getComputedStyle(host).getPropertyValue('--look').trim() === 'tall', show = new Show(studio, build(), reliefs, !phone);
  const marks = PINS.map((p, i) => ({ el: host.querySelector<HTMLElement>(`[data-pin="${p.id}"]`)!, pin: p, head: show.head(i) })).filter((m) => m.el);
  const gate = new Spring(START.gate, 0.34, 1), yaw = new Spring(0, 1, 1), tip = new Spring(0, 1, 1), above = new Spring(0, 0.55, 1), keep = new Spring(0, 0.7, 1), level = new Spring(0, 0.8, 1);
  const lines = [new Float32Array(SAMPLES), new Float32Array(SAMPLES)];
  let drawn = 99;

  /** The four corners of the table's frame, at the height of the land. */
  const corners = [-1, 1].flatMap((x) => [-1, 1].map((z) => [x * (ENDS + 0.5), 0, z * (RAIL + 0.5)] as [number, number, number]));
  const view = (now: Now): View => {
    const l = now.look, a = smooth(0, 1, above.value), calm = now.quiet ? 0 : 1 - a * 0.7, wide = now.width / now.height;
    const still: View = { target: l.target, dist: l.dist, near: l.near, far: l.far, yaw: l.yaw, pitch: l.pitch, span: now.span, cx: now.cx, cy: now.cy };
    const turned: View = {
      ...still,
      yaw: mix(l.yaw + yaw.value, 0, a) + player.lean[0].value * 0.05 * calm,
      pitch: clamp(mix(l.pitch + tip.value, 1.34, a) - player.lean[1].value * 0.03 * calm, 0.2, 1.4),
      cy: mix(now.cy, 0.5, a),
    };
    if (now.tall) return contain(turned, wide, corners, 0.015, 0.985);
    // Turned any way, the table keeps clear of the text on its left. Seen from above it is
    // as high as the title, so it starts where the title ends.
    const edge = corners.map((c) => locate(camera(still, wide).vp, c)[0]), steep = smooth(0.8, 1.15, turned.pitch);
    return contain(turned, wide, corners, mix(Math.min(...edge), 0.395, steep), mix(Math.max(...edge, 0.96), 0.915, steep));
  };
  const player: Player = new Player({
    host, canvas, studio, looks: LOOKS, start: 8, springs: [gate, yaw, tip, above, keep, level], passes: show.slab,
    step(now) {
      const x = gate.value;
      if (Math.abs(x - drawn) > 0.004) {
        drawn = x;
        const q = clamp(x, -WIDE / 2, WIDE / 2);
        for (let i = 0; i < SAMPLES; i += 1) {
          const z = (i / (SAMPLES - 1) - 0.5) * DEEP;
          lines[0][i] = show.height('estuary', q, z);
          lines[1][i] = show.height('salish', q, z);
        }
        tell.moved((x + ENDS) / (2 * ENDS));
        tell.section(lines[0], lines[1]);
      }
      const z = penAt(now.time), f = clamp(z / DEEP + 0.5) * (SAMPLES - 1), i = Math.min(SAMPLES - 2, Math.floor(f));
      tell.pen(f / (SAMPLES - 1), mix(lines[0][i], lines[0][i + 1], f - i), mix(lines[1][i], lines[1][i + 1], f - i));
    },
    shot(now) {
      const s = { gate: gate.value, level: level.value, keep: keep.value };
      return show.frame(s, now.time, now.night, view(now), OPEN, now.shadow || Math.abs(gate.velocity) > 0.05, 0.5 + Math.min(1.4, Math.abs(gate.velocity) * 0.12));
    },
    after() {
      player.label(marks.map(({ el, pin, head }) => ({ el, at: head, hidden: Show.shown(pin.coast, pin.at[0], gate.value) < 0.6 })));
    },
  });

  /** Screen position of the beam's two ends, in pixels. */
  const beam = (x: number) => [1, -1].map((k) => { const [u, v] = locate(player.camera!.vp, [x, BEAM, k * RAIL]); return [u * player.width, v * player.height]; });
  const near = (e: PointerEvent) => {
    if (!player.camera) return false;
    const box = host.getBoundingClientRect(), px = e.clientX - box.left, py = e.clientY - box.top, reach = e.pointerType === 'mouse' ? 26 : 40;
    const [a, b] = beam(gate.value), feet = [1, -1].map((k) => { const [u, v] = locate(player.camera!.vp, [gate.value, -0.8, k * RAIL]); return [u * player.width, v * player.height]; });
    return [[a, b], [a, feet[0]], [b, feet[1]]].some(([p, q]) => {
      const l = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 || 1, t = clamp(((px - p[0]) * (q[0] - p[0]) + (py - p[1]) * (q[1] - p[1])) / l);
      return Math.hypot(px - p[0] - t * (q[0] - p[0]), py - p[1] - t * (q[1] - p[1])) < reach;
    });
  };
  let push = false, from = 0, side = 0, lift = 0, way = [1, 0];
  gesture(host, {
    start(e) {
      push = near(e);
      from = gate.value;
      side = yaw.target;
      lift = tip.target;
      if (!push || !player.camera) return;
      const a = beam(from), b = beam(from + 1), d = [(b[0][0] + b[1][0] - a[0][0] - a[1][0]) / 2, (b[0][1] + b[1][1] - a[0][1] - a[1][1]) / 2], l = d[0] ** 2 + d[1] ** 2 || 1;
      way = [d[0] / l, d[1] / l];
    },
    move(dx, dy) {
      if (push) gate.snap(clamp(from + dx * way[0] + dy * way[1], -ENDS, ENDS));
      else {
        yaw.target = clamp(side + dx * 0.0046, -0.7, 0.4);
        tip.target = clamp(lift + dy * 0.0036, -0.28, 0.6);
        above.target = 0;
      }
      player.next();
    },
    end(vx, vy) {
      if (push) gate.target = clamp(gate.value + (vx * way[0] + vy * way[1]) * 0.22, -ENDS, ENDS);
      player.next();
    },
  });
  host.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' && !e.buttons) host.classList.toggle('can-push', !(e.target as Element).closest('a, button, input') && near(e));
  }, { passive: true });

  return {
    push(to) { gate.target = mix(-ENDS, ENDS, clamp(to)); player.forgive(); },
    above(on) { above.target = on ? 1 : 0; if (on) yaw.target = tip.target = 0; player.forgive(); },
    keep(on) { keep.target = on ? 1 : 0; player.next(); },
    water(m) { level.target = clamp(m, LOWEST, 0); player.next(); },
  };
}
