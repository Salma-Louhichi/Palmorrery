import type { Gesture } from './types';

/**
 * Debounces gestures: a new gesture is only reported after it has been seen continuously for `holdMs`.
 * Stops single-frame misclassifications from triggering actions.
 */
export class GestureStabilizer {
  private stable: Gesture = 'none';
  private candidate: Gesture = 'none';
  private since = 0;

  constructor(
    private readonly holdMs = 120,
    private readonly holdOverrides: Partial<Record<Gesture, number>> = {},
  ) {}

  update(raw: Gesture, timeMs: number): Gesture {
    if (raw !== this.candidate) {
      this.candidate = raw;
      this.since = timeMs;
    }
    const hold = this.holdOverrides[this.candidate] ?? this.holdMs;
    if (this.candidate !== this.stable && timeMs - this.since >= hold) {
      this.stable = this.candidate;
    }
    return this.stable;
  }

  get current(): Gesture {
    return this.stable;
  }
}
