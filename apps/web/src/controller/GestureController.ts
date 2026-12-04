import type { Gesture, GestureState } from '@palmorrery/gesture-engine';

/** What the controller is allowed to do to the scene. Keeps it testable without WebGL. */
export interface SceneActions {
  setExplodeTarget(value: number): void;
  rotateBy(dYaw: number, dTilt: number): void;
  readonly cameraDistance: number;
  setCameraDistance(distance: number): void;
  nearestOnScreen(x: number, y: number, maxPx: number): string | null;
  select(id: string | null): void;
  togglePlay(): void;
}

export interface Viewport {
  width: number;
  height: number;
}

export interface CursorState {
  visible: boolean;
  x: number;
  y: number;
  pinching: boolean;
}

export interface ControllerTuning {
  /** Openness range mapped to orbit spread 0→1. */
  opennessRange: [number, number];
  /** Ignore hand tilt below this angle (radians). */
  rollDeadzone: number;
  /** Spin speed per radian of tilt beyond the deadzone (rad/s). */
  rollSpeed: number;
  /** Rotation per unit of normalized hand movement while pinching. */
  dragYaw: number;
  dragTilt: number;
  /** Cursor gain around the image centre (hands rarely reach the frame edges). */
  cursorGain: number;
  /** How close (px) the fingertip must be to a body to select it. */
  pointRadiusPx: number;
}

export const DEFAULT_TUNING: ControllerTuning = {
  opennessRange: [0.3, 0.9],
  rollDeadzone: 0.3,
  rollSpeed: 1.6,
  dragYaw: 5,
  dragTilt: 3,
  cursorGain: 1.5,
  pointRadiusPx: 90,
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Maps gesture state to scene actions.
 * The camera image is not mirrored, so x is flipped to match what the user sees.
 */
export class GestureController {
  private prevGesture: Gesture = 'none';
  private pinchAnchor: { x: number; y: number } | null = null;
  private zoomAnchor: { handDistance: number; cameraDistance: number } | null = null;

  constructor(
    private readonly scene: SceneActions,
    private readonly tuning: ControllerTuning = DEFAULT_TUNING,
  ) {}

  update(state: GestureState | null, dt: number, viewport: Viewport): CursorState {
    const t = this.tuning;
    const hand = state?.primary;
    if (!state || !hand) {
      this.prevGesture = 'none';
      this.pinchAnchor = null;
      this.zoomAnchor = null;
      return { visible: false, x: 0, y: 0, pinching: false };
    }

    const mirrorX = (x: number) => 1 - x;
    const gain = (v: number) => clamp(0.5 + (v - 0.5) * t.cursorGain, 0, 1);
    const cursor: CursorState = {
      visible: true,
      x: gain(mirrorX(hand.indexTip.x)) * viewport.width,
      y: gain(hand.indexTip.y) * viewport.height,
      pinching: hand.gesture === 'pinch',
    };

    // Two hands: zoom. Hands apart = closer camera.
    if (state.twoHandDistance !== null) {
      if (!this.zoomAnchor) {
        this.zoomAnchor = {
          handDistance: state.twoHandDistance,
          cameraDistance: this.scene.cameraDistance,
        };
      }
      const ratio = this.zoomAnchor.handDistance / Math.max(state.twoHandDistance, 1e-3);
      this.scene.setCameraDistance(this.zoomAnchor.cameraDistance * ratio);
      this.prevGesture = hand.gesture;
      this.pinchAnchor = null;
      return { ...cursor, visible: false };
    }
    this.zoomAnchor = null;

    const gesture = hand.gesture;
    if (gesture !== 'pinch') this.pinchAnchor = null;

    switch (gesture) {
      case 'open':
      case 'none': {
        const [lo, hi] = t.opennessRange;
        this.scene.setExplodeTarget(clamp((hand.openness - lo) / (hi - lo), 0, 1));
        if (gesture === 'open' && Math.abs(hand.roll) > t.rollDeadzone) {
          const beyond = hand.roll - Math.sign(hand.roll) * t.rollDeadzone;
          this.scene.rotateBy(beyond * t.rollSpeed * dt, 0);
        }
        break;
      }
      case 'fist':
        this.scene.setExplodeTarget(0);
        break;
      case 'pinch': {
        const p = { x: mirrorX(hand.palmCenter.x), y: hand.palmCenter.y };
        if (this.pinchAnchor) {
          this.scene.rotateBy(
            (p.x - this.pinchAnchor.x) * t.dragYaw,
            (p.y - this.pinchAnchor.y) * t.dragTilt,
          );
        }
        this.pinchAnchor = p;
        break;
      }
      case 'point': {
        const id = this.scene.nearestOnScreen(cursor.x, cursor.y, t.pointRadiusPx);
        if (id) this.scene.select(id);
        break;
      }
      case 'peace':
        if (this.prevGesture !== 'peace') this.scene.togglePlay();
        break;
    }

    this.prevGesture = gesture;
    return cursor;
  }
}
