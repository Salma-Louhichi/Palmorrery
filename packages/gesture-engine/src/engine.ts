import { classify, DEFAULT_THRESHOLDS, type ClassifierThresholds } from './classifier';
import { extractFeatures } from './features';
import { OneEuroFilter, OneEuroFilterVec3, type OneEuroOptions } from './filters';
import { GestureStabilizer } from './stabilizer';
import type { Gesture, GestureState, HandFrame, HandState, Handedness } from './types';
import { distance2D } from './vec';

export interface GestureEngineOptions {
  thresholds: ClassifierThresholds;
  /** How long a gesture must be held before it is reported (ms). */
  holdMs: number;
  /** Per-gesture hold overrides (e.g. make `fist` need a longer hold). */
  holdOverrides: Partial<Record<Gesture, number>>;
  /** Forget a hand (and its filters) after it has been missing this long (ms). */
  lostTimeoutMs: number;
  /** Smoothing for scalar values (openness, roll, pinch). */
  scalarFilter: Partial<OneEuroOptions>;
  /** Smoothing for positions (palm centre, index tip). */
  positionFilter: Partial<OneEuroOptions>;
}

export const DEFAULT_ENGINE_OPTIONS: GestureEngineOptions = {
  thresholds: DEFAULT_THRESHOLDS,
  holdMs: 120,
  holdOverrides: {},
  lostTimeoutMs: 400,
  scalarFilter: { minCutoff: 1.0, beta: 0.3 },
  positionFilter: { minCutoff: 1.2, beta: 0.8 },
};

class HandTracker {
  readonly stabilizer: GestureStabilizer;
  readonly openness: OneEuroFilter;
  readonly roll: OneEuroFilter;
  readonly pinch: OneEuroFilter;
  readonly palm: OneEuroFilterVec3;
  readonly tip: OneEuroFilterVec3;
  readonly pinchPoint: OneEuroFilterVec3;
  pinching = false;
  lastSeen = 0;

  constructor(o: GestureEngineOptions) {
    this.stabilizer = new GestureStabilizer(o.holdMs, o.holdOverrides);
    this.openness = new OneEuroFilter(o.scalarFilter);
    this.roll = new OneEuroFilter(o.scalarFilter);
    this.pinch = new OneEuroFilter(o.scalarFilter);
    this.palm = new OneEuroFilterVec3(o.positionFilter);
    this.tip = new OneEuroFilterVec3(o.positionFilter);
    this.pinchPoint = new OneEuroFilterVec3(o.positionFilter);
  }
}

/**
 * Turns a stream of raw hand landmarks into stable, smoothed gesture state.
 *
 * ```ts
 * const engine = new GestureEngine();
 * const state = engine.update(handFrames, performance.now());
 * if (state.primary?.gesture === 'fist') assemble();
 * ```
 */
export class GestureEngine {
  private readonly options: GestureEngineOptions;
  private readonly trackers = new Map<Handedness, HandTracker>();
  private primaryHand: Handedness | null = null;
  private readonly twoHand = new OneEuroFilter({ minCutoff: 1.0, beta: 0.5 });
  private hadTwoHands = false;

  constructor(options: Partial<GestureEngineOptions> = {}) {
    this.options = { ...DEFAULT_ENGINE_OPTIONS, ...options };
  }

  /**
   * @param frames hands detected in this video frame (any order, at most one per handedness is used)
   * @param timeMs monotonic timestamp in milliseconds
   */
  update(frames: readonly HandFrame[], timeMs: number): GestureState {
    const t = timeMs / 1000;
    const hands: HandState[] = [];
    const seen = new Set<Handedness>();

    for (const frame of frames) {
      if (seen.has(frame.handedness)) continue;
      seen.add(frame.handedness);

      let tracker = this.trackers.get(frame.handedness);
      if (!tracker) {
        tracker = new HandTracker(this.options);
        this.trackers.set(frame.handedness, tracker);
      }
      tracker.lastSeen = timeMs;

      const features = extractFeatures(frame.landmarks);
      const { gesture: rawGesture, pinching } = classify(
        features,
        tracker.pinching,
        this.options.thresholds,
      );
      tracker.pinching = pinching;

      hands.push({
        handedness: frame.handedness,
        rawGesture,
        gesture: tracker.stabilizer.update(rawGesture, timeMs),
        openness: tracker.openness.filter(features.openness, t),
        roll: tracker.roll.filter(features.roll, t),
        pinchDistance: tracker.pinch.filter(features.pinchDistance, t),
        pinching,
        palmCenter: tracker.palm.filter(features.palmCenter, t),
        indexTip: tracker.tip.filter(features.indexTip, t),
        pinchPoint: tracker.pinchPoint.filter(features.pinchPoint, t),
        features,
      });
    }

    for (const [handedness, tracker] of this.trackers) {
      if (timeMs - tracker.lastSeen > this.options.lostTimeoutMs) this.trackers.delete(handedness);
    }

    if (!this.primaryHand || !seen.has(this.primaryHand)) {
      this.primaryHand = hands[0]?.handedness ?? null;
    }
    const primary = hands.find((h) => h.handedness === this.primaryHand) ?? null;

    let twoHandDistance: number | null = null;
    const [a, b] = hands;
    if (a && b) {
      if (!this.hadTwoHands) this.twoHand.reset();
      twoHandDistance = this.twoHand.filter(distance2D(a.palmCenter, b.palmCenter), t);
      this.hadTwoHands = true;
    } else {
      this.hadTwoHands = false;
    }

    return { timestamp: timeMs, hands, primary, twoHandDistance };
  }

  reset(): void {
    this.trackers.clear();
    this.primaryHand = null;
    this.hadTwoHands = false;
  }
}
