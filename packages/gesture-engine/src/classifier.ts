import type { Gesture, HandFeatures } from './types';

export interface ClassifierThresholds {
  /** A finger counts as extended above this value. */
  extended: number;
  /** A finger counts as curled below this value. */
  curled: number;
  /** Pinch starts when thumb–index distance (palm sizes) drops below this… */
  pinchEnter: number;
  /** …and ends only when it rises above this (hysteresis prevents flicker). */
  pinchExit: number;
  /** In a pinch the index is bent but not curled into the palm; below this it is a fist. */
  pinchMinIndex: number;
}

export const DEFAULT_THRESHOLDS: ClassifierThresholds = {
  extended: 0.65,
  curled: 0.35,
  pinchEnter: 0.3,
  pinchExit: 0.45,
  pinchMinIndex: 0.15,
};

export interface Classification {
  gesture: Gesture;
  pinching: boolean;
}

/** Rule-based gesture classifier. Order matters: earlier rules win. */
export function classify(
  f: HandFeatures,
  wasPinching = false,
  t: ClassifierThresholds = DEFAULT_THRESHOLDS,
): Classification {
  const pinching = f.pinchDistance < (wasPinching ? t.pinchExit : t.pinchEnter);
  const [index, middle, ring, pinky] = f.fingers;
  const ext = (v: number) => v > t.extended;
  const cur = (v: number) => v < t.curled;

  let gesture: Gesture = 'none';
  // A pinch bends the index finger, so test it before fist; a fully curled index means a fist.
  if (pinching && index > t.pinchMinIndex) gesture = 'pinch';
  else if (cur(index) && cur(middle) && cur(ring) && cur(pinky)) gesture = 'fist';
  else if (ext(index) && ext(middle) && cur(ring) && cur(pinky)) gesture = 'peace';
  else if (ext(index) && cur(middle) && cur(ring) && cur(pinky)) gesture = 'point';
  else if (ext(index) && ext(middle) && ext(ring) && ext(pinky)) gesture = 'open';

  return { gesture, pinching };
}
