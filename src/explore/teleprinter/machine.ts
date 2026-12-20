// The machine as a clockwork: a row of beats waits, and every 150 milliseconds one of them
// is punched and printed. Nothing here knows how it looks.
import { clamp, mix, smooth } from '../../scene/math';
import { PAGES } from '../pages';
import { CR, LF, SIGNS, Typist, plain } from './code';
import type { Beat } from './code';

/** 50 baud, seven and a half units for every sign: the speed of telex. */
export const BEAT = 0.15;
export const WIDTH = 36;
/** Lines the sheet keeps, and rows the tape keeps. Both are rings. */
export const LINES = 32, ROWS = 512;

export interface Mark {
  sign: string;
  column: number;
  /** 0–1: how hard the type hit. */
  force: number;
  /** A character written under its number, so many columns wide. */
  wide?: number;
}
const hash = (i: number) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };

/** What the sheet shows before anything new comes in: whose machine it is, what else there is to see, and the old test of a line. The digits in it are the top row of keys, among the figures. */
const half = Math.ceil(PAGES.length / 2), entry = (i: number) => (PAGES[i] ? `${String(i + 1).padStart(2, '0')} ${PAGES[i].name.toUpperCase()}` : '');
export const FIRST = ['QZKASOMA-LUO.GITHUB.IO', 'VICTORIA, BC', '', ...Array.from({ length: half }, (_, i) => `${entry(i).padEnd(WIDTH / 2)}${entry(i + half)}`), '', 'RYRYRYRYRYRYRYRYRYRYRYRYRYRYRYRYRYRY', 'THE QUICK BROWN FOX JUMPS OVER THE', `LAZY DOG ${Array.from('QWERTYUIOP', (c) => SIGNS[SIGNS.indexOf(c) + 32]).join('')}`, ''];

export class Machine {
  /** Beats done since the beginning: the tape has moved on by as many rows. */
  count = 0;
  line = 0;
  column = 0;
  readonly marks: Mark[][] = Array.from({ length: LINES }, () => []);
  /** Patterns on the tape, and 32 more for a row that was punched among the figures. */
  readonly tape = new Uint8Array(ROWS);
  /** Rings that changed since somebody looked last. */
  readonly fresh = new Set<number>();
  /** When each of the 32 keys went down last. */
  readonly keys = new Float64Array(32).fill(-9);
  last: Beat | null = null;
  private queue: Beat[] = [];
  private typist = new Typist(WIDTH);
  private clock = 0;
  private next = 0;
  /** Where the carriage and the sheet were before the last beat. */
  private from = { column: 0, line: 0, at: -9 };
  onBeat: ((b: Beat) => void) | null = null;

  constructor() {
    // Older tape carries the same test: R and Y are each other's opposite.
    this.tape.forEach((_, i) => { this.tape[i] = i % 2 ? 21 : 10; });
    for (const text of FIRST) {
      for (const c of text.trimEnd()) this.typist.sign(c, this.queue);
      this.typist.turn(this.queue);
    }
    while (this.queue.length) this.step(-9);
    this.last = null;
    this.keys.fill(-9);
  }

  get busy() {
    return this.queue.length > 0;
  }
  get waiting() {
    return this.queue.length;
  }
  /** The last beat still moves something: a key on its way up, the carriage on its way home. */
  get settling() {
    return this.clock - this.from.at < 0.35;
  }
  get time() {
    return this.clock;
  }

  private ring(line: number) {
    return ((line % LINES) + LINES) % LINES;
  }
  private step(at: number) {
    const b = this.queue.shift()!, row = this.ring(this.line);
    this.from = { column: this.column, line: this.line, at };
    this.tape[this.count % ROWS] = b.code | (b.figure ? 32 : 0);
    this.count += 1;
    this.keys[b.code] = at;
    if (b.sign) {
      this.marks[row].push({ sign: b.sign, column: this.column, force: hash(this.count) });
      this.fresh.add(row);
    }
    if (b.means) {
      const below = this.ring(this.line + 1);
      this.marks[below].push({ sign: b.means, column: this.column - 3, force: 1, wide: 4 });
      this.fresh.add(below);
    }
    if (b.code === CR) this.column = 0;
    else if (b.code === LF) {
      this.line += 1;
      // The line after this one has to be blank already: a character may be written under a number.
      const ahead = this.ring(this.line + 2);
      this.marks[ahead].length = 0;
      this.fresh.add(ahead);
    } else if (b.sign || b.code === 4) this.column += 1;
    this.last = b;
    if (at >= 0) this.onBeat?.(b);
  }

  /** Let it run up to this second. */
  run(to: number) {
    if (this.queue.length && this.next < this.clock) this.next = this.clock;
    while (this.queue.length && this.next <= to) {
      this.step(this.next);
      this.next += BEAT;
    }
    this.clock = to;
  }
  /** Print everything that waits at once. Of the noise only the last beat is left. */
  finish() {
    const { onBeat } = this, busy = this.busy;
    this.onBeat = null;
    while (this.queue.length) this.step(this.clock - 1);
    this.onBeat = onBeat;
    if (busy) onBeat?.(this.last!);
  }

  /** Drop what waits. The beats already made stay, so the typist has to look where the carriage is. */
  private settle() {
    this.queue = [];
    this.typist.column = this.column;
    this.typist.figure = this.last ? (this.last.code === 27 ? true : this.last.code === 31 ? false : this.last.figure) : this.typist.figure;
  }
  /** Print these lines, in place of whatever was still to come. */
  send(lines: string[], book?: (c: string) => string | undefined) {
    this.settle();
    const t = this.typist;
    if (this.column) t.turn(this.queue);
    t.turn(this.queue);
    for (const text of lines) {
      t.write(plain(text), this.queue, book);
      t.turn(this.queue);
    }
    t.bell(this.queue);
  }
  /** Signs from somebody's keyboard join the row. */
  type(text: string, book?: (c: string) => string | undefined) {
    for (const c of text) {
      if (c === '\n') this.typist.turn(this.queue);
      else if (/\s/.test(c)) this.typist.sign(' ', this.queue);
      else for (const s of plain(c)) this.typist.stroke(s, this.queue, book);
    }
  }

  // ---- how far each part has come, for whoever draws it ------------------
  /** Rows the tape has moved: a quick pull at the start of every beat. */
  get pull() {
    return this.count - 1 + smooth(0, 0.55, (this.clock - this.from.at) / BEAT);
  }
  /** Lines the sheet has moved. */
  get feed() {
    return mix(this.from.line, this.line, smooth(0, 0.8, (this.clock - this.from.at) / BEAT));
  }
  /** Where the carriage is, in columns. It flies back over the whole way within two beats. */
  get carriage() {
    const { from, column, clock } = this;
    return column < from.column || this.back ? this.home(clock) : mix(from.column, column, smooth(0.45, 1, (clock - from.at) / BEAT));
  }
  private back: { from: number; at: number } | null = null;
  private home(clock: number) {
    if (this.column < this.from.column) this.back = { from: this.from.column, at: this.from.at };
    const b = this.back!, t = clamp((clock - b.at) / (BEAT * 1.9));
    if (t >= 1) this.back = null;
    return mix(b.from, this.column, t * t * (3 - 2 * t));
  }
  /** 0–1: the type is against the paper. */
  get strike() {
    const t = (this.clock - this.from.at) / BEAT;
    return this.last?.sign && t >= 0 && t < 0.5 ? Math.sin(Math.PI * t * 2) : 0;
  }
  /** 0–1: how far down a key is. */
  key(code: number) {
    const t = (this.clock - this.keys[code]) / 0.16;
    return t < 0 || t > 1 ? 0 : t < 0.3 ? smooth(0, 0.3, t) : 1 - smooth(0.3, 1, t);
  }
}
