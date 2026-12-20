// From the way something moves now to rest at another place, with the least jerk. The next
// leg may cut in at any moment: it takes over place, speed and push, so nothing ever jumps.
export class Leg {
  speed = 0;
  /** Acceleration. What leans with the motion reads it. */
  push = 0;
  goal: number;
  private t = 0;
  private long = 0;
  private c = [0, 0, 0, 0, 0, 0];
  constructor(public value: number) {
    this.goal = value;
  }
  go(goal: number, seconds: number) {
    const T = Math.max(0.05, seconds), h = goal - this.value, v = this.speed * T, a = this.push * T * T;
    this.goal = goal;
    this.t = 0;
    this.long = T;
    this.c = [this.value, v, a / 2, 10 * h - 6 * v - 1.5 * a, -15 * h + 8 * v + 1.5 * a, 6 * h - 3 * v - 0.5 * a];
  }
  step(dt: number) {
    if (!this.moving) return;
    this.t = Math.min(this.long, this.t + dt);
    if (this.t >= this.long) return this.rest(this.goal);
    const [a, b, c, d, e, f] = this.c, T = this.long, u = this.t / T;
    this.value = a + u * (b + u * (c + u * (d + u * (e + u * f))));
    this.speed = (b + u * (2 * c + u * (3 * d + u * (4 * e + u * 5 * f)))) / T;
    this.push = (2 * c + u * (6 * d + u * (12 * e + u * 20 * f))) / (T * T);
  }
  rest(value = this.goal) {
    this.value = this.goal = value;
    this.speed = this.push = this.t = this.long = 0;
  }
  get moving() {
    return this.t < this.long;
  }
  /** Seconds to go. */
  get left() {
    return this.long - this.t;
  }
}
