// The live side of the hub: one crowd of dots, and who tells it where to stand.
// The reader comes first, then the tour, then the globe.
import { pageSignal } from '../../lib/page';
import { Spring, TAU, clamp, smooth } from '../../scene/math';
import { saver } from '../../scene/support';
import { Player, gesture } from '../kit/player';
import { CITIES } from '../globe/routes';
import type { City } from '../globe/routes';
import { EYE, Globe, HOME, sunOver } from './globe';
import { LOOKS } from './looks';
import { unpack } from './pack';
import { createPress } from './press';
import type { Print } from './press';
import { Model, Swarm } from './swarm';
import type { Touch } from './swarm';

export interface Hub {
  /** The reader points at a page: stand like its model. null is the globe. */
  point(id: string | null): void;
  /** The reader lets go. A little later the tour goes on from here. */
  leave(): void;
  /** Show all pages, one after the other, or stay with the globe. `soon`: the reader asked for it, so do not wait. */
  tour(on: boolean, soon?: boolean): void;
}
export interface Told {
  /** The dots set off for this page's model, or for the globe. */
  shown(id: string | null): void;
  /** The reader pressed the model. */
  opened(id: string): void;
}

export interface Place {
  /** The sheet is dark in both themes. */
  night?: boolean;
  /** Fetch the dots of all models only once the first is asked for. */
  later?: boolean;
  /** See Act. */
  roof?: number;
}

/** Seconds in one formation, and until the tour takes over from the reader. */
const STAY = { globe: 7, page: 4.8, hand: 4.5 };
/** The page of the globe itself: its dots are the globe's, so its row calls up the globe and the tour shows it once. */
const GLOBE = 'earth';

export async function mount(host: HTMLElement, canvas: HTMLCanvasElement, order: string[], tell: Told, { night = false, later = false, roof }: Place = {}): Promise<Hub> {
  const root = document.documentElement, dark = () => night || root.dataset.theme === 'dark', press = createPress(canvas), globe = new Globe(), signal = pageSignal(host);
  globe.dark = dark();
  globe.sun = sunOver(new Date());
  const swarm = new Swarm(globe.n, globe), touch: Touch = { x: 0, y: 0, k: 0 }, tags = (Object.keys(CITIES) as City[]).flatMap((city) => {
    const el = host.querySelector<HTMLElement>(`[data-tag=${city}]`);
    return el ? [{ city, el }] : [];
  });
  const spin = new Spring(0, 0.5, 1), tip = new Spring(0, 0.5, 1), yaw = new Spring(0, 0.9, 1), pitch = new Spring(0, 0.9, 1), push = new Spring(0, 2.6, 1), shade = new Spring(0, 0.42, 1);
  let shown: string | null = null, wanted: string | null = null, model: Model | null = null;
  let touring = false, hand = false, held = false, left = STAY.globe, since = 9, still = 0, dusk = 0, unit = 300, middle = [0, 0];

  const kept = new Map<string, Promise<Model | null>>();
  function find(id: string) {
    const name = `${id}-${dark() ? 'night' : 'day'}`;
    let found = kept.get(name);
    if (!found) {
      found = fetch(`/explore/dots-${name}.bin`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status}`))))
        .then(unpack)
        .then((dots) => new Model(dots, EYE))
        .catch((e) => {
          console.warn(`No dots for ${name}.`, e);
          kept.delete(name);
          return null;
        });
      kept.set(name, found);
    }
    return found;
  }

  async function go(id: string | null) {
    wanted = id;
    const tone = dark(), next = id && id !== GLOBE ? await find(id) : null;
    // By now the reader may want something else, or the same on another sheet.
    if (wanted !== id || tone !== dark() || (id && id !== GLOBE && !next) || (shown === id && model === next)) return;
    // From the globe to the page of the globe only the row changes.
    const same = model === next;
    if (shown !== id) {
      if (!same) {
        yaw.snap(0);
        pitch.snap(0);
        since = 0;
      }
      left = next ? STAY.page : STAY.globe;
    }
    shown = id;
    model = next;
    turn(player.time, player.quiet);
    if (!same && player.quiet) swarm.stand(model ?? globe);
    else if (!same) swarm.send(model ?? globe);
    tell.shown(id);
    player.forgive();
  }

  /** Where the globe and the model are turned to right now. */
  function turn(time: number, quiet: boolean) {
    const [x, y] = quiet ? [0, 0] : player.lean.map((s) => s.value);
    globe.time = time;
    globe.shade = shade.value;
    globe.lon = HOME.lon - spin.value + (quiet ? 0 : 0.15 * Math.sin(time * 0.2)) - x * 0.05;
    globe.lat = clamp(HOME.lat + tip.value - y * 0.03, -1.4, 1.4);
    if (!model) return;
    model.yaw = yaw.value + (quiet ? 0 : 0.12 * Math.sin(since * 0.62) * smooth(0.4, 2.4, since)) + x * 0.06;
    model.pitch = pitch.value + y * 0.04;
  }

  // Before the player hears of it: it draws the new sheet at once.
  root.addEventListener('themechange', () => {
    globe.dark = dark();
    swarm.step(0, touch);
    void go(wanted);
  }, { signal });

  const player: Player<Print> = new Player<Print>({
    host, canvas, studio: press, looks: LOOKS, start: 0, pixels: 9e6, roof, springs: [spin, tip, yaw, pitch, push, shade],
    busy: () => swarm.moving || (player.quiet && (touring || left > 0)),
    resized(now) {
      unit = now.height / now.span;
      middle = [now.cx * now.width, now.cy * now.height];
    },
    step({ dt, time, quiet }) {
      since += dt;
      if (!hand && !held && left > 0 && (left -= dt) <= 0) {
        const list = [null, ...order.filter((id) => id !== GLOBE)];
        if (touring) {
          // If its dots never arrive, the next one gets its turn.
          left = STAY.page;
          void go(list[(list.indexOf(wanted) + 1) % list.length]);
        } else if (shown) void go(null);
      }
      // Let go of the globe, and after a while it turns home the short way.
      if (!held && still > 0 && (still -= dt) <= 0) {
        spin.target = Math.round(spin.value / TAU) * TAU;
        tip.target = yaw.target = pitch.target = 0;
      }
      if ((dusk -= dt) < 0) {
        dusk = 20;
        globe.sun = sunOver(new Date());
      }
      touch.k = quiet ? 0 : push.value;
      turn(time, quiet);
      swarm.step(dt, touch);
    },
    shot: (now) => ({ swarm, night: dark() ? 1 : 0, view: { ...now.look, span: now.span, cx: now.cx, cy: now.cy } }),
    after() {
      // The cities are named as soon as the globe can be told for one. Those without a clock make room for the others.
      player.label(tags.map(({ el, city }) => {
        const at = globe.city(city);
        return { el, at, hidden: model !== null || (since < 1.25 && !player.quiet) || at[2] < 0.12, give: !('zone' in CITIES[city]) };
      }));
    },
  });
  shade.target = 1;

  host.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = host.getBoundingClientRect();
    touch.x = (e.clientX - r.left - middle[0]) / unit;
    touch.y = (middle[1] - e.clientY + r.top) / unit;
    push.target = held ? 0 : 1;
  }, { passive: true });
  host.addEventListener('pointerleave', () => (push.target = 0));

  let from = [0, 0];
  gesture(host, {
    start: () => (from = model ? [yaw.target, pitch.target] : [spin.value, tip.value]),
    move(dx, dy) {
      held = true;
      push.target = 0;
      if (model) {
        yaw.target = clamp(from[0] + dx / 260, -0.45, 0.45);
        pitch.target = clamp(from[1] + dy / 320, -0.3, 0.3);
      } else {
        // The ground stays under the finger.
        spin.snap(from[0] + dx / unit);
        tip.snap(clamp(from[1] + dy / unit, -1.6, 0.9));
      }
      player.next();
    },
    end(vx, vy) {
      held = false;
      still = model ? 1.4 : 5;
      left = Math.max(left, STAY.hand + (model ? 0 : 2));
      if (model) return;
      spin.target = spin.value + (vx / unit) * 0.5;
      tip.target = clamp(tip.value + (vy / unit) * 0.25, -1.6, 0.9);
      spin.velocity = vx / unit;
    },
    tap() {
      if (shown) tell.opened(shown);
    },
  });

  // The rest in the order of the tour, one at a time, so the first is there when it is asked for.
  let all = false;
  const fetchAll = async () => {
    if (!(all = !saver())) return;
    for (const id of order) if (id !== GLOBE) await find(id);
  };
  if (!later) void fetchAll();
  root.addEventListener('themechange', () => {
    if (all) void fetchAll();
  }, { signal });

  return {
    point(id) {
      hand = true;
      void go(id);
      if (!all) void fetchAll();
      player.next();
    },
    leave() {
      hand = false;
      left = STAY.hand;
      player.next();
    },
    tour(on, soon = false) {
      touring = on;
      if (soon) left = 0.15;
      player.next();
    },
  };
}
