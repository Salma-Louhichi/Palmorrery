/** A 3D point. MediaPipe gives x/y normalized to [0,1] image space (y points down) and z relative depth. */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** 21 hand landmarks in MediaPipe order. */
export type Landmarks = readonly Vec3[];

export type Handedness = 'Left' | 'Right';

/** One detected hand in one video frame. */
export interface HandFrame {
  landmarks: Landmarks;
  handedness: Handedness;
  /** Detection confidence in [0,1], if available. */
  score?: number;
}

export type Gesture = 'none' | 'open' | 'fist' | 'point' | 'pinch' | 'peace';

/** Per-frame, unsmoothed geometric features of one hand. Invariant to hand position, scale and 3D rotation (except `roll`). */
export interface HandFeatures {
  /** Extension of index, middle, ring, pinky in [0,1] (0 = curled, 1 = straight). */
  fingers: readonly [number, number, number, number];
  /** Thumb extension in [0,1]. */
  thumb: number;
  /** Thumb tip to index tip distance, in palm sizes. */
  pinchDistance: number;
  /** Overall hand openness in [0,1]. */
  openness: number;
  /** In-plane tilt in radians. 0 = fingers pointing up; positive = tilted clockwise in the image. */
  roll: number;
  /** Mean of wrist and the four finger knuckles, in image coordinates. */
  palmCenter: Vec3;
  /** Index fingertip, in image coordinates. */
  indexTip: Vec3;
  /** Midpoint between thumb tip and index tip, in image coordinates (where a pinch "grabs"). */
  pinchPoint: Vec3;
  /** Wrist to middle knuckle distance, in image units. */
  palmSize: number;
}

/** Stable, smoothed state of one tracked hand. */
export interface HandState {
  handedness: Handedness;
  /** Debounced gesture (what the app should act on). */
  gesture: Gesture;
  /** Gesture classified from this frame only (useful for debugging). */
  rawGesture: Gesture;
  openness: number;
  roll: number;
  pinchDistance: number;
  pinching: boolean;
  palmCenter: Vec3;
  indexTip: Vec3;
  pinchPoint: Vec3;
  features: HandFeatures;
}

export interface GestureState {
  timestamp: number;
  hands: HandState[];
  /** The hand the app should follow. Sticky: stays the same hand while it is visible. */
  primary: HandState | null;
  /** Smoothed 2D distance between both palms (image units) when two hands are visible, else null. */
  twoHandDistance: number | null;
}
