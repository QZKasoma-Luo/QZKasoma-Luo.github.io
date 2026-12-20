import { mix, smooth } from '../../scene/math';
import type { Vec3 } from '../../scene/math';

const hash = (i: number) => { const v = Math.sin(i * 127.1 + 3.7) * 43.7585; return v - Math.floor(v); };

/** Where a placing head is: it picks at the front and sets down on the board. */
export function hand(q: number, seed: number): Vec3 {
  const idle: Vec3 = [-0.62, 0.3, -0.34], n = 5;
  if (q < 0) return idle;
  const put = (i: number): Vec3 => (i < 0 ? idle : [(hash(i * 3 + seed * 41) - 0.5) * 0.56, 0.06, (hash(i * 5 + seed * 17 + 2) - 0.5) * 0.4]), pick = (i: number): Vec3 => [-0.66 + 0.17 * Math.floor(hash(i * 7 + seed * 29) * 9), 0.1, 0.56];
  const to = (a: Vec3, b: Vec3, t: number): Vec3 => { const s = smooth(0, 1, t); return [mix(a[0], b[0], s), mix(a[1], b[1], smooth(0.7, 1, t)) * smooth(0.7, 1, t) + mix(a[1], 0.3, smooth(0, 0.3, t)) * (1 - smooth(0.7, 1, t)), mix(a[2], b[2], s)]; };
  const c = q * (n + 0.5), i = Math.floor(c), t = c - i;
  if (i >= n) return to(put(n - 1), idle, t * 2);
  return t < 0.48 ? to(put(i - 1), pick(i), t / 0.48) : to(pick(i), put(i), (t - 0.48) / 0.52);
}
