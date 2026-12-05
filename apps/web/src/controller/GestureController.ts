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
  /** Run time at this many days per second (negative = backwards), or null to stop. */
  scrubTime(daysPerSecond: number | null): void;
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
  /** A fist must turn this far (radians) from where it started before time moves. */
  twistDeadzone: number;
  /** Turn (radians) at which time runs at full speed. */
  twistFull: number;
  /** Time speed at full turn, days per second. It starts at 1 day/s past the deadzone. */
  twistMaxDaysPerSecond: number;
}

export const DEFAULT_TUNING: ControllerTuning = {
  opennessRange: [0.3, 0.9],
  rollDeadzone: 0.3,
  rollSpeed: 1.6,
  // A still fist rolls by up to 6° and a fist moved around by up to 19° in the recorded
  // sessions, so 25° ignores both.
  twistDeadzone: 25 * (Math.PI / 180),
  twistFull: 90 * (Math.PI / 180),
  twistMaxDaysPerSecond: 3652.5,
};

/**
 * Days per second for a fist turned by `twist` radians from where it started. Clockwise as
 * seen on screen (the mirrored video) goes forward in time. Speed grows exponentially with
 * the turn, from 1 day/s to `twistMaxDaysPerSecond`, so both days and centuries are reachable.
 */
export function twistRate(twist: number, t: ControllerTuning = DEFAULT_TUNING): number {
  const beyond = Math.abs(twist) - t.twistDeadzone;
  if (beyond <= 0) return 0;
  const u = Math.min(1, beyond / (t.twistFull - t.twistDeadzone));
  // The camera image is mirrored on screen, so clockwise on screen is a decreasing roll.
  return -Math.sign(twist) * t.twistMaxDaysPerSecond ** u;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Maps gesture state to scene actions.
 *
 * - open hand: openness drives the exploded view; tilting it spins the model
 * - fist: assemble (explode → 0); turning the fist like a dial moves through time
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
  /** Roll of the fist when it closed: the dial's zero. */
  private fistRoll: number | null = null;
  private scrubbing = false;

  constructor(
    private readonly scene: SceneActions,
    private readonly tuning: ControllerTuning = DEFAULT_TUNING,
  ) {}

  update(state: GestureState | null, dt: number, toScreen: (p: Vec3) => ScreenPoint): CursorState {
    const t = this.tuning;
    const hand = state?.primary;
    if (!state || !hand) {
      this.endGrab();
      this.endScrub();
      this.prevGesture = 'none';
      this.zoomAnchor = null;
      this.lastZoom = null;
      return { mode: 'hidden', x: 0, y: 0 };
    }

    // Two hands: zoom. Moving the hands apart brings the camera closer.
    if (state.twoHandDistance !== null) {
      this.endGrab();
      this.endScrub();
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
    if (gesture !== 'fist') this.endScrub();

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
      case 'fist': {
        this.scene.setExplodeTarget(0);
        if (started || this.fistRoll === null) this.fistRoll = hand.roll;
        const rate = twistRate(hand.roll - this.fistRoll, t);
        if (rate !== 0 || this.scrubbing) this.scene.scrubTime(rate === 0 ? null : rate);
        this.scrubbing = rate !== 0;
        break;
      }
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

  private endScrub(): void {
    this.fistRoll = null;
    if (!this.scrubbing) return;
    this.scrubbing = false;
    this.scene.scrubTime(null);
  }

  private endGrab(): void {
    if (!this.grabbed) return;
    this.grabbed = null;
    this.scene.release();
  }
}
