// A poster is drawn as printing plates, not as colours: one canvas holds up to three of
// them, in red, green and blue. The inks and the paper come later, so the plates can be
// pulled apart, shifted against each other and printed at any size.
import { TAU } from '../../scene/math';

/** A sheet is 500 × 700. */
export const W = 500, H = 700;

export interface Ink {
  name: string;
  color: string;
  /** 1 covers what lies below, 0 lets it shine through. */
  cover: number;
}
export interface Poster {
  id: string;
  paper: string;
  inks: Ink[];
  /** Keeps moving on its own while it hangs in front. */
  alive?: boolean;
  /** Things that must arrive before it can be drawn. */
  load?(): Promise<void>;
  /** `v` is what the reader sets, 0–1; `t` the time in seconds. */
  draw(p: Plates, v: number, t: number): void;
}

const CHANNEL = ['#f00', '#0f0', '#00f'];
const DISPLAY = '"Anybody", "Arial Black", Arial, sans-serif', MONO = '"Martian Mono", ui-monospace, monospace';

/** Canvas text does not wait for a font, so ask for it first. */
export const fonts = () => Promise.all([`900 ultra-expanded 60px ${DISPLAY}`, `800 expanded 20px ${DISPLAY}`, `600 10px ${MONO}`].map((f) => document.fonts.load(f, 'Qz 10,336').catch(() => []))).then(() => undefined);

export class Plates {
  constructor(readonly g: CanvasRenderingContext2D) {}

  /** A clean sheet, `width` pixels wide. */
  begin(width: number) {
    const { g } = this;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000';
    g.fillRect(0, 0, g.canvas.width, g.canvas.height);
    g.setTransform(width / W, 0, 0, width / W, 0, 0);
    g.lineCap = 'butt';
    g.lineJoin = 'miter';
    g.setLineDash([]);
  }
  /** What is drawn next lies on this plate. */
  on(plate: number) {
    const { g } = this;
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = g.strokeStyle = CHANNEL[plate];
    return g;
  }
  /** What is drawn next is cut out of these plates. */
  off(...plates: number[]) {
    const { g } = this;
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = g.strokeStyle = `rgb(${[0, 1, 2].map((i) => (plates.includes(i) ? 0 : 255)).join()})`;
    return g;
  }

  /** A word that fills a box exactly. `y` is its foot. */
  word(text: string, x: number, y: number, width: number, height: number, stroke = 0) {
    const { g } = this;
    g.font = `900 ultra-expanded 100px ${DISPLAY}`;
    const m = g.measureText(text), w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, h = m.actualBoundingBoxAscent;
    g.save();
    g.translate(x, y);
    g.scale(width / w, height / h);
    if (stroke) {
      g.lineWidth = (stroke * 2 * w) / width;
      g.lineJoin = 'round';
      g.strokeText(text, m.actualBoundingBoxLeft, 0);
    } else g.fillText(text, m.actualBoundingBoxLeft, 0);
    g.restore();
  }
  /** A line in the display face. */
  line(text: string, x: number, y: number, size: number, align: CanvasTextAlign = 'left', weight = 800) {
    const { g } = this;
    g.font = `${weight} expanded ${size}px ${DISPLAY}`;
    g.textAlign = align;
    g.fillText(text, x, y);
    g.textAlign = 'left';
  }
  /** Small print. */
  note(text: string, x: number, y: number, align: CanvasTextAlign = 'left', size = 9.5) {
    const { g } = this;
    g.font = `600 ${size}px ${MONO}`;
    g.textAlign = align;
    g.fillText(text, x, y);
    g.textAlign = 'left';
  }
  /** One path from a list of outlines. */
  shape(outlines: readonly (readonly [number, number])[][], close = true) {
    const { g } = this;
    g.beginPath();
    for (const o of outlines) {
      o.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      if (close) g.closePath();
    }
    return g;
  }
  /** Many round dots in one go: x, y, radius. */
  dots(list: readonly (readonly [number, number, number])[]) {
    const { g } = this;
    g.beginPath();
    for (const [x, y, r] of list) {
      if (r <= 0) continue;
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, TAU);
    }
    g.fill();
  }
  /** Marks for cutting the sheet, and a patch of every ink that is on it. */
  trim(plate: number, inks: number, m = 16, l = 12) {
    const g = this.on(plate);
    g.lineWidth = 1.5;
    g.beginPath();
    for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) {
      g.moveTo(x + sx * l, y);
      g.lineTo(x, y);
      g.lineTo(x, y + sy * l);
    }
    g.stroke();
    for (let i = 0; i < inks; i += 1) this.on(i).fillRect(W / 2 - (inks * 11) / 2 + i * 11, H - m - 4.5, 9, 6);
  }
}
