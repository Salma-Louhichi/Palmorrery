import type { Vec3 } from './types';

export interface OneEuroOptions {
  /** Minimum cutoff frequency (Hz). Lower = smoother when still, but more lag. */
  minCutoff: number;
  /** Speed coefficient. Higher = less lag during fast movement. */
  beta: number;
  /** Cutoff for the derivative (Hz). */
  dCutoff: number;
}

const DEFAULTS: OneEuroOptions = { minCutoff: 1.0, beta: 0.3, dCutoff: 1.0 };

const alpha = (cutoff: number, dt: number): number => {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
};

/**
 * One Euro filter (Casiez, Roussel & Vogel, CHI 2012): an adaptive low-pass filter.
 * Smooths heavily when the signal is slow (removes jitter) and lightly when it is fast (removes lag).
 */
export class OneEuroFilter {
  private readonly opts: OneEuroOptions;
  private x: number | null = null;
  private dx = 0;
  private lastT: number | null = null;

  constructor(options: Partial<OneEuroOptions> = {}) {
    this.opts = { ...DEFAULTS, ...options };
  }

  /** @param t timestamp in seconds */
  filter(value: number, t: number): number {
    if (this.x === null || this.lastT === null) {
      this.x = value;
      this.lastT = t;
      return value;
    }
    // Ignore out-of-order or duplicate timestamps.
    if (t <= this.lastT) return this.x;
    const dt = t - this.lastT;
    this.lastT = t;
    const rawDx = (value - this.x) / dt;
    this.dx += alpha(this.opts.dCutoff, dt) * (rawDx - this.dx);
    const cutoff = this.opts.minCutoff + this.opts.beta * Math.abs(this.dx);
    this.x += alpha(cutoff, dt) * (value - this.x);
    return this.x;
  }

  reset(): void {
    this.x = null;
    this.lastT = null;
    this.dx = 0;
  }
}

export class OneEuroFilterVec3 {
  private readonly fx: OneEuroFilter;
  private readonly fy: OneEuroFilter;
  private readonly fz: OneEuroFilter;

  constructor(options: Partial<OneEuroOptions> = {}) {
    this.fx = new OneEuroFilter(options);
    this.fy = new OneEuroFilter(options);
    this.fz = new OneEuroFilter(options);
  }

  filter(v: Vec3, t: number): Vec3 {
    return { x: this.fx.filter(v.x, t), y: this.fy.filter(v.y, t), z: this.fz.filter(v.z, t) };
  }
}
