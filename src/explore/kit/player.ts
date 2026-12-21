// The live side of an Explore page: sizes, clock, springs, the guard for slow
// machines. What is drawn and what a gesture means is up to the page.
//
// The still is the ruler. CSS places it, for every screen shape, and the camera
// reads its scale and centre from that box, so still and live view always agree.
//
// Pages change in place (src/lib/page.ts). When the visitor leaves, the player stops and lets go
// of its observers, listeners and WebGL; a page's own listeners on the window go with player.signal.
import { pageSignal } from '../../lib/page';
import { Spring, clamp } from '../../scene/math';
import { able, accelerated, calm, saver, settled } from '../../scene/support';
import { locate } from './studio';
import type { Camera, Passes, Shot } from './studio';

/** How a still was drawn: its size in model units and where the camera's target lies in it. */
export interface Look {
  w: number;
  h: number;
  x: number;
  y: number;
  yaw: number;
  pitch: number;
  dist: number;
  near?: number;
  far?: number;
  target: [number, number, number];
}
export type Looks = Record<'wide' | 'tall', Look>;

/** What a page is told before every frame. */
export interface Now {
  time: number;
  dt: number;
  night: number;
  shadow: boolean;
  width: number;
  height: number;
  /** From the still's box: where the target goes and how many units the canvas is high. */
  cx: number;
  cy: number;
  span: number;
  look: Look;
  tall: boolean;
  /** Nothing may move on its own. */
  quiet: boolean;
}

/** Whatever turns a shot into a picture: a studio, or something that passes it on to several. */
export interface Screen<S> {
  resize(width: number, height: number, ratio: number): unknown;
  render(shot: S, passes?: Passes): Camera | null;
  /** Give the graphics memory back at once. */
  dispose?(): void;
}
export interface Act<S = Shot> {
  host: HTMLElement;
  canvas: HTMLCanvasElement;
  studio: Screen<S>;
  looks: Looks;
  /** The second the still was drawn at. */
  start: number;
  pixels?: number;
  /** Height of the menu bar over the stage, where no label may go. */
  roof?: number;
  springs?: Spring[];
  step?(now: Now): void;
  shot(now: Now): S;
  passes?: Passes;
  after?(camera: Camera, now: Now): void;
  resized?(now: Now): void;
  /** Keep drawing although nothing may move on its own: the reader pressed play. */
  busy?(): boolean;
}

export class Player<S = Shot> {
  time: number;
  width = 0;
  height = 0;
  /** Pointer over the stage, −1…1, eased. */
  readonly lean = [new Spring(0, 1.4, 0.95), new Spring(0, 1.4, 0.95)];
  private ratio = 1;
  private scale = 1;
  private last = 0;
  private request = 0;
  private shown = false;
  private visible = true;
  private dead = false;
  private sinceShadow = 9;
  private slow = 0;
  private frames = 0;
  private frozen = false;
  private place = { cx: 0.5, cy: 0.5, span: 10, tall: false };
  private box: HTMLElement;
  private still = window.matchMedia('(prefers-reduced-motion: reduce)');
  camera: Camera | null = null;
  /** Aborted when the page is left; one that loaded after that is aborted from the start. */
  readonly signal: AbortSignal;

  constructor(private act: Act<S>) {
    this.time = act.start;
    this.box = act.host.querySelector<HTMLElement>('.stage-still')!;
    const root = document.documentElement, signal = (this.signal = pageSignal(act.host));
    const sized = new ResizeObserver(() => {
      this.measure();
      if (this.shown) this.draw(0);
      this.next();
    });
    const seen = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      if (this.visible) this.wake();
    });
    const end = () => {
      this.dead = true;
      cancelAnimationFrame(this.request);
      sized.disconnect();
      seen.disconnect();
      act.studio.dispose?.();
    };
    if (signal.aborted) {
      end();
      return;
    }
    signal.addEventListener('abort', end, { once: true });
    sized.observe(act.host);
    seen.observe(act.host);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.wake();
    }, { signal });
    // Redraw inside the theme change, so the transition captures the new look.
    root.addEventListener('themechange', () => {
      if (this.shown && this.visible) this.draw(0);
      this.next();
    }, { signal });
    act.canvas.addEventListener('webglcontextlost', () => {
      this.dead = true;
      act.host.classList.remove('is-live');
    });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || !this.visible || this.quiet) return;
      this.lean[0].target = (e.clientX / window.innerWidth) * 2 - 1;
      this.lean[1].target = (e.clientY / window.innerHeight) * 2 - 1;
      this.next();
    }, { passive: true, signal });
    // A late font changes the width of the labels.
    void document.fonts.ready.then(() => this.sizes.clear());
    this.measure();
    this.next();
  }

  /** Nothing moves on its own: the reader asked for that, or the machine is too slow. */
  get quiet() {
    return this.still.matches || this.frozen;
  }
  get live() {
    return this.shown && !this.dead;
  }
  /** Units of the model from top to bottom of the stage, in the whole view. */
  get span() {
    return this.place.span;
  }

  private now(dt: number): Now {
    const { cx, cy, span, tall } = this.place;
    return {
      time: this.time, dt, night: document.documentElement.dataset.theme === 'dark' ? 1 : 0, shadow: this.sinceShadow > 0.12,
      width: this.width, height: this.height, cx, cy, span, tall, look: this.act.looks[tall ? 'tall' : 'wide'], quiet: this.quiet,
    };
  }

  private measure() {
    const { host, looks, studio, pixels = 3e6 } = this.act;
    const r = host.getBoundingClientRect(), b = this.box.getBoundingClientRect();
    if (!r.width || !r.height || !b.width) return;
    this.width = r.width;
    this.height = r.height;
    const tall = getComputedStyle(host).getPropertyValue('--look').trim() === 'tall', look = looks[tall ? 'tall' : 'wide'];
    this.place = { tall, cx: (b.left - r.left + look.x * b.width) / r.width, cy: (b.top - r.top + look.y * b.height) / r.height, span: (r.height * look.w) / b.width };
    // One-to-one screens are drawn a little larger and scaled down, which keeps fine lines clean.
    this.ratio = Math.min(Math.max(window.devicePixelRatio || 1, 1.4), 2, Math.sqrt((tall ? pixels * 0.6 : pixels) / (r.width * r.height))) * this.scale;
    studio.resize(r.width, r.height, this.ratio);
    this.act.resized?.(this.now(0));
  }

  private draw(dt: number) {
    const { act } = this;
    this.sinceShadow += dt;
    const now = this.now(dt);
    if (now.shadow) this.sinceShadow = 0;
    const camera = act.studio.render(act.shot(now), act.passes);
    if (!camera) return false;
    this.camera = camera;
    act.after?.(camera, now);
    if (!this.shown) {
      this.shown = true;
      act.host.classList.add('is-live');
    }
    return true;
  }

  private tick = (at: number) => {
    this.request = 0;
    // Without a size there is nothing to draw yet. The observer calls again when there is one.
    if (this.dead || !this.visible || !this.width || document.hidden) return;
    const springs = [...(this.act.springs ?? []), ...this.lean], moving = springs.some((s) => s.moving);
    const gap = at - this.last;
    // A scene at rest does not need sixty frames a second.
    if (this.last && gap < (moving || this.act.busy?.() ? 12 : 30)) return this.next();
    const dt = this.last ? Math.min(gap / 1000, 0.1) : 0.016;
    this.last = at;
    if (!this.quiet) this.time += dt;
    for (const s of springs) {
      if (this.quiet) s.snap();
      else s.step(dt);
    }
    this.act.step?.(this.now(dt));
    const drawn = this.draw(dt);
    if (drawn) this.pace(gap);
    if (!drawn || !this.quiet || this.act.busy?.()) this.next();
  };

  next() {
    if (!this.request && !this.dead) this.request = requestAnimationFrame(this.tick);
  }
  wake() {
    this.last = 0;
    this.next();
  }
  /** After a jump the first frames are slow for good reasons; start counting again. */
  forgive() {
    this.frames = 0;
    this.next();
  }

  /** Step the resolution down on slow machines. If that is not enough, stop all motion and draw sharp again. */
  private pace(gap: number) {
    if (this.quiet) return;
    this.frames += 1;
    if (this.frames < 6) return;
    this.slow = this.slow ? this.slow * 0.85 + Math.min(gap, 400) * 0.15 : gap;
    if (this.slow < 52 || this.frames < (this.slow > 110 ? 12 : 38)) return;
    this.frames = 0;
    if (this.scale > 0.6) this.scale = this.slow > 110 ? 0.5 : this.scale * 0.78;
    else {
      this.frozen = true;
      this.scale = 1;
    }
    this.slow = 0;
    // Resizing clears the canvas, so fill it again before the browser shows it.
    this.measure();
    this.draw(0);
  }

  /**
   * Put labels on points of the model. One behind the lens or off the stage is hidden;
   * one that would cover another stands on a longer leader, nearest to the reader first.
   * One that may `give` way is placed after all the others, and left out where it finds no room.
   */
  label(marks: { el: HTMLElement; at: [number, number, number]; hidden?: boolean; give?: boolean }[]) {
    if (!this.camera) return;
    const { vp, near } = this.camera, roof = this.act.roof ?? (this.place.tall ? 4 : 70), taken: [number, number, number, number][] = [];
    marks
      .map(({ el, at, hidden, give = false }) => {
        const [x, y, w] = locate(vp, at), off = hidden || (this.place.tall && el.classList.contains('is-minor')) || w < near || x < 0.005 || x > 0.995 || y < 0.04 || y > 0.985;
        el.classList.toggle('is-off', Boolean(off));
        return { el, x: x * this.width, y: y * this.height, off, give };
      })
      .filter((m) => !m.off)
      .sort((a, b) => Number(a.give) - Number(b.give) || b.y - a.y)
      .forEach(({ el, x, y, give }, i) => {
        const tag = el.firstElementChild as HTMLElement, w = (this.sizes.get(tag) ?? this.size(tag))[0] / 2 + 4, h = this.sizes.get(tag)![1] + 4;
        // Near an edge the tag slides along its leader's head instead of leaving the stage.
        const slide = clamp(x, w + 8, this.width - w - 8) - x;
        // Under the menu bar nobody could read or press it.
        const most = y - h - roof;
        if (most < 8) {
          el.classList.add('is-off');
          return;
        }
        let rise = Math.min(Number(el.dataset.rise ?? 30), most);
        const covers = (top: number) => taken.some((t) => Math.abs(t[0] - x - slide) < t[2] + w && top < t[1] + t[3] && t[1] < top + h);
        for (let k = 0; k < 7; k += 1) {
          const top = y - rise - h;
          if (top < roof || !covers(top)) break;
          rise += 12;
        }
        if (give && (y - rise - h < roof || covers(y - rise - h))) {
          el.classList.add('is-off');
          return;
        }
        taken.push([x + slide, y - rise - h, w, h]);
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        el.style.setProperty('--rise', `${rise}px`);
        el.style.setProperty('--slide', `${slide.toFixed(1)}px`);
        // The tag in front covers the leaders of those behind it.
        el.style.zIndex = String(marks.length - i);
      });
  }
  private sizes = new Map<HTMLElement, [number, number]>();
  private size(tag: HTMLElement): [number, number] {
    const s: [number, number] = [tag.offsetWidth, tag.offsetHeight];
    this.sizes.set(tag, s);
    return s;
  }
}

export interface Gesture {
  start?(e: PointerEvent): void;
  move?(dx: number, dy: number, e: PointerEvent): void;
  /** Speed in pixels a second. */
  end?(vx: number, vy: number): void;
  tap?(e: PointerEvent): void;
}
/** Drag and tap on the stage, leaving links, buttons and vertical scrolling alone. */
export function gesture(host: HTMLElement, on: Gesture) {
  const signal = pageSignal(host);
  let grab: { x: number; y: number; id: number; moved: boolean; trail: [number, number, number][] } | null = null;
  host.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || (e.target as Element).closest('a, button, input, label, select')) return;
    grab = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false, trail: [[e.timeStamp, e.clientX, e.clientY]] };
    on.start?.(e);
  });
  window.addEventListener('pointermove', (e) => {
    if (!grab || e.pointerId !== grab.id) return;
    const dx = e.clientX - grab.x, dy = e.clientY - grab.y;
    if (!grab.moved && Math.hypot(dx, dy) > 6) {
      grab.moved = true;
      host.classList.add('is-held');
    }
    if (!grab.moved) return;
    grab.trail.push([e.timeStamp, e.clientX, e.clientY]);
    while (grab.trail.length > 2 && e.timeStamp - grab.trail[0][0] > 90) grab.trail.shift();
    on.move?.(dx, dy, e);
  }, { passive: true, signal });
  const release = (e: PointerEvent) => {
    if (!grab || e.pointerId !== grab.id) return;
    const g = grab;
    grab = null;
    host.classList.remove('is-held');
    if (!g.moved) {
      if (e.type === 'pointerup') on.tap?.(e);
      return;
    }
    const [t, x, y] = g.trail[0], dt = Math.max(0.016, (e.timeStamp - t) / 1000), fresh = e.timeStamp - g.trail[g.trail.length - 1][0] < 70;
    on.end?.(fresh ? clamp((e.clientX - x) / dt, -4000, 4000) : 0, fresh ? clamp((e.clientY - y) / dt, -4000, 4000) : 0);
  };
  window.addEventListener('pointerup', release, { signal });
  window.addEventListener('pointercancel', release, { signal });
}

/** Load the live part: by itself where that is cheap, otherwise when the reader presses start or touches a control. */
export function launch<T>(host: HTMLElement, load: () => Promise<T>): () => Promise<T | null> {
  let live: Promise<T | null> | null = null;
  const stage = host.closest<HTMLElement>('.stage')!, start = stage.querySelector<HTMLElement>('[data-start]'), signal = pageSignal(host);
  const wake = () => {
    // Nothing is loaded for a page that has been left.
    if (!live && signal.aborted) return Promise.resolve(null);
    if (!live) {
      if (start) start.hidden = true;
      stage.classList.add('is-loading');
      live = load().then((v) => v, (e) => {
        if (!signal.aborted) console.warn('The live view could not start.', e);
        return null;
      }).finally(() => stage.classList.remove('is-loading'));
    }
    return live;
  };
  const fast = accelerated();
  // Where there is no WebGL at all nothing can start, so no key may offer it.
  if (!fast && !able()) return async () => null;
  stage.classList.add('has-script');
  if (fast && !calm() && !saver()) settled(() => void wake());
  else if (start) start.hidden = false;
  start?.addEventListener('click', () => void wake());
  return wake;
}

/** Range input with its filled part and its reading kept in step. */
export function slider(input: HTMLInputElement, change: (value: number, byHand: boolean) => void, read?: (value: number) => string) {
  const out = input.closest('.range')?.querySelector('output');
  const show = (v: number) => {
    input.style.setProperty('--v', String(clamp((v - Number(input.min)) / (Number(input.max) - Number(input.min)))));
    if (!read) return;
    const text = read(v);
    if (out && out.textContent !== text) out.textContent = text;
    input.setAttribute('aria-valuetext', text);
  };
  input.addEventListener('input', () => {
    show(input.valueAsNumber);
    change(input.valueAsNumber, true);
  });
  show(input.valueAsNumber);
  return {
    set(v: number) {
      input.value = String(v);
      show(v);
    },
  };
}
