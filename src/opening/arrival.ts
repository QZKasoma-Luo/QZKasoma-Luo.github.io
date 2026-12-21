// The hangar's arrival: the ship of the opening drops out of warp in front of the earth, slows to a
// stop, the windows of the hall in its bow light up, and the camera goes in through them: into the
// hangar (src/pages/explore/hangar.astro). Once in a visit, like the opening, and in its place when
// the visit starts at the hangar: then it waits for a press, which also starts the music. Coming from
// another page of the site it starts by itself (landing.ts); a press or Escape cuts it short.
//
// Everything keeps to the beat of the music, which is at the second of the clock: the ship comes out
// on a beat at least BUILD ms after the start, and what follows is counted from there.
//
// The pictures are drawn by `npm run arrival` (scripts/render-arrival.mjs) with a camera that looks
// along the ship's way from ahead of it. As the ship comes nearer, its picture grows about the point
// where the way vanishes, (vx, vy); its marks say where its lights and the hall's windows are in it.
// The earth stands where the same camera sees it, in focal lengths from that point.
import { random } from '../scene/math';
import data from './arrival.json';

type Shape = 'wide' | 'tall';
type Point = [number, number];
interface Plan {
  aspect: number;
  vp: Point;
  f: number;
  sizes: number[];
  /** The panes of the hall, four points to a pane: the foot and the head of its after edge, then of its fore edge. */
  hall: Point[];
  red: Point[];
  strobes: Point[];
  nose: Point[];
  engines: Point[];
  earth: { x: number; y: number; r: number; part: [number, number, number, number]; sizes: number[] };
}
const PLANS = data as unknown as Record<Shape, Plan>;
const BASE = import.meta.env.BASE_URL.replace(/\/?$/, '/');

// In ms: the beat of the music; how long the light gathers at least before the ship comes out, and
// how soon after a press the first beat may fall at the earliest.
const BEAT = 500, BUILD = 1100, LEAD = 150;
// In seconds after the ship has come out (`near` says how it comes): the lights of the hall come on
// from LIGHTS, pane by pane from aft to fore, the last RUN later; the camera sets off for it at DIVE
// and is in its light at IN. Then the page takes OUT ms to come through it.
const LIGHTS = 2.0, RUN = 0.45, DIVE = 2.5, IN = 3.5, OUT = 650;
/** How many times nearer the camera is to the hall when it is in. */
const ZOOM = 10;
/** Where the transom parts a pane, as the share of its height, and the half of its thickness. */
const TRANSOM = [2 / 3, 0.018] as const;

const TAU = Math.PI * 2;
const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (a: number, b: number, v: number) => {
  const x = clamp((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};
/** How near the ship is, as the share of its size at rest, t seconds after it came out: it falls out of warp, then glides. */
const near = (t: number) => (t < 0 ? 0 : 1 / (1 + 40 * Math.exp(-t / 0.042) + 0.13 * Math.exp(-t / 0.5)));

const shapeOf = (width: number, height: number): Shape => (width <= height * 0.8 ? 'tall' : 'wide');
/** The narrowest file at least `need` pixels wide, or the widest. */
const pick = (sizes: number[], need: number) => sizes.find((w) => w >= need) ?? sizes[sizes.length - 1];

const pictures = new Map<string, Promise<HTMLImageElement>>();
const picture = (src: string) => {
  let p = pictures.get(src);
  if (!p) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    p = img.decode().then(() => img);
    p.catch(() => pictures.delete(src));
    pictures.set(src, p);
  }
  return p;
};
/** Where the ship and the earth of this window are, as the arrival lays them out. */
function measure(width: number, height: number) {
  const shape = shapeOf(width, height), plan = PLANS[shape];
  let ws: number, left: number, vy: number;
  if (shape === 'wide') {
    ws = Math.min(0.56 * width, 0.5 * height * plan.aspect);
    left = Math.max(0.04 * width, (width - 1.5 * ws) / 2);
    vy = 0.27 * height;
  } else {
    ws = Math.min(0.8 * width, 0.62 * height * plan.aspect);
    left = Math.max(0.03 * width, (width - 1.12 * ws) / 2);
    vy = 0.12 * height;
  }
  const hs = ws / plan.aspect, vx = left + plan.vp[0] * ws, top = vy - plan.vp[1] * hs, F = plan.f * ws, e = plan.earth;
  return { shape, plan, ws, hs, left, top, vx, vy, F, ex: vx + F * e.x, ey: vy + F * e.y, er: F * e.r };
}
const files = (width: number, height: number, ratio: number) => {
  const m = measure(width * ratio, height * ratio), e = m.plan.earth;
  return {
    ship: `${BASE}arrival/ship-${m.shape}-${pick(m.plan.sizes, m.ws)}.avif`,
    earth: `${BASE}arrival/earth-${m.shape}-${pick(e.sizes, (e.part[2] - e.part[0]) * m.er)}.avif`,
  };
};

/** Fetch the pictures for this window ahead of time: the visitor is on the way to the hangar. */
export function prepare() {
  const { ship, earth } = files(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2));
  void picture(ship).catch(() => {});
  void picture(earth).catch(() => {});
}

const SEEN = ['qz-hangar-seen', 'qz-intro-seen'];
const mark = (all: boolean) => {
  try {
    for (const key of all ? SEEN : SEEN.slice(0, 1)) sessionStorage.setItem(key, '1');
  } catch {}
};

/**
 * Run the arrival in the opening's overlay (src/components/Opening.astro), which is up already, with
 * intro-active on the root. `wait`: until a press, the visit having started here.
 */
export function arrive(el: HTMLElement, { wait }: { wait: boolean }) {
  const canvas = el.querySelector<HTMLCanvasElement>('canvas.intro-sky'), ctx = canvas?.getContext('2d', { alpha: false });
  const root = document.documentElement;
  if (!canvas || !ctx || el.dataset.running) return;
  el.dataset.running = '';

  /** A round glow of one colour, drawn once and then only stretched. */
  const sprite = (rgb: string) => {
    const c = document.createElement('canvas'), g = c.getContext('2d')!, fill = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    c.width = c.height = 64;
    fill.addColorStop(0, `rgba(${rgb},1)`);
    fill.addColorStop(0.22, `rgba(${rgb},0.42)`);
    fill.addColorStop(0.55, `rgba(${rgb},0.1)`);
    fill.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = fill;
    g.fillRect(0, 0, 64, 64);
    return c;
  };
  const RED = sprite('255,38,26'), BLUE = sprite('80,140,255'), CYAN = sprite('150,215,255'), WHITE = sprite('236,243,255'), HALL = sprite('205,228,255');
  /** A glow of radius r, stretched sx along `angle` and sy across it. */
  const put = (glow: HTMLCanvasElement, x: number, y: number, r: number, alpha: number, sx = 1, sy = 1, angle = 0) => {
    if (alpha <= 0.002 || r <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(sx, sy);
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(glow, -r, -r, 2 * r, 2 * r);
    ctx.restore();
  };

  // Each pane of the hall comes on in its turn, some with a flicker, each a little brighter or dimmer.
  const count = PLANS.wide.hall.length / 4;
  const panes = Array.from({ length: count }, (_, i) => {
    const rnd = random(97 + i);
    return { at: LIGHTS + (RUN * i) / Math.max(1, count - 1) + 0.04 * rnd(), dip: rnd() < 0.4 ? 0.035 + 0.04 * rnd() : 0, level: 0.88 + 0.12 * rnd() };
  });
  /** How bright pane i is t seconds after the ship has come out. */
  const lit = (i: number, t: number) => {
    const p = panes[i], s = t - p.at;
    if (s <= 0) return 0;
    return Math.min(1, s / 0.03) * (p.dip && s > p.dip && s < p.dip + 0.05 ? 0.2 : 1) * p.level;
  };

  /** A picture at x, y, w, h under the camera, only so much of it as is on the screen: near the hall, little is. */
  const blit = (img: HTMLImageElement | HTMLCanvasElement, x: number, y: number, w: number, h: number) => {
    const back = ctx.getTransform().inverse(), a = back.transformPoint({ x: 0, y: 0 }), b = back.transformPoint({ x: W, y: H });
    const x0 = Math.max(x, Math.min(a.x, b.x)), x1 = Math.min(x + w, Math.max(a.x, b.x)), y0 = Math.max(y, Math.min(a.y, b.y)), y1 = Math.min(y + h, Math.max(a.y, b.y));
    if (x1 <= x0 || y1 <= y0) return;
    const iw = img.width / w, ih = img.height / h;
    ctx.drawImage(img, (x0 - x) * iw, (y0 - y) * ih, (x1 - x0) * iw, (y1 - y0) * ih, x0, y0, x1 - x0, y1 - y0);
  };

  let W = 0, H = 0, dpr = 1, m = measure(1, 1), fit = true, raf = 0;
  let sky: HTMLCanvasElement | null = null, ship: HTMLImageElement | null = null, blue: HTMLCanvasElement | null = null, earth: HTMLImageElement | null = null, earthAt = 0;
  let state: 'waiting' | 'arriving' | 'leaving' = wait ? 'waiting' : 'arriving', start = 0, drop = 0, closed = false;
  const far: { x: number; y: number; r: number; a: number; s: number; p: number; gold: boolean }[] = [], bright: { x: number; y: number; r: number; a: number; p: number }[] = [];

  /** The deep sky, at a quarter of the size: drawn larger, it is soft. Dark, and blue round the point the ship comes from. */
  const paint = () => {
    const k = 0.25, c = document.createElement('canvas'), g = c.getContext('2d')!, d = Math.hypot(W, H), rnd = random(41);
    c.width = Math.ceil(W * k);
    c.height = Math.ceil(H * k);
    g.scale(k, k);
    const deep = g.createRadialGradient(m.vx, m.vy, 0, m.vx, m.vy, d * 0.9);
    deep.addColorStop(0, '#152454');
    deep.addColorStop(0.25, '#0b1330');
    deep.addColorStop(0.6, '#060a18');
    deep.addColorStop(1, '#02030a');
    g.fillStyle = deep;
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    // A faint band of the galaxy, high across the sky
    for (let i = 0; i < 18; i += 1) {
      const t = rnd(), x = t * W, y = H * (0.05 + 0.3 * (1 - t)) + (rnd() - 0.5) * H * 0.12, r = d * (0.05 + rnd() * 0.1);
      const fill = g.createRadialGradient(x, y, 0, x, y, r);
      fill.addColorStop(0, `rgba(${['70,60,160', '40,90,200', '110,60,150'][i % 3]},${0.05 + rnd() * 0.07})`);
      fill.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = fill;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    return c;
  };
  const sow = () => {
    const rnd = random(13), count = Math.round(Math.min(360, Math.max(110, (W * H) / (dpr * dpr) / 3600)));
    far.length = 0;
    for (let i = 0; i < count; i += 1) far.push({ x: rnd() * W, y: rnd() * H, r: (0.45 + rnd() ** 4 * 1.2) * dpr, a: 0.2 + rnd() * 0.8, s: 0.6 + rnd() * 2.4, p: rnd() * TAU, gold: rnd() < 0.12 });
    bright.length = 0;
    for (let i = 0; i < 6; i += 1) {
      const x = rnd() * W, y = rnd() * H * 0.55;
      if (Math.hypot(x - m.vx, y - m.vy) > 80 * dpr) bright.push({ x, y, r: (1.5 + rnd() * 1.5) * dpr, a: 0.6 + rnd() * 0.4, p: rnd() * TAU });
    }
  };
  const load = () => {
    const want = files(W, H, 1);
    void picture(want.ship).then((img) => {
      if (files(W, H, 1).ship !== want.ship) return;
      ship = img;
      // The ship in the blue of the warp, for the moment it comes out
      const c = document.createElement('canvas'), g = c.getContext('2d')!;
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      g.drawImage(img, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = 'rgb(110,165,255)';
      g.fillRect(0, 0, c.width, c.height);
      blue = c;
    }, () => {});
    void picture(want.earth).then((img) => {
      if (files(W, H, 1).earth !== want.earth) return;
      if (!earth) earthAt = performance.now();
      earth = img;
    }, () => {});
  };
  const layout = () => {
    fit = false;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.width = Math.max(1, Math.round(el.clientWidth * dpr));
    H = canvas.height = Math.max(1, Math.round(el.clientHeight * dpr));
    m = measure(W, H);
    load();
    sky = paint();
    sow();
  };

  /** Lines of one colour, bucketed by brightness and width, so that each bucket is one stroke. */
  const strokes = (lines: Map<number, Path2D>, rgb: string) => {
    for (const [key, path] of lines) {
      ctx.globalAlpha = ((key >> 2) + 0.5) / 6;
      ctx.lineWidth = [0.8, 1.4, 2.2, 3.2][key & 3] * dpr;
      ctx.strokeStyle = `rgb(${rgb})`;
      ctx.stroke(path);
    }
  };
  const into = (lines: Map<number, Path2D>, alpha: number, width: number, x1: number, y1: number, x2: number, y2: number) => {
    const key = (Math.min(5, Math.floor(alpha * 6)) << 2) | (width < 1.1 ? 0 : width < 1.8 ? 1 : width < 2.7 ? 2 : 3);
    let path = lines.get(key);
    if (!path) lines.set(key, (path = new Path2D()));
    path.moveTo(x1, y1);
    path.lineTo(x2, y2);
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (fit) layout();
    // The ship comes out when it may: on its beat, once its picture is there.
    if (state !== 'waiting' && drop && now >= drop && !ship) drop += BEAT;
    const t = drop && now >= drop ? (now - drop) / 1000 : -1;
    // The light gathering where the ship will come out, 0…1, and the flash when it does
    const charge = state === 'waiting' ? 0 : t < 0 ? ease(start, drop, now) ** 2 : Math.exp(-t / 0.25);
    const flash = t < 0 ? 0 : Math.exp(-t / 0.16);
    if (state === 'arriving' && t >= IN) leave(OUT);
    // The camera goes for the hall faster and faster, and the hall grows as one does going near it,
    // till all is its light.
    const k = near(t), dive = clamp((t - DIVE) / (IN - DIVE)) ** 1.5, white = ease(0.76, 1, dive);
    if (white > 0.995) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#f2f8ff';
      ctx.fillRect(0, 0, W, H);
      return;
    }
    // The camera: a shake when the ship comes out; then on for the middle pane of the hall, which it
    // brings to the middle of the screen.
    const shake = dpr * (5 * flash + 1.2 * charge * charge);
    const sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
    const aim = m.plan.hall.slice(4 * (panes.length >> 1), 4 * (panes.length >> 1) + 4);
    const tx = m.left + (m.ws * aim.reduce((a, p) => a + p[0], 0)) / 4, ty = m.top + (m.hs * aim.reduce((a, p) => a + p[1], 0)) / 4;
    const zoom = 1 / (1 - (1 - 1 / ZOOM) * dive), px = (W / 2 - tx) * dive, py = (H / 2 - ty) * dive;
    /** The camera for things this far off: 1 the ship, less for what lies beyond it. */
    const lens = (depth: number) => {
      const z = 1 + (zoom - 1) * depth;
      ctx.setTransform(z, 0, 0, z, tx * (1 - z) + px * depth + sx, ty * (1 - z) + py * depth + sy);
      return z;
    };
    const pad = 8 * dpr, d = Math.hypot(W, H);

    // The deep sky and its stars. They are drawn in towards the point as the light gathers there, flung
    // out when the ship comes, and stream away from the hall as the camera goes for it.
    lens(0.05);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    if (sky) ctx.drawImage(sky, -pad, -pad, W + 2 * pad, H + 2 * pad);
    const pull = 0.22 * charge * (t < 0 ? 1 : 0), fling = t < 0 ? 0 : 0.16 * Math.exp(-t / 0.3), rush = 0.6 * dive;
    for (const gold of [false, true]) {
      const lines = new Map<number, Path2D>();
      for (const s of far) {
        if (s.gold !== gold) continue;
        const a = s.a * (0.72 + 0.28 * Math.sin((now / 1000) * s.s + s.p));
        let dx = 0, dy = 0;
        if (pull || fling) {
          const ux = s.x - m.vx, uy = s.y - m.vy;
          dx = ux * (fling - pull);
          dy = uy * (fling - pull);
        }
        if (rush) {
          dx += (s.x - tx) * rush;
          dy += (s.y - ty) * rush;
        }
        into(lines, a, s.r * 2, s.x, s.y, s.x + dx + 0.3, s.y + dy);
      }
      ctx.lineCap = 'round';
      strokes(lines, gold ? '255,226,160' : '214,228,255');
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const s of bright) {
      const a = s.a * (0.75 + 0.25 * Math.sin(now / 900 + s.p));
      put(WHITE, s.x, s.y, s.r * 3, a * 0.5);
      put(WHITE, s.x, s.y, 1, a * 0.6, s.r * 7, 0.6 * dpr);
      put(WHITE, s.x, s.y, 1, a * 0.45, s.r * 5, 0.6 * dpr, Math.PI / 2);
    }

    // The earth, over the stars behind it, coming up out of the dark when its picture is there.
    if (earth) {
      lens(0.14);
      const e = m.plan.earth, [l, tp, r, b] = e.part, shown = clamp((now - earthAt) / 500);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = shown;
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.arc(m.ex, m.ey, m.er - 0.5, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      blit(earth, m.ex + l * m.er, m.ey + tp * m.er, (r - l) * m.er, (b - tp) * m.er);
    }

    // The point the ship comes from: a faint light while it waits, gathering, and a flash.
    lens(0.4);
    ctx.globalCompositeOperation = 'lighter';
    const idle = state === 'waiting' ? 0.5 + 0.5 * Math.sin(now / 650) : 0, glow = 0.18 + 0.1 * idle + 0.82 * charge;
    if (t < 1.2) {
      put(BLUE, m.vx, m.vy, H * 0.05 * (1 + 4 * charge), 0.25 + 0.6 * charge);
      put(WHITE, m.vx, m.vy, H * 0.012 * (1 + 3 * charge), 0.5 * glow + 0.5 * charge);
      put(WHITE, m.vx, m.vy, 1, glow, W * 0.05 * (1 + 4 * charge), 1.1 * dpr);
      put(WHITE, m.vx, m.vy, 1, glow * 0.7, H * 0.03 * (1 + 3 * charge), 1 * dpr, Math.PI / 2);
      // Rings closing in on it
      if (t < 0 && charge > 0.01) for (let i = 0; i < 3; i += 1) {
        const phase = ((now - start) / 620 + i / 3) % 1, radius = H * (0.04 + 0.32 * (1 - phase) ** 1.6);
        ctx.globalAlpha = 0.5 * charge * phase;
        ctx.strokeStyle = 'rgb(150,200,255)';
        ctx.lineWidth = (1 + 2 * phase) * dpr;
        ctx.beginPath();
        ctx.arc(m.vx, m.vy, radius, 0, TAU);
        ctx.stroke();
      }
    }
    if (t >= 0 && t < 1.2) {
      // The flash, its streak, and the ring that goes out from it
      put(WHITE, m.vx, m.vy, H * 0.3 * (1 + flash), flash);
      put(BLUE, m.vx, m.vy, H * 0.7, 0.7 * flash);
      put(WHITE, m.vx, m.vy, 1, flash, W * 0.7, 3 * dpr);
      const out = ease(0, 0.9, t);
      ctx.globalAlpha = 0.55 * (1 - out);
      ctx.strokeStyle = 'rgb(170,210,255)';
      ctx.lineWidth = (4 - 3 * out) * dpr;
      ctx.beginPath();
      ctx.arc(m.vx, m.vy, d * 0.9 * (1 - (1 - out) ** 3), 0, TAU);
      ctx.stroke();
    }

    // The ship
    if (ship && t >= 0) {
      lens(1);
      const at = (kk: number): [number, number, number, number] => [m.vx + (m.left - m.vx) * kk, m.vy + (m.top - m.vy) * kk, m.ws * kk, m.hs * kk];
      const spot = ([u, v]: Point): Point => [m.vx + (m.left + u * m.ws - m.vx) * k, m.vy + (m.top + v * m.hs - m.vy) * k];
      const dw = m.ws * k, burst = Math.exp(-t / 0.35);
      // The engines astern, hidden by the ship, light the space round its stern: hard as it brakes, then idling.
      ctx.globalCompositeOperation = 'lighter';
      for (const p of m.plan.engines) {
        const [x, y] = spot(p);
        put(BLUE, x, y, dw * 0.07 * (1 + 1.5 * burst), 0.35 + 0.6 * burst);
        put(CYAN, x, y, dw * 0.025 * (1 + burst), 0.5 * burst + 0.2);
      }
      // Coming out of warp it is smeared back along its way, and blue
      ctx.globalCompositeOperation = 'source-over';
      const before = near(t - 1 / 50);
      if (k - before > 0.01) for (let i = 0; i < 8; i += 1) {
        ctx.globalAlpha = 0.22;
        blit(ship, ...at(before + ((k - before) * i) / 8));
      }
      ctx.globalAlpha = 1;
      blit(ship, ...at(k));
      if (blue && burst > 0.02) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.85 * burst;
        blit(blue, ...at(k));
      }
      // Its lights: red to port, white on the nose, the strobes twice every two seconds
      ctx.globalCompositeOperation = 'lighter';
      for (const p of m.plan.red) put(RED, ...spot(p), dw * 0.016, 0.8);
      for (const p of m.plan.nose) put(WHITE, ...spot(p), dw * 0.012, 0.8);
      const beat = now % 2000;
      if (beat < 60 || (beat > 190 && beat < 250)) for (const p of m.plan.strobes) {
        const [x, y] = spot(p);
        put(WHITE, x, y, dw * 0.03, 0.95);
        put(WHITE, x, y, 1, 0.7, dw * 0.045, 0.8 * dpr);
      }
      // The lights of the hall come on, pane by pane, the transom and the mullions dark against them.
      if (t > LIGHTS) {
        const band = m.plan.hall.map(spot), foot = [0, 0], head = [0, 0];
        band.forEach(([x, y], i) => {
          const end = i % 2 ? head : foot;
          end[0] += x / (band.length / 2);
          end[1] += y / (band.length / 2);
        });
        const fill = ctx.createLinearGradient(foot[0], foot[1], head[0], head[1]);
        fill.addColorStop(0, 'rgb(242,248,255)');
        fill.addColorStop(1, 'rgb(188,213,248)');
        const along = (p: Point, q: Point, s: number): Point => [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s];
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = fill;
        panes.forEach((_, i) => {
          const a = lit(i, t);
          if (!a) return;
          const [fa, ha, fb, hb] = band.slice(4 * i, 4 * i + 4);
          ctx.globalAlpha = a;
          ctx.beginPath();
          for (const [lo, hi] of [[0, TRANSOM[0] - TRANSOM[1]], [TRANSOM[0] + TRANSOM[1], 1]]) {
            ctx.moveTo(...along(fa, ha, lo));
            ctx.lineTo(...along(fa, ha, hi));
            ctx.lineTo(...along(fb, hb, hi));
            ctx.lineTo(...along(fb, hb, lo));
            ctx.closePath();
          }
          ctx.fill();
        });
        // Their light, out over the hull; near them the light of the whole hall takes over.
        ctx.globalCompositeOperation = 'lighter';
        const spill = 1 + dive - ease(0.3, 0.6, dive) * 2;
        if (spill > 0) panes.forEach((_, i) => {
          const a = lit(i, t) * spill;
          if (!a) return;
          const [fa, ha, fb, hb] = band.slice(4 * i, 4 * i + 4);
          const tall = Math.hypot(ha[0] - fa[0], ha[1] - fa[1]);
          put(HALL, (fa[0] + ha[0] + fb[0] + hb[0]) / 4, (fa[1] + ha[1] + fb[1] + hb[1]) / 4, tall * 1.3, 0.16 * a);
        });
      }
    }

    // Into the light of the hall
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (dive > 0) {
      const cx = W / 2 + (tx - W / 2) * (1 - dive), cy = H / 2 + (ty - H / 2) * (1 - dive), r = d * (0.06 + 0.6 * dive);
      const fill = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      fill.addColorStop(0, `rgba(240,248,255,${0.15 + 0.85 * dive})`);
      fill.addColorStop(0.4, `rgba(190,222,255,${0.35 * dive})`);
      fill.addColorStop(1, 'rgba(150,200,255,0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 1;
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = white;
      ctx.fillStyle = '#f2f8ff';
      ctx.fillRect(0, 0, W, H);
    }
    if (flash > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.3 * flash * flash;
      ctx.fillStyle = '#cfe2ff';
      ctx.fillRect(0, 0, W, H);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };

  /** From now: the first beat at least BUILD ms away, its picture there or not. */
  const begin = (now: number) => {
    state = 'arriving';
    start = now;
    const wall = Date.now();
    drop = now + Math.ceil((wall + Math.max(BUILD, LEAD)) / BEAT) * BEAT - wall;
    el.dataset.state = 'arriving';
  };
  const leave = (out: number) => {
    if (closed) return;
    closed = true;
    mark(wait);
    state = 'leaving';
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('pointerdown', onPress);
    el.removeEventListener('wheel', onWheel);
    el.style.setProperty('--out', `${out}ms`);
    el.dataset.state = 'leaving';
    window.setTimeout(() => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      el.remove();
      root.classList.remove('intro-active');
    }, out);
  };
  // On a touch screen the click comes after the press. The one that starts or skips must not land on the page.
  const once = { capture: true, once: true };
  const swallow = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
  };
  const onPress = (event: PointerEvent | KeyboardEvent | WheelEvent) => {
    if (event.type === 'pointerdown' && (event as PointerEvent).button > 0) return;
    if (state === 'waiting') {
      mark(true);
      begin(performance.now());
    } else if (!wait && state === 'arriving' && event.type === 'pointerdown') leave(300);
    else return;
    if (event.type !== 'pointerdown') return;
    window.addEventListener('click', swallow, once);
    window.addEventListener('pointerdown', () => window.removeEventListener('click', swallow, once), once);
  };
  // Keys that would scroll the page under it do not. Escape skips the whole run.
  const onKey = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || /^(Shift|Control|Alt|AltGraph|Meta|CapsLock|Fn|OS|Dead)$/.test(event.key)) return;
    if (/^( |Spacebar|PageUp|PageDown|ArrowUp|ArrowDown|Home|End)$/.test(event.key)) event.preventDefault();
    if (event.key === 'Escape' || event.key === 'Esc') leave(300);
    else if (state === 'waiting') onPress(event);
  };
  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    if (state === 'waiting') onPress(event);
  };
  const onResize = () => (fit = true);
  window.addEventListener('keydown', onKey);
  window.addEventListener('pointerdown', onPress, { passive: true });
  el.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('resize', onResize);
  // Leaving the page while it runs (back, forward): it goes with the page.
  document.addEventListener('astro:before-swap', () => {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('pointerdown', onPress);
    window.removeEventListener('resize', onResize);
    root.classList.remove('intro-active');
  }, { once: true });

  if (!wait) {
    mark(false);
    begin(performance.now());
  } else if (el.dataset.pressed) {
    // Pressed before this had come: that press starts it.
    mark(true);
    begin(performance.now());
  }
  canvas.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: wait ? 500 : 300, easing: 'ease-out' });
  frame(performance.now());
}
