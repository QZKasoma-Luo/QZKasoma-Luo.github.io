// What the sign over the line shows, dot by dot. No words, so it reads the same in
// every language: the product, a light for running or standing, and a number.
import { SIGN } from './model';
import type { Line } from './plan';

/** Seven rows of five dots. */
const DRAWN = {
  0: '01110 10001 10011 10101 11001 10001 01110',
  1: '00100 01100 00100 00100 00100 00100 01110',
  2: '01110 10001 00001 00010 00100 01000 11111',
  3: '11111 00010 00100 00010 00001 10001 01110',
  4: '00010 00110 01010 10010 11111 00010 00010',
  5: '11111 10000 11110 00001 00001 10001 01110',
  6: '00110 01000 10000 11110 10001 10001 01110',
  7: '11111 00001 00010 00100 01000 01000 01000',
  8: '01110 10001 10001 01110 10001 10001 01110',
  9: '01110 10001 10001 01111 00001 00010 01100',
  A: '01110 10001 10001 11111 10001 10001 10001',
  B: '11110 10001 10001 11110 10001 10001 11110',
  '-': '00000 00000 00000 11111 00000 00000 00000',
};
const GLYPHS: Record<string, string> = Object.fromEntries(Object.entries(DRAWN).map(([c, rows]) => [c, rows.replaceAll(' ', '')]));
type Tone = [number, number, number];
const AMBER: Tone = [255, 186, 30], RED: Tone = [255, 66, 34], GREEN: Tone = [64, 226, 120], WHITE: Tone = [236, 240, 240];

export class Sign {
  readonly dots = new Uint8Array(SIGN.across * SIGN.up * 4);
  private was = '';

  private put(x: number, y: number, [r, g, b]: Tone, k = 1) {
    if (x < 0 || y < 0 || x >= SIGN.across || y >= SIGN.up) return;
    this.dots.set([r * k, g * k, b * k, 255], 4 * (y * SIGN.across + x));
  }
  private glyph(c: string, x: number, y: number, s: number, tone: Tone) {
    const bits = GLYPHS[c];
    if (bits) for (let j = 0; j < 7 * s; j += 1) for (let i = 0; i < 5 * s; i += 1) if (bits[Math.floor(j / s) * 5 + Math.floor(i / s)] === '1') this.put(x + i, y + j, tone);
  }

  /** Draw the state. Says whether anything changed. */
  draw(line: Line, time: number) {
    const busy = line.busy, standing = line.phase === 'out' || line.phase === 'stop' || line.phase === 'first', beat = Math.floor(time * 10), next = busy && line.phase !== 'first' && Math.floor(time * 2) % 2;
    const kind = next ? 1 - line.kind : line.kind, n = busy ? Math.round(line.minute) : line.made % 10000, now = `${kind}|${busy}|${standing}|${n}|${beat}`;
    if (now === this.was) return false;
    this.was = now;
    this.dots.fill(0);
    for (let i = 3; i < this.dots.length; i += 4) this.dots[i] = 255;
    // The product, cut out of a lit square
    for (let y = 2; y < 30; y += 1) for (let x = 2; x < 26; x += 1) this.put(x, y, busy ? AMBER : WHITE);
    const bits = GLYPHS[kind ? 'B' : 'A'];
    for (let j = 0; j < 21; j += 1) for (let i = 0; i < 15; i += 1) if (bits[Math.floor(j / 3) * 5 + Math.floor(i / 3)] === '1') this.put(7 + i, 6 + j, [0, 0, 0]);
    // Running: arrows that move along. Standing: stripes.
    for (let y = 2; y < 30; y += 1) for (let x = 31; x < 63; x += 1) {
      if (standing) {
        if ((x + y + (beat >> 1)) % 10 < 5) this.put(x, y, RED);
      } else {
        const d = Math.abs(y - 15.5) * 0.62, k = (x - 31 + d - beat) % 12, q = k < 0 ? k + 12 : k;
        if (q < 4.6 && y > 5 && y < 26) this.put(x, y, GREEN, 0.35 + 0.65 * ((x - 31) / 32));
      }
    }
    const text = busy ? (n < 0 ? `-${String(-n).padStart(2, '0')}` : String(n).padStart(3, '0')) : String(n).padStart(4, '0');
    [...text].forEach((c, i) => this.glyph(c, 142 - (text.length - i) * 18, 6, 3, busy ? (n < 0 ? AMBER : RED) : AMBER));
    return true;
  }
}
