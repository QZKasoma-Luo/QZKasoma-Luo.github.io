// A toy network under water. Sixteen sensors pass readings to a buoy by sound, one
// neighbour after the other. Some of them can be made to flood it, and every node can
// watch how much its neighbours send. Nothing here depends on the frame rate: the
// future is a queue of events, and `run` works through it up to a moment.
import { random } from '../../scene/math';

/** Kilometres to a unit of the model. */
export const KM = 0.6;
/** Sound in sea water covers about 1.5 km a second. In units: */
export const SOUND = 1.5 / KM;
/** Seconds a node needs to send one message on, and a flooding node for one of its own. */
export const SEND = 0.4, BURST = 0.25;
/** Messages a node can hold. */
export const ROOM = 10;
/** Seconds between two readings of one node. */
const EVERY = 8;
/** A node looks back this far when it counts, and stops listening to a noisy one this long. */
export const WATCH = 12, SHUT = 30;
/** Seconds the network has been running when the page opens. */
export const WARM = 70;
/** The buoy. */
export const BUOY = 16;

export const PLACES: [number, number][] = [
  [0.2, 0.9], [3.9, 1.3], [2.6, -3.0], [-2.3, -0.3], [-0.9, 3.3], [2.3, 3.8], [6.6, 0.4], [5.4, -2.9],
  [-0.2, -3.4], [-5.0, -1.5], [-3.6, 2.4], [5.2, 4.3], [9.0, -1.4], [9.0, 2.5], [8.0, -4.7], [-3.0, -4.6],
  [2.2, -0.4],
];
/** The neighbour each node sends to. */
export const NEXT = [16, 16, 16, 0, 0, 1, 1, 2, 2, 3, 3, 5, 6, 6, 7, 8];
export const SPAN = NEXT.map((to, i) => Math.hypot(PLACES[i][0] - PLACES[to][0], PLACES[i][1] - PLACES[to][1]));
/** One in every branch. */
export const BAD = [10, 12, 15];
/** The sensors in the order of the tree, so a branch stays together. Their number is their place here. */
export const ORDER: number[] = [];
{
  const walk = (at: number) => NEXT.forEach((to, i) => {
    if (to !== at) return;
    ORDER.push(i);
    walk(i);
  });
  walk(BUOY);
}

interface Message {
  origin: number;
  born: number;
  bad: boolean;
}
/** A message on its way through the water. */
export interface Wave {
  from: number;
  to: number;
  start: number;
  bad: boolean;
}
export interface Tick {
  node: number;
  start: number;
  long: number;
  bad: boolean;
}
export interface Node {
  queue: Message[];
  sending: boolean;
  flood: boolean;
  /** Its neighbour does not listen to it until this second. */
  out: number;
  /** When the last messages it made itself reached its neighbour. */
  seen: number[];
  due: number;
}
/** Time a node spent shut out. */
export interface Bar {
  node: number;
  from: number;
  to: number;
  /** It had done nothing wrong. */
  mistake: boolean;
}
export type News = { kind: 'caught'; node: number; after: number } | { kind: 'mistake'; node: number };

type Kind = 'check' | 'bad' | 'sent' | 'arrive';
interface Entry { at: number; kind: Kind; node: number; message?: Message; from?: number }

const SHIP = { from: -13, to: 15, pace: 0.65 };
/** Where the ship is, some seconds after it set out. */
export const shipAt = (t: number): [number, number] => {
  const x = SHIP.from + t * SHIP.pace;
  return [x, -1.5 + 0.11 * x + 0.9 * Math.sin(x * 0.23)];
};
export const CROSSING = (SHIP.to - SHIP.from) / SHIP.pace;

export class Sim {
  now = 0;
  guard = false;
  /** More messages than this in WATCH seconds, and the neighbour stops listening. */
  limit = 24;
  waves: Wave[] = [];
  log: Tick[] = [];
  bars: Bar[] = [];
  /** Last message that reached the buoy. */
  landed = { at: -9, bad: false };
  mistakes = 0;
  ship: number | null = null;
  readonly nodes: Node[];
  private ends: { at: number; took: number }[] = [];
  private heap: Entry[] = [];
  private since = 0;
  private r;

  constructor(seed = 7, private news: (n: News) => void = () => undefined) {
    this.r = random(seed);
    this.nodes = NEXT.map(() => ({ queue: [], sending: false, flood: false, out: 0, seen: [], due: this.r() * EVERY }));
    this.nodes.forEach((_, i) => this.plan({ at: this.r() * 0.2, kind: 'check', node: i }));
  }

  // ---- what the reader can do ---------------------------------------------
  flood(i: number, on: boolean) {
    const n = this.nodes[i];
    if (n.flood === on) return;
    if (on && !this.nodes.some((k) => k.flood)) this.since = this.now;
    n.flood = on;
    n.seen = [];
    this.free(i);
    if (on) this.plan({ at: this.now, kind: 'bad', node: i });
    else n.queue = n.queue.filter((m, k) => (k === 0 && n.sending) || !(m.bad && m.origin === i));
  }
  watch(on: boolean) {
    this.guard = on;
    this.nodes.forEach((_, i) => this.free(i));
    this.since = this.now;
  }
  private free(i: number) {
    this.nodes[i].out = 0;
    for (const b of this.bars) if (b.node === i && b.to > this.now) b.to = this.now;
  }
  sail() {
    this.ship = this.now;
  }

  // ---- what it says --------------------------------------------------------
  shut(i: number) {
    return this.guard && this.nodes[i].out > this.now;
  }
  /** Share of readings that arrived, and how long they took, over the last 14 seconds. */
  get figures() {
    const last = this.ends.filter((e) => e.at > this.now - 14), came = last.filter((e) => e.took >= 0);
    return { share: last.length ? came.length / last.length : 1, took: came.length ? came.reduce((s, e) => s + e.took, 0) / came.length : 0 };
  }

  run(to: number) {
    while (this.heap.length && this.heap[0].at <= to) {
      const e = this.pull();
      this.now = e.at;
      this.act(e);
    }
    this.now = to;
    this.waves = this.waves.filter((w) => to - w.start < 2);
    while (this.log.length && this.log[0].start < to - 64) this.log.shift();
    while (this.ends.length && this.ends[0].at < to - 16) this.ends.shift();
    this.bars = this.bars.filter((b) => b.to > to - 64);
    if (this.ship !== null && to - this.ship > CROSSING) this.ship = null;
  }

  // ---- events --------------------------------------------------------------
  private act({ kind, node, message, from }: Entry) {
    const n = this.nodes[node];
    if (kind === 'check') {
      // Near a ship a node has fourteen times as much to report.
      let haste = 1;
      if (this.ship !== null) {
        const [x, z] = shipAt(this.now - this.ship), [a, b] = PLACES[node];
        if (Math.hypot(x - a, z - b) < 3.2) haste = 14;
      }
      n.due -= 0.2 * haste;
      if (n.due <= 0) {
        n.due = EVERY * (0.75 + 0.5 * this.r());
        this.put(node, { origin: node, born: this.now, bad: false });
      }
      this.plan({ at: this.now + 0.2, kind: 'check', node });
    } else if (kind === 'bad') {
      if (!n.flood) return;
      if (n.queue.length < 3) this.put(node, { origin: node, born: this.now, bad: true });
      this.plan({ at: this.now + BURST, kind: 'bad', node });
    } else if (kind === 'sent') {
      n.queue.shift();
      n.sending = false;
      if (n.queue.length) this.send(node);
    } else if (message && from !== undefined) this.hear(node, from, message);
  }
  private put(i: number, m: Message) {
    const n = this.nodes[i];
    if (n.queue.length >= ROOM) return this.end(m, -1);
    n.queue.push(m);
    if (!n.sending) this.send(i);
  }
  private send(i: number) {
    const n = this.nodes[i], m = n.queue[0], own = m.bad && m.origin === i, long = own ? BURST : SEND;
    n.sending = true;
    this.waves.push({ from: i, to: NEXT[i], start: this.now, bad: m.bad });
    this.log.push({ node: i, start: this.now, long, bad: m.bad });
    this.plan({ at: this.now + long, kind: 'sent', node: i });
    this.plan({ at: this.now + SPAN[i] / SOUND, kind: 'arrive', node: NEXT[i], message: m, from: i });
  }
  private hear(i: number, from: number, m: Message) {
    const s = this.nodes[from];
    if (m.origin === from) {
      // Everyone counts what a neighbour makes itself, not what it passes on.
      s.seen.push(this.now);
      while (s.seen[0] < this.now - WATCH) s.seen.shift();
      if (this.guard && s.out <= this.now && s.seen.length > this.limit) {
        s.out = this.now + SHUT;
        s.seen = [];
        this.bars.push({ node: from, from: this.now, to: s.out, mistake: !s.flood });
        if (s.flood) this.news({ kind: 'caught', node: from, after: this.now - this.since });
        else {
          this.mistakes += 1;
          this.news({ kind: 'mistake', node: from });
        }
      }
      if (this.shut(from)) return this.end(m, -1);
    }
    if (i !== BUOY) return this.put(i, m);
    this.landed = { at: this.now, bad: m.bad };
    this.end(m, this.now - m.born);
  }
  private end(m: Message, took: number) {
    if (!m.bad && !this.nodes[m.origin].flood) this.ends.push({ at: this.now, took });
  }

  // ---- the queue of what comes next ----------------------------------------
  private plan(e: Entry) {
    const h = this.heap;
    let i = h.push(e) - 1;
    while (i) {
      const up = (i - 1) >> 1;
      if (h[up].at <= h[i].at) break;
      [h[up], h[i]] = [h[i], h[up]];
      i = up;
    }
  }
  private pull() {
    const h = this.heap, top = h[0], last = h.pop()!;
    if (!h.length) return top;
    h[0] = last;
    for (let i = 0; ;) {
      const a = 2 * i + 1, b = a + 1;
      let k = i;
      if (a < h.length && h[a].at < h[k].at) k = a;
      if (b < h.length && h[b].at < h[k].at) k = b;
      if (k === i) return top;
      [h[k], h[i]] = [h[i], h[k]];
      i = k;
    }
  }
}
