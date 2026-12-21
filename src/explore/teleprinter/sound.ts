// The noise of the machine, made from scratch: a click and a knock for every sign, a whirr
// when the carriage goes home, a ratchet for the sheet, a bell.
import { BELL, CR, LF, SPACE } from './code';
import type { Beat } from './code';

export class Clatter {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private hiss!: AudioBuffer;
  private on = false;

  /** The page is gone: so is its speaker. */
  close() {
    this.on = false;
    void this.ctx?.close();
    this.ctx = null;
  }
  /** A browser only lets a page make noise after a key was pressed, so this is called from one. */
  set(on: boolean) {
    this.on = on;
    if (on && !this.ctx) {
      const ctx = (this.ctx = new AudioContext()), n = Math.round(ctx.sampleRate * 0.3), hiss = (this.hiss = ctx.createBuffer(1, n, ctx.sampleRate)), data = hiss.getChannelData(0);
      for (let i = 0; i < n; i += 1) data[i] = Math.random() * 2 - 1;
      this.out = ctx.createGain();
      this.out.gain.value = 0.55;
      this.out.connect(ctx.destination);
    }
    if (on) void this.ctx?.resume();
    else void this.ctx?.suspend();
  }
  private noise(at: number, long: number, pitch: number, to: number, q: number, loud: number) {
    const ctx = this.ctx!, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.hiss;
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(pitch, at);
    f.frequency.exponentialRampToValueAtTime(to, at + long);
    g.gain.setValueAtTime(loud, at);
    g.gain.exponentialRampToValueAtTime(0.0006, at + long);
    s.connect(f).connect(g).connect(this.out);
    s.start(at, Math.random() * 0.1, long);
  }
  private tone(at: number, long: number, pitch: number, to: number, loud: number) {
    const ctx = this.ctx!, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(pitch, at);
    o.frequency.exponentialRampToValueAtTime(to, at + long);
    g.gain.setValueAtTime(loud, at);
    g.gain.exponentialRampToValueAtTime(0.0006, at + long);
    o.connect(g).connect(this.out);
    o.start(at);
    o.stop(at + long);
  }
  beat({ code, figure, sign }: Beat) {
    const { ctx } = this;
    if (!ctx || !this.on || ctx.state !== 'running') return;
    const at = ctx.currentTime + 0.005, off = 0.92 + Math.random() * 0.16;
    // The punch works for every sign, printed or not.
    this.noise(at, 0.022, 3400 * off, 2400, 1.4, 0.22);
    this.tone(at, 0.045, 150 * off, 74, 0.2);
    if (sign) this.noise(at + 0.018, 0.034, 1650 * off, 1100, 1.1, 0.46);
    else if (code === CR) this.noise(at, 0.24, 520, 1500, 2.2, 0.2);
    else if (code === LF) for (const d of [0, 0.03, 0.06]) this.noise(at + d, 0.016, 2300, 1900, 3, 0.24);
    else if (code === SPACE) this.noise(at + 0.018, 0.02, 900, 700, 1.2, 0.2);
    if (code === BELL && figure) for (const [pitch, loud, long] of [[2093, 0.2, 1.5], [3340, 0.1, 1], [5230, 0.045, 0.6]]) this.tone(at + 0.03, long, pitch, pitch * 0.999, loud);
  }
}
