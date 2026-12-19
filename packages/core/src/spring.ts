export interface SpringOptions {
  /** Higher is faster. */
  stiffness?: number;
  /** Higher settles sooner; `2 * Math.sqrt(stiffness)` never overshoots. */
  damping?: number;
}

const MAX_STEP = 1 / 240;
/** After a long pause the spring resumes instead of jumping to the end. */
const MAX_DELTA = 0.064;

/** A damped spring that moves the same way at 60 and 120 Hz. */
export class Spring {
  target: number;
  velocity = 0;
  stiffness: number;
  damping: number;

  constructor(public value = 0, { stiffness = 220, damping = 26 }: SpringOptions = {}) {
    this.target = value;
    this.stiffness = stiffness;
    this.damping = damping;
  }

  /** Advances by `dt` seconds. Returns true while still moving. */
  step(dt: number, restDistance = 0.001): boolean {
    const total = Math.min(Math.max(dt, 0), MAX_DELTA);
    const steps = Math.max(1, Math.ceil(total / MAX_STEP));
    const h = total / steps;
    for (let i = 0; i < steps; i++) {
      this.velocity += ((this.target - this.value) * this.stiffness - this.velocity * this.damping) * h;
      this.value += this.velocity * h;
    }
    if (Math.abs(this.target - this.value) < restDistance && Math.abs(this.velocity) < restDistance * 20) {
      this.snap(this.target);
      return false;
    }
    return true;
  }

  snap(value: number): void {
    this.value = this.target = value;
    this.velocity = 0;
  }
}
