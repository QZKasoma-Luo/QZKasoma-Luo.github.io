// The live version of the hero. It is loaded after the page has settled, builds
// the model in a worker, and takes over from a still drawn at the same second.
// When the visitor leaves the page (src/lib/page.ts) it lets go of everything it holds.
import { build } from './build';
import type { Model } from './build';
import { BOX, BOX_WIDTH, SUN_AT, frame as place } from './layout';
import { Spring, clamp, invert, mix, normalize, smooth, sub } from './math';
import type { Vec3 } from './math';
import { NEAR, createRenderer, locate, projection } from './renderer';
import type { View } from './renderer';
import { CUT, FLOOR } from './terrain';
import { MODEM, PINS, SUNRISE, Stage } from './stage';
import type { Station } from './stage';

/** The second the still was drawn at. */
const START = 8.8;
const PIXELS = 3.1e6;

export interface Live {
  go(station: Station): void;
}

function load(signal: AbortSignal): Promise<Model> {
  return new Promise((resolve) => {
    const here = () => resolve(build());
    try {
      const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      signal.addEventListener('abort', () => worker.terminate(), { once: true });
      worker.onmessage = (event: MessageEvent<Model>) => {
        resolve(event.data);
        worker.terminate();
      };
      worker.onerror = () => {
        worker.terminate();
        here();
      };
    } catch {
      here();
    }
  });
}

export async function mount(host: HTMLElement, canvas: HTMLCanvasElement, signal: AbortSignal): Promise<Live> {
  const root = document.documentElement;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const model = await load(signal);
  signal.throwIfAborted();
  const renderer = createRenderer(canvas, model);
  const stage = new Stage();
  const box = host.querySelector<HTMLElement>('.hero-stage')!;
  const shift = BOX.left / BOX_WIDTH;
  const pins = [...host.querySelectorAll<HTMLElement>('[data-pin]')];
  const notes = host.parentElement?.querySelector('.notes');

  let station: Station = 'home';
  let width = 0, height = 0, cx = 0.7, zoom = 1, words = 0, ratio = 1, scale = 1;
  let time = START, last = 0, request = 0, shown = false, visible = true, dead = false;
  let pingAt = 7.2, pingFrom: Vec3 = MODEM;
  let sinceShadow = 9, slow = 0, frames = 0, frozen = false;
  /** Nothing moves on its own: the reader asked for that, or the machine is too slow. */
  const quiet = () => calm.matches || frozen;

  // Camera: target x y z, yaw, pitch, span, cx, cy, then the left and top fades
  const rig = Array.from({ length: 12 }, () => new Spring(0, 0.62, 1));
  const look = [new Spring(0, 1.5, 0.95), new Spring(0, 1.5, 0.95)];
  const hold = [new Spring(0, 2.2, 0.9), new Spring(0, 2.2, 0.9)];
  const springs = [...rig, ...look, ...hold];

  const aim = (snap = false) => {
    const { view, fade } = place(station, width, height, cx, zoom, words);
    const goal = [...view.target, view.yaw, view.pitch, view.span, view.cx, view.cy, fade.x[0], fade.x[1], fade.y[2], fade.y[3]];
    rig.forEach((s, i) => {
      s.target = goal[i];
      if (snap) s.snap();
    });
  };
  const current = (): View => {
    const [x, y, z, yaw, pitch, span, vx, vy] = rig.map((s) => s.value);
    return {
      target: [x, y, z],
      yaw: yaw + look[0].value * 0.05 + hold[0].value,
      pitch: clamp(pitch - look[1].value * 0.018 + hold[1].value, 0.02, 0.75),
      span, cx: vx, cy: vy,
    };
  };

  const measure = () => {
    const r = host.getBoundingClientRect(), css = getComputedStyle(host);
    if (!r.width || !r.height) return;
    const changed = r.width !== width || r.height !== height;
    width = r.width;
    height = r.height;
    cx = parseFloat(css.getPropertyValue('--cx')) / 100 || 0.7;
    zoom = parseFloat(css.getPropertyValue('--zoom')) || 1;
    words = (notes?.getBoundingClientRect().right ?? r.left) - r.left;
    // One-to-one screens are drawn a little larger and scaled down, which keeps fine lines clean.
    ratio = Math.min(Math.max(window.devicePixelRatio || 1, 1.4), 2, Math.sqrt(PIXELS / (width * height))) * scale;
    renderer.resize(width, height, ratio);
    if (changed) aim(true);
  };

  function draw(dt: number) {
    const view = current();
    const near = station !== 'home';
    const night = root.dataset.theme === 'dark' ? 1 : 0;
    sinceShadow += dt;
    const shadow = sinceShadow > 0.12;
    if (shadow) sinceShadow = 0;
    const f = stage.frame(time, view, { x: [rig[8].value, rig[9].value, 1.5, 1.6], y: [0, 0.085, rig[10].value, rig[11].value] }, night, shadow, 0.55 + Math.min(2.4, Math.abs(rig[5].velocity) * 0.16 + Math.abs(hold[0].velocity) * 0.5));
    const age = time - pingAt;
    f.ping = age > 0 && age < 5.6 ? Math.max(age * 2.9, 0.001) : 0;
    f.pingFrom = pingFrom;
    const vp = renderer.render(f);
    if (!vp) return false;
    // Notes and sky follow the camera
    const left = width * cx - box.offsetWidth * shift;
    for (const pin of pins) {
      const name = pin.dataset.pin as keyof typeof PINS, at = PINS[name];
      const [x, y] = locate(vp, at);
      const behind = vp[3] * at[0] + vp[7] * at[1] + vp[11] * at[2] + vp[15] < NEAR;
      // In a close-up the other points can land under the text or off the drawing.
      pin.classList.toggle('is-off', behind || (near && name !== station && (x < rig[9].value || x > 0.97 || y < 0.16 || y > 0.9)));
      pin.style.left = `${(x * width - left).toFixed(1)}px`;
      pin.style.top = `${(y * height - box.offsetTop).toFixed(1)}px`;
    }
    const overview = place('home', width, height, cx, zoom).view;
    const far: Vec3 = [4, 7, -22];
    const rest = locate(projection(overview, width / height).vp, far);
    const now = locate(vp, far);
    // Over the far shore the sun stands behind the larger shell, whatever the screen.
    const there = smooth(-4, -30, view.target[2]), size = 1 + (overview.span / view.span - 1) * 0.55 * (1 - there);
    const dawn = locate(vp, SUNRISE), u = height / overview.span;
    box.style.setProperty('--sky-x', `${mix((now[0] - rest[0]) * width, dawn[0] * width - left - (BOX.left + SUN_AT.x) * u, there).toFixed(1)}px`);
    box.style.setProperty('--sky-y', `${mix((now[1] - rest[1]) * height, dawn[1] * height - (BOX.top * BOX.span + SUN_AT.y) * u, there).toFixed(1)}px`);
    box.style.setProperty('--sky-s', size.toFixed(3));
    host.classList.toggle('is-near', near && station !== 'zhuhai');
    host.classList.toggle('is-far', station === 'zhuhai');
    if (!shown) {
      shown = true;
      host.classList.add('is-live');
    }
    return true;
  }

  function tick(now: number) {
    request = 0;
    if (dead || !visible || document.hidden) return;
    const moving = springs.some((s) => s.moving);
    const gap = now - last;
    // Idle water does not need sixty frames a second.
    if (last && gap < (moving ? 12 : 30)) return next();
    const dt = last ? Math.min(gap / 1000, 0.1) : 0.016;
    last = now;
    if (!quiet()) {
      time += dt;
      if (time - pingAt > 7.4) {
        pingAt = time;
        pingFrom = MODEM;
      }
    }
    for (const s of springs) {
      if (quiet()) s.snap();
      else s.step(dt);
    }
    const drawn = draw(dt);
    if (drawn) pace(gap);
    if (!drawn || !quiet()) next();
  }
  const next = () => {
    if (!request && !dead) request = requestAnimationFrame(tick);
  };
  const wake = () => {
    last = 0;
    next();
  };

  /** Step the resolution down on slow machines. If that is not enough, stop all motion and draw sharp again. */
  function pace(gap: number) {
    if (quiet()) return;
    frames += 1;
    // The first frames still pay for uploads and shader warm-up.
    if (frames < 5) return;
    slow = slow ? slow * 0.85 + Math.min(gap, 400) * 0.15 : gap;
    if (slow < 52 || frames < (slow > 110 ? 10 : 36)) return;
    frames = 0;
    if (scale > 0.6) scale = slow > 110 ? 0.5 : scale * 0.78;
    else {
      frozen = true;
      scale = 1;
    }
    slow = 0;
    // Resizing clears the canvas, so fill it again before the browser shows it.
    measure();
    draw(0);
  }

  // ---- input --------------------------------------------------------------
  let grab: { x: number; y: number; a: number; b: number; moved: boolean; id: number } | null = null;
  host.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || (e.target as Element).closest('a, button')) return;
    grab = { x: e.clientX, y: e.clientY, a: hold[0].target, b: hold[1].target, moved: false, id: e.pointerId };
  });
  window.addEventListener('pointermove', (e) => {
    if (grab && e.pointerId === grab.id) {
      const dx = e.clientX - grab.x, dy = e.clientY - grab.y;
      if (!grab.moved && Math.hypot(dx, dy) > 6) {
        grab.moved = true;
        host.classList.add('is-held');
      }
      if (grab.moved) {
        hold[0].target = clamp(grab.a - dx * 0.0022, -0.6, 0.75);
        hold[1].target = clamp(grab.b + dy * 0.0014, -0.08, 0.34);
        next();
      }
    } else if (e.pointerType === 'mouse' && visible && !quiet()) {
      look[0].target = (e.clientX / window.innerWidth) * 2 - 1;
      look[1].target = (e.clientY / window.innerHeight) * 2 - 1;
      next();
    }
  }, { passive: true, signal });
  const release = (e: PointerEvent) => {
    if (!grab || e.pointerId !== grab.id) return;
    if (!grab.moved && e.type === 'pointerup') sound(e);
    grab = null;
    host.classList.remove('is-held');
  };
  window.addEventListener('pointerup', release, { signal });
  window.addEventListener('pointercancel', release, { signal });
  host.addEventListener('dblclick', (e) => {
    if ((e.target as Element).closest('a, button')) return;
    hold.forEach((s) => { s.target = 0; });
    next();
  });

  /** A click on the water sends a ping from that point. */
  function sound(e: PointerEvent) {
    const r = host.getBoundingClientRect();
    const { eye, vp } = projection(current(), width / height);
    const m = invert(vp), nx = ((e.clientX - r.left) / r.width) * 2 - 1, ny = 1 - ((e.clientY - r.top) / r.height) * 2;
    const at = [0, 1, 2, 3].map((i) => m[i] * nx + m[4 + i] * ny + m[8 + i] * 0.5 + m[12 + i]);
    const d = normalize(sub([at[0] / at[3], at[1] / at[3], at[2] / at[3]], eye));
    const t = (CUT - 1.4 - eye[2]) / d[2];
    const p: Vec3 = [eye[0] + d[0] * t, eye[1] + d[1] * t, eye[2] + d[2] * t];
    if (t < 0 || p[1] > -0.05 || p[1] < FLOOR) return;
    pingFrom = p;
    pingAt = time;
    next();
  }

  // ---- lifecycle ----------------------------------------------------------
  const sized = new ResizeObserver(() => {
    measure();
    if (shown) draw(0);
    next();
  });
  sized.observe(host);
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  });
  seen.observe(host);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) wake();
  }, { signal });
  // Redraw inside the theme change, so the transition captures the new look.
  root.addEventListener('themechange', () => {
    if (shown && visible) draw(0);
    next();
  }, { signal });
  canvas.addEventListener('webglcontextlost', () => {
    dead = true;
    host.classList.remove('is-live');
  });
  // A page that was left lets go of its drawing at once, not whenever the browser gets round to it.
  signal.addEventListener('abort', () => {
    dead = true;
    cancelAnimationFrame(request);
    sized.disconnect();
    seen.disconnect();
    renderer.dispose();
  }, { once: true });

  measure();
  next();

  return {
    go(to) {
      station = to;
      hold.forEach((s) => { s.target = 0; });
      aim(quiet());
      frames = 0;
      next();
    },
  };
}
