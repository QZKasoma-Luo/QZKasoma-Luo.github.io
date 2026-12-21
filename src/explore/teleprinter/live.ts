// The teleprinter while it runs: what waits to be printed, a closer look, and the keys on
// the model itself, which can be pressed.
import { Spring, add, clamp, lerp3, mix, scale, smooth } from '../../scene/math';
import type { Vec3 } from '../../scene/math';
import { inWorker } from '../kit/inworker';
import { Player, gesture } from '../kit/player';
import type { Now } from '../kit/player';
import { OPEN, createStudio, fit, locate } from '../kit/studio';
import type { Fade, View } from '../kit/studio';
import { CR, FIGURES, HAN, LETTERS, LF, SIGNS, SPACE, codebook } from './code';
import { fonts } from './ink';
import { LOOKS } from './looks';
import { Machine } from './machine';
import { KEYS, PAGE, PUNCH, TAPE, build } from './model';
import type { Key, Model } from './model';
import { sheet, tape } from './paths';
import type { Band } from './paths';
import { CHUNK, Show } from './scene';
import { Clatter } from './sound';

export type Spot = 'all' | 'sheet' | 'tape';
export interface Told {
  /** How much of the message sent last is on the paper, 0–1. */
  done(part: number): void;
}
export interface Desk {
  /** Print these lines, in place of whatever was still to come. */
  send(lines: string[]): void;
  /** Signs from the reader's own keyboard. */
  type(text: string): void;
  look(at: Spot): void;
  sound(on: boolean): void;
}
/** Both edges of a band of paper, from the line or the punch on, over so many units. */
function edges({ n, data }: Band, half: number, long: number) {
  const row = (r: number, i: number) => [...data.subarray((r * n + i) * 4, (r * n + i) * 4 + 3)] as Vec3, out: Vec3[] = [];
  for (let i = 0; i < n; i += 5) {
    const s = data[i * 4 + 3];
    if (s >= 0 && s <= long) for (const e of [-half, half]) out.push(add(row(0, i), scale(row(1, i), e)));
  }
  return out;
}
/** Where to look from close by, and what has to be in the picture. */
const SPOTS: Record<'sheet' | 'tape', { target: Vec3; yaw: number; pitch: number; show: Vec3[] }> = {
  sheet: { target: [0, 5.75, 0], yaw: 0.12, pitch: 0.22, show: [...edges(sheet(), PAGE.half, 99), [-4.66, 2.6, 1.4], [4.66, 2.6, 1.4]] },
  tape: { target: [4, 2, 5], yaw: 0.24, pitch: 0.36, show: [...edges(tape(), TAPE.wide / 2, 11.5), [PUNCH.x - 1, PUNCH.y + 1.6, PUNCH.z], [PUNCH.x + 1.1, PUNCH.y + 1.6, PUNCH.z], [PUNCH.x + 1.2, 1, 1.6]] },
};

export async function mount(host: HTMLElement, canvas: HTMLCanvasElement, tell: Told): Promise<Desk> {
  const [model] = await Promise.all([inWorker<Model>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), build), fonts()]);
  const studio = createStudio(canvas, CHUNK), show = new Show(studio, model), machine = new Machine(), clatter = new Clatter();
  const near = new Spring(0, 0.6, 1), side = new Spring(0, 0.6, 1), yaw = new Spring(0, 1, 1), tip = new Spring(0, 1, 1);
  machine.onBeat = (b) => clatter.beat(b);
  // Counted in beats: where the message sent last began, and how long it is. None is under way while `long` is 0.
  let from = 0, long = 0;

  const words = [...host.closest('.stage')!.querySelectorAll('.stage-title, .tele-desk')];
  let spots: Record<'sheet' | 'tape', View> | null = null, edge = OPEN;
  /** Close up the paper fills what the words and the menu bar leave free. */
  function frame({ width, height, tall, look }: Now) {
    const r = host.getBoundingClientRect(), left = tall ? 10 : Math.max(...words.map((w) => w.getBoundingClientRect().right)) - r.left + 26, roof = tall ? 10 : 88;
    const box: [number, number, number, number] = [left / width, roof / height, 1 - (tall ? 10 : 22) / width, 1 - (tall ? 10 : 26) / height];
    const of = ({ target, yaw, pitch, show }: (typeof SPOTS)['sheet']) => fit({ target, yaw, pitch, dist: look.dist, near: 8, far: look.far, span: 10, cx: 0.5, cy: 0.5 }, width / height, show, box);
    spots = { sheet: of(SPOTS.sheet), tape: of(SPOTS.tape) };
    // What is left of the tape and above the machine goes over into dots before it meets a word.
    edge = tall ? { ...OPEN, y: [-2, -1, 1 - 60 / height, 1 - 4 / height] } : { x: [(left - 44) / width, (left + 90) / width, 2, 3], y: [-2, -1, 1 - 150 / height, 1 - 70 / height] };
  }
  const view = (now: Now): View => {
    const l = now.look, n = smooth(0, 1, near.value), free = now.quiet ? 0 : 1, q = side.value, { sheet: a, tape: b } = spots!, to = (k: 'cx' | 'cy' | 'yaw' | 'pitch') => mix(a[k], b[k], q);
    return {
      target: lerp3(l.target, lerp3(a.target, b.target, q), n), dist: l.dist, near: mix(l.near!, 8, n), far: l.far, span: now.span * (mix(a.span, b.span, q) / now.span) ** n,
      cx: mix(now.cx, to('cx'), n), cy: mix(now.cy, to('cy'), n),
      yaw: mix(l.yaw, to('yaw'), n) + yaw.value + (0.035 * Math.sin((now.time - 8) * 0.21) + player.lean[0].value * 0.045) * free,
      pitch: clamp(mix(l.pitch, to('pitch'), n) + tip.value - player.lean[1].value * 0.025 * free, 0.06, 1.3),
    };
  };
  /** Slides in from the border as soon as the camera sets off, because the machine passes under the words on its way to either paper. */
  const fade = (): Fade => {
    const off = smooth(0, 0.3, near.value), low = smooth(0, 0.3, side.value), [a, b] = edge.x, [, , c, d] = edge.y;
    const x = off * Math.max(low, 1 - smooth(0.75, 1, near.value)), y = off * low;
    return { x: [mix(a - b, a, x), mix(0, b, x), 2, 3], y: [-2, -1, mix(1, c, y), mix(1 + d - c, d, y)] };
  };
  const player: Player = new Player({
    host, canvas, studio, looks: LOOKS, start: 8, springs: [near, side, yaw, tip], pixels: 3.2e6, passes: show.passes,
    busy: () => machine.busy || machine.settling,
    resized: frame,
    step({ time, quiet }) {
      machine.run(time);
      if (quiet && machine.busy) machine.finish();
      if (!long) return;
      const part = clamp((machine.count - from) / long);
      if (part === 1) long = 0;
      tell.done(part);
    },
    shot: (now) => show.frame(machine, now.time, now.night, view(now), fade(), true),
  });
  player.signal.addEventListener('abort', () => clatter.close(), { once: true });

  /** The numbers for Chinese characters are fetched when the first one is needed. */
  let book: Promise<(c: string) => string | undefined> | null = null;
  const numbers = (text: string) => (HAN.test(text) ? (book ??= fetch('/explore/telegraph.txt').then((r) => (r.ok ? r.text() : '')).then(codebook, () => () => undefined)) : Promise.resolve(undefined));
  // One after the other, so that nothing overtakes a word that still waits for its numbers
  let row: Promise<unknown> = Promise.resolve();
  const inRow = (text: string, then: (look?: (c: string) => string | undefined) => void) => {
    row = row.then(() => numbers(text)).then((look) => {
      then(look);
      if (player.quiet) machine.finish();
      player.forgive();
    });
  };
  const type = (text: string) => inRow(text, (look) => {
    // A full basket takes nothing more.
    if (machine.waiting < 600) machine.type(text, look);
  });

  // ---- the keys of the model --------------------------------------------
  let figures = false;
  const under = (e: PointerEvent): Key | null => {
    if (!player.camera) return null;
    const r = host.getBoundingClientRect(), per = player.height / player.span, x = e.clientX - r.left, y = e.clientY - r.top;
    let best: Key | null = null, close = 0.46 * per;
    for (const k of KEYS) for (let i = k.wide > 1 ? -4 : 0; i <= (k.wide > 1 ? 4 : 0); i += 1) {
      const [u, v] = locate(player.camera.vp, [k.x + i * 0.5, k.y + 0.18, k.z]), d = Math.hypot(u * player.width - x, v * player.height - y);
      if (d < close) [best, close] = [k, d];
    }
    return best;
  };
  host.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') host.classList.toggle('is-key', !host.classList.contains('is-held') && !!under(e));
  }, { passive: true });

  let was = 0, lift = 0;
  gesture(host, {
    start() {
      was = yaw.target;
      lift = tip.target;
    },
    move(dx, dy) {
      yaw.target = clamp(was + dx * 0.0042, -0.95, 0.75);
      tip.target = clamp(lift + dy * 0.003, -0.28, 0.75);
      player.next();
    },
    tap(e) {
      const key = under(e);
      if (!key) return;
      const { code } = key;
      if (code === FIGURES || code === LETTERS) figures = code === FIGURES;
      else if (code === CR || code === LF) type('\n');
      else type(code === SPACE ? ' ' : (figures && SIGNS[code + 32]) || SIGNS[code]);
    },
  });

  return {
    send(lines) {
      long = 0;
      inRow(lines.join(''), (look) => {
        from = machine.count;
        machine.send(lines, look);
        long = machine.waiting;
      });
    },
    type,
    look(at) {
      near.target = at === 'all' ? 0 : 1;
      if (at !== 'all') {
        if (near.value < 0.05) side.snap(at === 'tape' ? 1 : 0);
        side.target = at === 'tape' ? 1 : 0;
      }
      yaw.target = tip.target = 0;
      player.forgive();
    },
    sound: (on) => clatter.set(on),
  };
}
