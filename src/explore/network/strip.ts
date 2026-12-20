// The last minute as a strip: one row for each sensor, one tick for each message it
// sent, the newest at the right. Drawn on a 2D canvas.
import { ORDER } from './sim';
import type { Sim } from './sim';

export const SECONDS = 60;
/** Checked against the sheet under the strip for contrast and colour-blind readers. */
export const TONES = { reading: '#3f93c4', false: '#e8553a', shut: '#ffef00' };

export class Strip {
  private g: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private k = 1;
  private hatch: CanvasPattern | null = null;
  private rows = ORDER.map((_, i) => ORDER.indexOf(i));
  /** Room for the numbers on the left. */
  readonly pad = 26;

  constructor(private canvas: HTMLCanvasElement) {
    this.g = canvas.getContext('2d')!;
    new ResizeObserver(() => this.fit()).observe(canvas);
    this.fit();
  }
  private fit() {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width) return;
    this.k = Math.min(2, window.devicePixelRatio || 1);
    this.w = r.width;
    this.h = r.height;
    this.canvas.width = Math.round(r.width * this.k);
    this.canvas.height = Math.round(r.height * this.k);
    const c = document.createElement('canvas'), g = c.getContext('2d')!, s = Math.round(5 * this.k);
    c.width = c.height = s;
    g.strokeStyle = TONES.shut;
    g.lineWidth = 1.1 * this.k;
    g.beginPath();
    for (const o of [-s, 0, s]) g.moveTo(o, s), g.lineTo(o + s, 0);
    g.stroke();
    this.hatch = this.g.createPattern(c, 'repeat');
  }
  /** The sensor whose row is at this height, from the top of the canvas in pixels. */
  at(y: number) {
    const row = Math.floor((y / this.h) * ORDER.length);
    return ORDER[row] ?? -1;
  }

  draw(sim: Sim, hot: number) {
    const { g, w, h, k, pad } = this, row = h / ORDER.length, long = (w - pad) / SECONDS, x = (t: number) => pad + (t - sim.now + SECONDS) * long;
    if (!w) return;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, w, h);
    // Ten seconds to a line. The lines move with the time.
    g.fillStyle = 'rgba(214,232,240,.13)';
    for (let t = Math.ceil((sim.now - SECONDS) / 10) * 10; t < sim.now; t += 10) g.fillRect(x(t), 0, 1, h);
    for (let i = 1; i < ORDER.length; i += 1) g.fillRect(pad, Math.round(i * row), w - pad, 1);
    if (hot >= 0) {
      g.fillStyle = 'rgba(214,232,240,.16)';
      g.fillRect(0, this.rows[hot] * row, w, row);
    }
    if (this.hatch) {
      g.save();
      g.beginPath();
      g.rect(pad, 0, w - pad, h);
      g.clip();
      for (const b of sim.bars) {
        const a = x(b.from), z = x(Math.min(b.to, sim.now)), y = this.rows[b.node] * row;
        g.fillStyle = this.hatch;
        g.globalAlpha = 0.75;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.fillRect(a * k, (y + 1) * k, (z - a) * k, (row - 1) * k);
        g.setTransform(k, 0, 0, k, 0, 0);
        g.globalAlpha = 1;
        g.fillStyle = TONES.shut;
        g.fillRect(a, y + 1, 2, row - 1);
      }
      g.restore();
    }
    const gap = Math.max(1, row * 0.16);
    for (const t of sim.log) {
      const a = Math.max(pad, x(t.start)), b = x(Math.min(sim.now, t.start + t.long));
      if (b <= pad) continue;
      g.fillStyle = t.bad ? TONES.false : TONES.reading;
      // Nobody hears a sensor that is shut out.
      const unheard = sim.bars.some((r) => r.node === t.node && t.start > r.from && t.start < r.to);
      g.globalAlpha = (unheard ? 0.36 : 1) * (hot < 0 || hot === t.node ? 1 : 0.4);
      g.fillRect(a, this.rows[t.node] * row + gap, Math.max(1, b - a - 1), row - gap * 2 + 1);
    }
    g.globalAlpha = 1;
    if (row < 8.8) return;
    g.font = `600 ${Math.min(11, row).toFixed(1)}px "Martian Mono", monospace`;
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    ORDER.forEach((i, r) => {
      g.fillStyle = i === hot ? '#fff' : '#a9bac3';
      g.fillText(String(r + 1), pad - 8, (r + 0.5) * row + 1);
    });
  }
}
