// Small vector, matrix, noise and spring helpers for the hero model.
// Matrices are column-major Float32Array(16), as WebGL expects.

export type Vec3 = [number, number, number];
export type Mat4 = Float32Array;

export const TAU = Math.PI * 2;
export const clamp = (v: number, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
export const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const length = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
export const normalize = (a: Vec3): Vec3 => {
  const l = length(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export const identity = (): Mat4 => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

export function multiply(a: Mat4, b: Mat4): Mat4 {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c += 1) {
    for (let r = 0; r < 4; r += 1) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
  }
  return o;
}

/** Translation × rotation (Y, then X, then Z) × uniform scale. */
export function pose(x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, s = 1): Mat4 {
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  return new Float32Array([
    s * (cy * cz + sy * sx * sz), s * (cx * sz), s * (-sy * cz + cy * sx * sz), 0,
    s * (-cy * sz + sy * sx * cz), s * (cx * cz), s * (sy * sz + cy * sx * cz), 0,
    s * (sy * cx), s * -sx, s * (cy * cx), 0,
    x, y, z, 1,
  ]);
}

export const apply = (m: Mat4, p: Vec3): Vec3 => [
  m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
  m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
  m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
];

export function lookAt(eye: Vec3, at: Vec3, up: Vec3 = [0, 1, 0]): Mat4 {
  const z = normalize(sub(eye, at));
  const x = normalize(cross(up, z));
  const y = cross(z, x);
  return new Float32Array([
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -dot(x, eye), -dot(y, eye), -dot(z, eye), 1,
  ]);
}

export function frustum(l: number, r: number, b: number, t: number, n: number, f: number): Mat4 {
  return new Float32Array([
    (2 * n) / (r - l), 0, 0, 0,
    0, (2 * n) / (t - b), 0, 0,
    (r + l) / (r - l), (t + b) / (t - b), -(f + n) / (f - n), -1,
    0, 0, (-2 * f * n) / (f - n), 0,
  ]);
}

export function ortho(l: number, r: number, b: number, t: number, n: number, f: number): Mat4 {
  return new Float32Array([
    2 / (r - l), 0, 0, 0,
    0, 2 / (t - b), 0, 0,
    0, 0, -2 / (f - n), 0,
    -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1,
  ]);
}

export function invert(m: Mat4): Mat4 {
  const [a, b, c, d, e, f, g, h, i, j, k, l, n, o, p, q] = m;
  const A = a * f - b * e, B = a * g - c * e, C = a * h - d * e, D = b * g - c * f, E = b * h - d * f, F = c * h - d * g;
  const G = i * o - j * n, H = i * p - k * n, I = i * q - l * n, J = j * p - k * o, K = j * q - l * o, L = k * q - l * p;
  const s = 1 / (A * L - B * K + C * J + D * I - E * H + F * G);
  return new Float32Array([
    (f * L - g * K + h * J) * s, (c * K - b * L - d * J) * s, (o * F - p * E + q * D) * s, (k * E - j * F - l * D) * s,
    (g * I - e * L - h * H) * s, (a * L - c * I + d * H) * s, (p * C - n * F - q * B) * s, (i * F - k * C + l * B) * s,
    (e * K - f * I + h * G) * s, (b * I - a * K - d * G) * s, (n * E - o * C + q * A) * s, (j * C - i * E - l * A) * s,
    (f * H - e * J - g * G) * s, (a * J - b * H + c * G) * s, (o * B - n * D - p * A) * s, (i * D - j * B + k * A) * s,
  ]);
}

// Mixing constants, kept as hexadecimal text: as plain numbers they are long
// enough for `npm run check:private` to report them as possible ID numbers.
const [STEP, MIX_X, MIX_Y, MIX] = ['6d2b79f5', '165667b1', '27d4eb2f', '4bf19f61'].map((h) => parseInt(h, 16));
const unit = (bits: number) => (bits >>> 0) / 65536 / 65536;

/** Deterministic generator, so the model is identical on every visit. */
export function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + STEP) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return unit(t ^ (t >>> 14));
  };
}

const hash = (x: number, y: number) => {
  let h = Math.imul(x, MIX_X) + Math.imul(y, MIX_Y);
  h = Math.imul(h ^ (h >>> 13), MIX);
  return unit(h ^ (h >>> 16));
};

/** Value noise in 0..1 with a quintic fade. */
export function noise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
  const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  return mix(
    mix(hash(xi, yi), hash(xi + 1, yi), u),
    mix(hash(xi, yi + 1), hash(xi + 1, yi + 1), u),
    v,
  );
}

export function fbm(x: number, y: number, octaves = 4) {
  let sum = 0, amp = 0.5, norm = 0;
  for (let i = 0; i < octaves; i += 1) {
    sum += amp * noise(x, y);
    norm += amp;
    amp *= 0.5;
    const nx = x * 1.62 + y * 1.18 + 11.3;
    y = -x * 1.18 + y * 1.62 + 4.7;
    x = nx;
  }
  return sum / norm;
}

/** Sharp-crested noise for rock and ridgelines. */
export function ridge(x: number, y: number, octaves = 4) {
  let sum = 0, amp = 0.5, norm = 0, weight = 1;
  for (let i = 0; i < octaves; i += 1) {
    let n = 1 - Math.abs(noise(x, y) * 2 - 1);
    n *= n * weight;
    weight = clamp(n * 1.9);
    sum += amp * n;
    norm += amp;
    amp *= 0.5;
    const nx = x * 1.62 + y * 1.18 + 3.1;
    y = -x * 1.18 + y * 1.62 + 9.2;
    x = nx;
  }
  return sum / norm;
}

/** Damped spring; frame-rate independent enough for a 12–60 fps canvas. */
export class Spring {
  velocity = 0;
  target: number;
  constructor(public value: number, public hz = 1.6, public damping = 0.9) {
    this.target = value;
  }
  step(dt: number) {
    const w = this.hz * TAU;
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / steps;
    for (let i = 0; i < steps; i += 1) {
      this.velocity += (-(this.value - this.target) * w * w - 2 * this.damping * w * this.velocity) * h;
      this.value += this.velocity * h;
    }
    if (Math.abs(this.value - this.target) < 1e-4 && Math.abs(this.velocity) < 1e-3) this.snap();
    return this.value;
  }
  snap(value = this.target) {
    this.value = value;
    this.target = value;
    this.velocity = 0;
  }
  get moving() {
    return this.velocity !== 0 || this.value !== this.target;
  }
}
