import type { Gesture, GestureState, Vec3 } from '@palmorrery/gesture-engine';
import type { ScreenPoint } from '../tracking/coverMap';

/** What the controller is allowed to do to the scene. Keeps it testable without WebGL. */
export interface SceneActions {
  setExplodeTarget(value: number): void;
  rotateBy(dYaw: number, dTilt: number): void;
  readonly cameraDistance: number;
  setCameraDistance(distance: number): void;
  /** Part under a screen point, or null. */
  partAt(x: number, y: number): string | null;
  select(id: string | null): void;
  /** Pull a part out towards the camera at a screen point (call again to move it). */
  pullOut(id: string, x: number, y: number): void;
  release(): void;
  nextModel(): void;
}

export type CursorMode = 'hidden' | 'point' | 'pinch';

export interface CursorState {
  mode: CursorMode;
  x: number;
  y: number;
}

export interface ControllerTuning {
  /** Openness range mapped to exploded view 0→1. */
  opennessRange: [number, number];
  /** Ignore hand tilt below this angle (radians). */
  rollDeadzone: number;
  /** Spin speed per radian of tilt beyond the deadzone (rad/s). */
  rollSpeed: number;
}

export const DEFAULT_TUNING: ControllerTuning = {
  opennessRange: [0.3, 0.9],
  rollDeadzone: 0.3,
  rollSpeed: 1.6,
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Maps gesture state to scene actions.
 *
 * - open hand: openness drives the exploded view; tilting it spins the model
 * - fist: assemble (explode → 0)
 * - point: select the part under the index fingertip
 * - pinch: grab the part under the pinch and pull it out; it follows the pinch until released
 * - peace: next model
 * - two hands: zoom
 */
export class GestureController {
  private prevGesture: Gesture = 'none';
  private grabbed: string | null = null;
  private zoomAnchor: { handDistance: number; cameraDistance: number } | null = null;
  /** Camera distance this controller last set, to notice zooms made some other way. */
  private lastZoom: number | null = null;

  constructor(
    private readonly scene: SceneActions,
    private readonly tuning: ControllerTuning = DEFAULT_TUNING,
  ) {}

  update(state: GestureState | null, dt: number, toScreen: (p: Vec3) => ScreenPoint): CursorState {
    const t = this.tuning;
    const hand = state?.primary;
    if (!state || !hand) {
      this.endGrab();
      this.prevGesture = 'none';
      this.zoomAnchor = null;
      this.lastZoom = null;
      return { mode: 'hidden', x: 0, y: 0 };
    }

    // Two hands: zoom. Moving the hands apart brings the camera closer.
    if (state.twoHandDistance !== null) {
      this.endGrab();
      const current = this.scene.cameraDistance;
      // Start from the current zoom, and start again if the wheel or buttons changed it,
      // so two-hand zoom builds on the user's zoom instead of snapping it back.
      const changedElsewhere =
        this.lastZoom !== null && Math.abs(current - this.lastZoom) > this.lastZoom * 0.01;
      if (!this.zoomAnchor || changedElsewhere) {
        this.zoomAnchor = { handDistance: state.twoHandDistance, cameraDistance: current };
      }
      const ratio = this.zoomAnchor.handDistance / Math.max(state.twoHandDistance, 1e-3);
      this.scene.setCameraDistance(this.zoomAnchor.cameraDistance * ratio);
      this.lastZoom = this.scene.cameraDistance;
      this.prevGesture = hand.gesture;
      return { mode: 'hidden', x: 0, y: 0 };
    }
    this.zoomAnchor = null;
    this.lastZoom = null;

    const gesture = hand.gesture;
    const started = gesture !== this.prevGesture;
    let cursor: CursorState = { mode: 'hidden', x: 0, y: 0 };

    if (gesture !== 'pinch') this.endGrab();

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
      case 'point': {
        const p = toScreen(hand.indexTip);
        cursor = { mode: 'point', ...p };
        const id = this.scene.partAt(p.x, p.y);
        if (id) this.scene.select(id);
        break;
      }
      case 'pinch': {
        const p = toScreen(hand.pinchPoint);
        cursor = { mode: 'pinch', ...p };
        if (started) {
          const id = this.scene.partAt(p.x, p.y);
          if (id) this.grabbed = id;
        }
        if (this.grabbed) this.scene.pullOut(this.grabbed, p.x, p.y);
        break;
      }
      case 'peace':
        if (started) this.scene.nextModel();
        break;
    }

    this.prevGesture = gesture;
    return cursor;
  }

  private endGrab(): void {
    if (!this.grabbed) return;
    this.grabbed = null;
    this.scene.release();
  }
}
