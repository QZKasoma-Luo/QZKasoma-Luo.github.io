// Seven blades, the same seven that give a point out of focus its corners. They shut
// over one place and open on the next.
import { TAU, clamp, mix } from '../../scene/math';

const N = 7, STEP = TAU / N, GROW = 1 / Math.cos(STEP / 2);

export class Iris {
  /** Middle of the opening, in pixels of the stage. */
  middle: [number, number] = [0, 0];
  private at = 1;
  private turn = 0;
  private pen: CanvasRenderingContext2D;

  constructor(private canvas: HTMLCanvasElement) {
    this.pen = canvas.getContext('2d')!;
    canvas.hidden = true;
  }

  /** Move the blades to 1 (open) or 0 (shut). Resolves when they are there, or when they are sent elsewhere. */
  to(goal: number, ms: number): Promise<void> {
    const mine = ++this.turn, from = this.at, start = performance.now();
    this.canvas.hidden = false;
    return new Promise((done) => {
      const step = (now: number) => {
        if (mine !== this.turn) return done();
        const t = ms > 0 ? clamp((now - start) / ms) : 1;
        this.at = mix(from, goal, goal > from ? 1 - (1 - t) ** 3 : t * t * (3 - 2 * t));
        this.draw();
        if (t < 1) return void requestAnimationFrame(step);
        this.canvas.hidden = goal >= 1;
        done();
      };
      step(start);
    });
  }
  get shut() {
    return this.at < 0.004;
  }

  draw() {
    const { canvas, pen, at, middle: [x, y] } = this, w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) [canvas.width, canvas.height] = [Math.round(w * dpr), Math.round(h * dpr)];
    const far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)), hole = at * far * 1.02, phi = 0.34 + (1 - at) * 1.15, long = far * 3;
    const corner = (i: number) => [x + Math.cos(phi + (i + 0.5) * STEP) * hole * GROW, y + Math.sin(phi + (i + 0.5) * STEP) * hole * GROW];
    pen.setTransform(dpr, 0, 0, dpr, 0, 0);
    pen.clearRect(0, 0, w, h);
    pen.lineWidth = 1;
    for (let i = 0; i < N; i += 1) {
      const a = phi + i * STEP, b = a + STEP, [px, py] = corner(i - 1), [qx, qy] = corner(i), nx = Math.cos(a), ny = Math.sin(a);
      // A blade lies outside its own edge and inside the next one's, so each lies on its neighbour.
      pen.beginPath();
      pen.moveTo(px, py);
      pen.lineTo(qx, qy);
      pen.lineTo(qx + Math.sin(b) * long, qy - Math.cos(b) * long);
      pen.lineTo(px + ny * long, py - nx * long);
      pen.closePath();
      const lit = 17 + 7 * Math.cos(a + 2.2), g = pen.createLinearGradient(px, py, px + nx * far * 0.55, py + ny * far * 0.55);
      g.addColorStop(0, `hsl(206 16% ${lit + 5}%)`);
      g.addColorStop(0.05, `hsl(206 16% ${lit * 0.72}%)`);
      g.addColorStop(1, `hsl(206 18% ${lit * 0.42}%)`);
      pen.fillStyle = g;
      pen.fill();
      pen.beginPath();
      pen.moveTo(px + ny * long, py - nx * long);
      pen.lineTo(qx, qy);
      pen.strokeStyle = 'rgb(226 240 250 / 0.2)';
      pen.stroke();
    }
  }
}
