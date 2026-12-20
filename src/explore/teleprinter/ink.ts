// What is printed and lettered: the lines on the sheet, the small signs along the tape,
// the keys and the name plate. Canvas text, because it has to be readable.
import { SIGNS } from './code';
import { WIDTH } from './machine';
import type { Mark } from './machine';
import { PAGE } from './model';

const MONO = '"Martian Mono", ui-monospace, Menlo, monospace', DISPLAY = '"Anybody", "Arial Black", Arial, sans-serif', HAN = '"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
/** Canvas text does not wait for a font, so ask for it first. */
export const fonts = () => Promise.all([`600 30px ${MONO}`, `800 expanded 30px ${DISPLAY}`].map((f) => document.fonts.load(f, 'AZ 09').catch(() => []))).then(() => undefined);

/** A line of print in pixels: the whole width of the sheet, and one line high. */
export const ROW = { w: 1024, h: Math.round((1024 / (2 * PAGE.half)) * PAGE.line) };
const COLUMN = ((2 * PAGE.text) / WIDTH) * (ROW.w / (2 * PAGE.half)), LEFT = (PAGE.half - PAGE.text) * (ROW.w / (2 * PAGE.half));

const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d', { willReadFrequently: false })!;
};

/** Types one line after the other onto the same strip. Red holds the type, green what was written by hand. */
export class Ribbon {
  readonly g = canvas(ROW.w, ROW.h);
  private size: number;

  constructor() {
    this.g.font = `600 100px ${MONO}`;
    this.size = Math.min(37, (100 * COLUMN * 0.97) / this.g.measureText('0').width);
  }
  row(marks: Mark[]) {
    const { g, size } = this, base = ROW.h / 2 + size * 0.365;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.fillStyle = '#000';
    g.fillRect(0, 0, ROW.w, ROW.h);
    g.globalCompositeOperation = 'lighter';
    g.textAlign = 'center';
    for (const { sign, column, force, wide } of marks) {
      if (wide) {
        g.fillStyle = '#0f0';
        g.globalAlpha = 1;
        g.font = `700 ${ROW.h * 0.84}px ${HAN}`;
        g.fillText(sign, LEFT + (column + wide / 2) * COLUMN, ROW.h * 0.79);
        continue;
      }
      g.fillStyle = '#f00';
      g.font = `600 ${size}px ${MONO}`;
      // No stroke hits quite like the one before.
      g.globalAlpha = 0.86 + 0.14 * force;
      g.fillText(sign, LEFT + (column + 0.5) * COLUMN + (force - 0.5) * 0.8, base + (((force * 7) % 1) - 0.5) * 2.2);
    }
    return g.canvas;
  }
}

/** Signs for patterns that print nothing, as they stand on old keyboards. */
const SPECIAL: Record<number, string> = { 2: '≡', 8: '<', 27: '1…', 31: 'A…' };
/**
 * One picture, 1024 square. Upper left: what goes beside every row of the tape, 8 × 8.
 * Upper right: the name plate. Lower half: the tops of the keys by their pattern, 8 × 4.
 */
export function lettering() {
  const g = canvas(1024, 1024);
  g.fillStyle = '#000';
  g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  const text = (s: string, x: number, y: number, font: string, wide = 999) => {
    g.font = font;
    g.fillText(s, x, y, wide);
  };
  for (let i = 0; i < 64; i += 1) {
    const x = (i % 8) * 64 + 32, y = (i >> 3) * 64 + 32, s = SIGNS[i];
    if (s) text(s, x, y + 18, `700 48px ${MONO}`, 40);
  }
  text('ITA 2 · 50 Bd', 768, 60, `800 expanded 50px ${DISPLAY}`, 480);
  for (let i = 0; i < 32; i += 1) {
    const x = (i % 8) * 128 + 64, y = (i >> 3) * 128 + 512 + 64, own = SPECIAL[i], figure = SIGNS[i + 32];
    if (own) text(own, x, y + 22, `700 ${own.length > 1 ? 52 : 76}px ${MONO}`, 112);
    else if (figure) {
      text(SIGNS[i], x + 22, y + 46, `700 66px ${MONO}`);
      text(figure, x - 32, y - 12, `700 46px ${MONO}`);
    } else if (SIGNS[i]) text(SIGNS[i], x, y + 26, `700 72px ${MONO}`);
  }
  return g.canvas;
}
