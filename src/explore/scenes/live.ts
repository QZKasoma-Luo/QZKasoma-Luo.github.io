// The camera while it is live. Every model keeps a canvas of its own; one camera,
// one set of blades and one clock go from place to place.
import { Spring, clamp } from '../../scene/math';
import type { Vec3 } from '../../scene/math';
import { Player, gesture } from '../kit/player';
import type { Now } from '../kit/player';
import type { Camera as Seen } from '../kit/studio';
import { Iris } from './iris';
import type { Film } from './lens';
import { LOOKS, PLACES } from './places';
import type { Place } from './places';
import { Rig, first } from './rig';
import type { Field, Setting } from './rig';
import { STANDS } from './stands';
import type { Model } from './stands';

export type Dial = 'mm' | 'stop' | 'focus' | 'hour';
/** A finished picture and what the camera was set to. */
export interface Picture {
  canvas: HTMLCanvasElement;
  place: string;
  mm: number;
  stop: number;
  seconds: number;
  hour: number;
  film: Film;
}
export interface Camera {
  go(id: string): void;
  set(dial: Dial, value: number): void;
  film(film: Film): void;
  shutter(seconds: number): void;
  /** Back to the setting a place starts with. */
  reset(): void;
  /** Take a picture. Pressed again, the shutter shuts before its time. */
  release(): void;
}
export interface Told {
  /** A dial was moved by a gesture, a place or the theme. */
  dial(dial: Dial, value: number): void;
  /** How much of a long exposure is over, or null when the shutter is shut. */
  open(part: number | null): void;
  picture(p: Picture): void;
}

export const MM = [20, 105];
const NEAR = 0.9, FAR = 400;
/** Longest side of a picture that is kept, in pixels. */
const LARGE = 1800;

interface Room {
  rig: Rig;
  canvas: HTMLCanvasElement;
  /** The clock of the model starts when it is first seen. */
  born: number;
  used: number;
}

export async function mount(host: HTMLElement, blank: HTMLCanvasElement, from: string, tell: Told): Promise<Camera> {
  const one = <T extends Element = HTMLElement>(q: string) => host.querySelector<T>(q)!;
  const frame = one('[data-frame]'), spot = one('[data-spot]'), far = one('[data-far]'), keys = one('[data-keys]'), tape = one<HTMLCanvasElement>('[data-tape]'), iris = new Iris(one<HTMLCanvasElement>('[data-iris]'));
  const dark = () => document.documentElement.dataset.theme === 'dark', named = (id: string) => PLACES.find((p) => p.id === id) ?? PLACES[0];
  const small = getComputedStyle(host).getPropertyValue('--look').trim() === 'tall';

  let place: Place = named(from), room: Room | null = null, film: Film = 'colour', seconds = 1 / 60;
  const start = first(place, dark());
  const yaw = new Spring(start.yaw, 1.5, 1), pitch = new Spring(start.pitch, 1.5, 1), mm = new Spring(Math.log(start.mm), 1.5, 1), stop = new Spring(Math.log2(start.stop), 1.6, 1), focus = new Spring(Math.log(start.focus), 1.1, 0.92), hour = new Spring(start.hour, 0.42, 1);
  const dials = { mm, stop, focus, hour }, coded = { mm: Math.log, stop: Math.log2, focus: Math.log, hour: (v: number) => v };
  const settle = (d: Dial, v: number, at = false) => {
    dials[d].target = coded[d](v);
    if (at) dials[d].snap();
    tell.dial(d, v);
  };

  // ---- one room for every model, a few of them at a time
  const rooms = new Map<Model, Promise<Room>>();
  let spare: HTMLCanvasElement | null = blank, size: [number, number, number] = [2, 2, 1];
  const enter = (model: Model) => {
    const known = rooms.get(model);
    if (known) return known;
    if (player.signal.aborted) return Promise.reject(new Error('The page was left.'));
    const canvas = spare ?? Object.assign(document.createElement('canvas'), { className: 'stage-canvas', ariaHidden: 'true' });
    if (!spare) one('.stage-still').after(canvas);
    spare = null;
    canvas.hidden = true;
    const made = STANDS[model](canvas, false).then((stand) => {
      canvas.addEventListener('webglcontextlost', () => {
        if (rooms.get(model) !== made) return;
        // The machine took the canvas away. The still comes back, and the next visit builds it anew.
        rooms.delete(model);
        if (room?.canvas === canvas) leave();
        canvas.remove();
      });
      return { rig: new Rig(stand, place), canvas, born: NaN, used: 0 };
    });
    rooms.set(model, made);
    made.catch(() => {
      rooms.delete(model);
      canvas.remove();
    });
    return made;
  };
  const leave = () => {
    room = null;
    host.classList.remove('is-live');
  };
  /** Large pictures of rooms nobody is in take up memory, and so do too many rooms. */
  const tidy = async () => {
    const held = await Promise.all([...rooms].map(async ([model, r]) => ({ model, room: await r.catch(() => null) })));
    const others = held.filter((h) => h.room && h.room !== room).sort((a, b) => b.room!.used - a.room!.used);
    others.forEach(({ model, room: r }, i) => {
      r!.canvas.hidden = true;
      if (i < (small ? 1 : 3)) return r!.rig.resize(2, 2, 1);
      rooms.delete(model);
      r!.rig.stand.dispose();
      r!.canvas.remove();
    });
  };

  // ---- what the camera sees
  /** The picture on the stage, in pixels. */
  let box = { x: 0, y: 0, w: 2, h: 2 }, last: Now | null = null, seen: Seen | null = null, drawn: (() => void) | null = null;
  /** The running exposure, and the moment after it when the picture still stands. */
  let shot: { seconds: number; t: number; lean: [number, number]; hold: number } | null = null, busy = false;
  const clock = (now: Now) => now.time - room!.born;
  const setting = (): Setting => ({ yaw: yaw.value, pitch: pitch.value, mm: Math.exp(mm.value), stop: 2 ** stop.value, focus: Math.exp(focus.value), hour: hour.value, film });
  /** Nobody stands quite still: the camera follows the pointer a little, round the point in focus. */
  const stance = (s: Setting, now: Now): { s: Setting; eye: Vec3 } => {
    const [a, b] = shot?.lean ?? (now.quiet ? [0, 0] : [player.lean[0].value * 0.6 + 0.25 * Math.sin(now.time * 0.5), -player.lean[1].value * 0.4 + 0.18 * Math.sin(now.time * 0.37 + 1)]);
    const k = 0.011 * Math.min(14, place.reach), side = a * k, up = b * k, d = Math.max(4, Math.min(30, s.focus)), [x, y, z] = place.eye;
    return { s: { ...s, yaw: s.yaw + side / d, pitch: s.pitch + up / d }, eye: [x + Math.cos(s.yaw) * side, y + up, z - Math.sin(s.yaw) * side] };
  };
  const field = (now: Now): Field => ({
    width: now.width, height: now.height, ratio: size[2], cx: now.cx, cy: now.cy, span: now.span,
    crop: [box.x / now.width, 1 - (box.y + box.h) / now.height, box.w / now.width, box.h / now.height],
  });
  /** Give an exposure up, or put a finished one away. */
  const give = () => {
    if (!shot) return;
    if (!shot.hold) tell.open(null);
    shot = null;
    room?.rig.lens.clear();
  };
  const finish = (canvas: HTMLCanvasElement) => {
    tell.picture({ canvas, place: place.id, mm: Math.exp(mm.value), stop: 2 ** stop.value, seconds: shot?.seconds ?? seconds, hour: hour.value, film });
  };
  function paint(now: Now): Seen | null {
    last = now;
    if (!room) return null;
    const { rig, canvas } = room;
    if (Number.isNaN(room.born)) room.born = now.time;
    if (shot?.hold) return seen;
    const { s, eye } = stance(setting(), now);
    if (shot && !shot.t) rig.lens.expose();
    const raw = rig.draw(s, field(now), clock(now), { shadow: now.shadow, eye });
    if (!raw) return null;
    seen = { vp: raw.vp, eye: raw.eye, near: raw.near, far: raw.far, dist: place.reach };
    if (shot) {
      shot.t += Math.max(now.dt, 1e-3);
      tell.open(Math.min(1, shot.t / shot.seconds));
      if (shot.t >= shot.seconds) {
        // What stands in the frame now is the picture.
        const k = size[2], w = Math.round(box.w * k), h = Math.round(box.h * k), kept = Object.assign(document.createElement('canvas'), { width: w, height: h });
        kept.getContext('2d')!.drawImage(canvas, Math.round(box.x * k), Math.round(box.y * k), w, h, 0, 0, w, h);
        rig.lens.shut();
        shot.hold = now.time + 0.9;
        finish(kept);
        tell.open(null);
      }
    }
    return seen;
  }
  /** A picture of a moment is drawn once more, larger and with more care, while the blades are shut. */
  function snap(now: Now) {
    const { rig, canvas } = room!, k = LARGE / Math.max(box.w, box.h), f: Field = { width: box.w, height: box.h, ratio: k, cx: (now.cx * now.width - box.x) / box.w, cy: (now.cy * now.height - box.y) / box.h, span: (now.span * box.h) / now.height, crop: [0, 0, 1, 1] };
    const { s, eye } = stance(setting(), now), steps = seconds > 0.05 ? 10 : 1;
    rig.resize(box.w, box.h, k);
    if (steps > 1) rig.lens.expose();
    for (let i = 0; i < steps; i += 1) rig.draw(s, f, clock(now) + (seconds * i) / steps, { eye, fine: true, shadow: !i });
    const kept = Object.assign(document.createElement('canvas'), { width: canvas.width, height: canvas.height });
    kept.getContext('2d')!.drawImage(canvas, 0, 0);
    rig.lens.clear();
    rig.resize(...size);
    paint({ ...now, shadow: true });
    finish(kept);
  }

  /** How far the camera may turn: the edges of the picture stay where there is something to see. */
  const within = () => {
    const open = Math.atan(18 / place.mm), now = Math.atan(18 / Math.exp(mm.target)), more = open - now, [l, r, u, d] = place.turn;
    yaw.target = clamp(yaw.target, place.yaw - Math.max(0.02, r + more), place.yaw + Math.max(0.02, l + more));
    pitch.target = clamp(pitch.target, place.pitch - Math.max(0.02, u + more * 0.7), place.pitch + Math.max(0.02, d + more * 0.7));
  };

  // ---- the tape above the picture: degrees from north
  const pen = tape.getContext('2d')!;
  let taped = '';
  const mark = () => {
    const w = tape.clientWidth, h = tape.clientHeight, s = setting(), key = [w, h, s.yaw.toFixed(4), s.mm.toFixed(1), place.id].join();
    if (key === taped || !w) return;
    taped = key;
    const dpr = Math.min(window.devicePixelRatio || 1, 2), per = (box.w / (small ? 24 : 36)) * s.mm, a = s.yaw + place.north, way = (-a * 180) / Math.PI;
    if (tape.width !== Math.round(w * dpr) || tape.height !== Math.round(h * dpr)) [tape.width, tape.height] = [Math.round(w * dpr), Math.round(h * dpr)];
    pen.setTransform(dpr, 0, 0, dpr, 0, 0);
    pen.clearRect(0, 0, w, h);
    pen.font = '500 10px "Martian Mono", monospace';
    pen.textAlign = 'center';
    pen.fillStyle = '#fff';
    [pen.shadowColor, pen.shadowBlur] = ['rgb(11 15 18 / 0.9)', 3 * dpr];
    const small1 = s.mm > 60 ? 1 : 2, large = s.mm > 60 ? 5 : 10;
    for (let d = Math.ceil((way - 46) / small1) * small1; d < way + 46; d += small1) {
      const x = w / 2 + per * Math.tan(((d - way) * Math.PI) / 180), whole = d % large === 0;
      if (x < 4 || x > w - 4) continue;
      pen.globalAlpha = (whole ? 0.95 : 0.6) * clamp((w / 2 - Math.abs(x - w / 2)) / 60);
      pen.fillRect(Math.round(x * dpr) / dpr, 0, 1, whole ? 8 : 4);
      if (whole && Math.abs(x - w / 2) > 1) pen.fillText(String(((d % 360) + 360) % 360), x, 20);
    }
    pen.globalAlpha = 1;
  };

  let night = dark() ? 1 : 0;
  const player: Player<Now> = new Player<Now>({
    host, canvas: document.createElement('canvas'), looks: LOOKS, start: 0, springs: [yaw, pitch, mm, stop, focus, hour],
    studio: {
      resize(w, h, ratio) {
        size = [w, h, ratio];
        give();
        room?.rig.resize(w, h, ratio);
      },
      render: paint,
    },
    shot: (now) => now,
    busy: () => shot !== null || busy,
    resized() {
      const r = host.getBoundingClientRect(), b = frame.getBoundingClientRect();
      box = { x: b.left - r.left, y: b.top - r.top, w: b.width, h: b.height };
      iris.middle = [box.x + box.w / 2, box.y + box.h / 2];
      if (!iris.shut) return;
      iris.draw();
    },
    step(now) {
      if (now.night !== night) {
        night = now.night;
        settle('hour', place.hours[night]);
      }
      if (!shot) return;
      // Time has to pass for a long exposure, even where nothing else may move.
      if (now.quiet) player.time += now.dt;
      if (shot.hold && player.time >= shot.hold) give();
      // No change of size while the shutter is open.
      player.forgive();
    },
    after() {
      mark();
      drawn?.();
      drawn = null;
    },
  });

  // Every room holds a graphics context of its own, and they all go with the page.
  player.signal.addEventListener('abort', () => {
    for (const r of rooms.values()) void r.then((x) => x.rig.stand.dispose(), () => {});
    rooms.clear();
  }, { once: true });

  let visit = 0, heading = place;
  async function go(to: Place) {
    const mine = ++visit, waiting = enter(to.model), cut = player.quiet;
    heading = to;
    give();
    busy = true;
    if (!cut && player.live) await iris.to(0, 280);
    if (mine !== visit) return;
    host.classList.add('is-dark');
    if (!cut) room = null;
    const next = await waiting.catch(() => null);
    if (mine !== visit) return;
    place = to;
    if (!next) leave();
    else {
      next.used = performance.now();
      next.rig.place = to;
      next.rig.resize(...size);
      const s = first(to, dark());
      [yaw.value, pitch.value] = [yaw.target, pitch.target] = [s.yaw, s.pitch];
      for (const d of ['mm', 'stop', 'focus', 'hour'] as const) settle(d, s[d], true);
      room = next;
      const shown = new Promise<void>((done) => (drawn = done));
      player.forgive();
      player.wake();
      await shown;
      if (mine !== visit) return;
      for (const c of host.querySelectorAll<HTMLCanvasElement>('.stage-canvas')) c.hidden = c !== next.canvas;
      host.classList.add('is-live');
      // The focus is pulled from somewhere near to where it belongs.
      if (!cut) focus.value = Math.log(s.focus * 0.45);
    }
    host.classList.remove('is-dark');
    busy = false;
    player.forgive();
    if (!iris.shut) return void tidy();
    await iris.to(1, 520);
    void tidy();
  }

  // ---- hands on the camera
  const touch = new Map<number, [number, number]>();
  let grab = { yaw: 0, pitch: 0 }, pinch: { apart: number; mm: number } | null = null;
  const per = () => (box.w / (last?.tall ? 24 : 36)) * Math.exp(mm.value), apart = () => { const [a, b] = [...touch.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  host.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    touch.set(e.pointerId, [e.clientX, e.clientY]);
    if (touch.size === 2) pinch = { apart: apart(), mm: Math.exp(mm.target) };
  });
  window.addEventListener('pointermove', (e) => {
    if (!touch.has(e.pointerId)) return;
    touch.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && touch.size === 2) lens((pinch.mm * apart()) / pinch.apart);
  }, { passive: true, signal: player.signal });
  for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, (e) => {
    touch.delete(e.pointerId);
    if (!touch.size) pinch = null;
  }, { signal: player.signal });
  const lens = (v: number) => {
    settle('mm', clamp(v, MM[0], MM[1]));
    within();
    player.next();
  };
  const turn = (x: number, y: number) => {
    yaw.target = x;
    pitch.target = y;
    within();
    player.next();
  };
  gesture(host, {
    start() {
      grab = { yaw: yaw.value, pitch: pitch.value };
      [yaw.target, pitch.target] = [yaw.value, pitch.value];
    },
    // The picture goes with the hand.
    move(dx, dy) {
      if (!pinch) turn(grab.yaw + dx / per(), grab.pitch - dy / per());
    },
    end(vx, vy) {
      if (!pinch && !player.quiet) turn(yaw.target + (vx / per()) * 0.1, pitch.target - (vy / per()) * 0.1);
    },
    tap(e) {
      const r = host.getBoundingClientRect();
      aim(e.clientX - r.left, e.clientY - r.top);
    },
  });
  /** Focus on whatever is under a point of the stage. */
  function aim(x: number, y: number) {
    if (!room || !last || shot) return;
    const d = room.rig.lens.probe(x / last.width, y / last.height, room.rig.stand.depth);
    settle('focus', d === null ? FAR : clamp(d, NEAR, FAR));
    spot.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    spot.classList.remove('is-on');
    void spot.offsetWidth;
    spot.classList.add('is-on');
    far.hidden = false;
    player.next();
  }
  keys.addEventListener('keydown', (e) => {
    const step = 3.2 / Math.exp(mm.target);
    const ways: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (ways[e.key]) turn(yaw.target + ways[e.key][0], pitch.target + ways[e.key][1]);
    else if (e.key === '+' || e.key === '=') lens(Math.exp(mm.target) * 1.08);
    else if (e.key === '-') lens(Math.exp(mm.target) / 1.08);
    else if (e.key === 'f') aim(box.x + box.w / 2, box.y + box.h / 2);
    else if (e.key === 'Enter') release();
    else return;
    e.preventDefault();
  });

  function release() {
    if (shot) {
      if (!shot.hold) shot.seconds = Math.min(shot.seconds, Math.max(0.1, shot.t));
      return;
    }
    if (!room || !last || busy || !player.live) return;
    if (seconds >= 0.5) {
      const calm = last.quiet;
      shot = { seconds, t: 0, hold: 0, lean: calm ? [0, 0] : [player.lean[0].value * 0.6 + 0.25 * Math.sin(last.time * 0.5), -player.lean[1].value * 0.4 + 0.18 * Math.sin(last.time * 0.37 + 1)] };
      player.next();
      return;
    }
    busy = true;
    const done = () => {
      busy = false;
      player.forgive();
    };
    if (last.quiet) {
      snap(last);
      done();
    } else void iris.to(0, 90).then(() => {
      if (room && last) snap(last);
      return iris.to(1, 190);
    }).then(done);
  }

  room = await enter(place.model);
  room.used = performance.now();
  room.rig.resize(...size);
  room.canvas.hidden = false;
  for (const d of ['mm', 'stop', 'focus', 'hour'] as const) tell.dial(d, start[d]);
  player.next();

  return {
    go(id) {
      const to = named(id);
      if (to !== heading) void go(to);
    },
    set(d, v) {
      dials[d].target = coded[d](v);
      if (d === 'mm') within();
      player.next();
    },
    film(f) {
      film = f;
      player.next();
    },
    shutter(s) {
      seconds = s;
    },
    reset() {
      const s = first(place, dark());
      for (const d of ['mm', 'stop', 'focus', 'hour'] as const) settle(d, s[d]);
      turn(s.yaw, s.pitch);
    },
    release,
  };
}
