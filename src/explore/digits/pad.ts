// The square to draw in. It keeps strokes, not pixels: the picture that is compared is
// made from them, and a key can have a digit written stroke by stroke.
import { pageSignal } from '../../lib/page';
import type { Dot } from './strokes';

export class Pad {
  strokes: Dot[][] = [];
  private pen = -1;
  private run = 0;
  private tip: Dot | null = null;

  /** `change` hears every new point; `down` is true while the pen is on the paper. */
  constructor(private canvas: HTMLCanvasElement, private change: (strokes: Dot[][], down: boolean) => void) {
    const signal = pageSignal(canvas), sized = new ResizeObserver(() => this.draw());
    sized.observe(canvas);
    // Both go with the page (src/lib/page.ts).
    document.documentElement.addEventListener('themechange', () => this.draw(), { signal });
    signal.addEventListener('abort', () => sized.disconnect(), { once: true });
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || this.pen >= 0) return;
      e.preventDefault();
      this.stop();
      this.pen = e.pointerId;
      canvas.setPointerCapture(e.pointerId);
      this.strokes = [...this.strokes, [this.at(e)]];
      this.tell(true);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.pen) return;
      const line = this.strokes[this.strokes.length - 1], before = line.length;
      for (const p of e.getCoalescedEvents?.() ?? [e]) {
        const q = this.at(p), [x, y] = line[line.length - 1];
        if (Math.hypot(q[0] - x, q[1] - y) > 0.012) line.push(q);
      }
      if (line.length > before) this.tell(true);
    });
    const up = (e: PointerEvent) => {
      if (e.pointerId !== this.pen) return;
      this.pen = -1;
      this.tell(false);
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    this.draw();
  }
  private at(e: PointerEvent): Dot {
    const r = this.canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  }
  private tell(down: boolean) {
    this.draw();
    this.change(this.strokes, down);
  }
  private stop() {
    cancelAnimationFrame(this.run);
    this.run = 0;
    this.tip = null;
  }
  clear() {
    this.stop();
    this.strokes = [];
    this.tell(false);
  }
  /** Put strokes on the paper, at once or the way a hand would. */
  write(strokes: Dot[][], seconds = 0) {
    this.stop();
    if (!seconds) {
      this.strokes = strokes;
      this.tell(false);
      return;
    }
    const all = strokes.reduce((n, s) => n + s.length, 0), from = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - from) / 1000 / seconds);
      let left = Math.max(2, Math.ceil((t * t * (3 - 2 * t)) * all));
      this.strokes = [];
      for (const s of strokes) {
        if (left <= 0) break;
        this.strokes.push(s.slice(0, left));
        left -= s.length;
      }
      const line = this.strokes[this.strokes.length - 1];
      this.tip = t < 1 ? line[line.length - 1] : null;
      this.run = t < 1 ? requestAnimationFrame(step) : 0;
      this.tell(t < 1);
    };
    this.run = requestAnimationFrame(step);
  }
  draw() {
    const { canvas, strokes } = this, c = canvas.getContext('2d')!, side = Math.round(canvas.clientWidth * Math.min(3, window.devicePixelRatio || 1)), style = getComputedStyle(canvas);
    if (!side) return;
    if (canvas.width !== side || canvas.height !== side) canvas.width = canvas.height = side;
    c.setTransform(side, 0, 0, side, 0, 0);
    c.clearRect(0, 0, 1, 1);
    c.lineWidth = 0.062;
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = style.color;
    for (const line of strokes) {
      c.beginPath();
      c.moveTo(line[0][0], line[0][1]);
      if (line.length === 1) c.lineTo(line[0][0] + 1e-4, line[0][1]);
      for (let i = 1; i < line.length - 1; i += 1) c.quadraticCurveTo(line[i][0], line[i][1], (line[i][0] + line[i + 1][0]) / 2, (line[i][1] + line[i + 1][1]) / 2);
      if (line.length > 1) c.lineTo(line[line.length - 1][0], line[line.length - 1][1]);
      c.stroke();
    }
    if (!this.tip) return;
    c.beginPath();
    c.arc(this.tip[0], this.tip[1], 0.052, 0, 7);
    c.fillStyle = style.getPropertyValue('--signal');
    c.fill();
    c.lineWidth = 0.012;
    c.stroke();
  }
}

/** Strokes on their 10 × 14 field, put in the middle of the square. */
export const onPaper = (strokes: Dot[][]): Dot[][] => strokes.map((line) => line.map(([x, y]): Dot => [0.5 + (x - 5) * 0.052, 0.5 + (y - 7) * 0.052]));
