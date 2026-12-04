import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type { HandFrame, Handedness } from '@palmorrery/gesture-engine';

const asset = (path: string) =>
  new URL(`${import.meta.env.BASE_URL}mediapipe/${path}`, location.href).href;

export class CameraError extends Error {
  override name = 'CameraError';
}

/** Explains getUserMedia failures in plain language. */
function describeCameraError(err: unknown): string {
  if (!window.isSecureContext) return 'The camera needs a secure page (https or localhost).';
  const name = err instanceof DOMException ? err.name : '';
  switch (name) {
    case 'NotAllowedError':
      return 'Camera access was blocked. Allow it in the address bar, or use the mouse instead.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No camera was found on this device.';
    case 'NotReadableError':
      return 'The camera is being used by another app. Close it and try again.';
    default:
      return 'The camera could not be started.';
  }
}

/**
 * Wraps the webcam and MediaPipe's HandLandmarker.
 * `detect()` is cheap to call every animation frame: it only runs inference when the video has a new frame.
 */
export class HandTracker {
  /** Duration of the last inference, in ms. */
  inferenceMs = 0;
  private lastVideoTime = -1;

  private constructor(
    readonly video: HTMLVideoElement,
    private readonly landmarker: HandLandmarker,
    readonly delegate: 'GPU' | 'CPU',
  ) {}

  static async create(video: HTMLVideoElement): Promise<HandTracker> {
    if (!navigator.mediaDevices?.getUserMedia) throw new CameraError(describeCameraError(null));

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
    } catch (err) {
      throw new CameraError(describeCameraError(err));
    }
    video.srcObject = stream;
    await video.play();

    const vision = await FilesetResolver.forVisionTasks(asset('wasm'));
    const make = (delegate: 'GPU' | 'CPU') =>
      HandLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: asset('hand_landmarker.task'), delegate },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.6,
        minHandPresenceConfidence: 0.6,
        minTrackingConfidence: 0.5,
      });

    try {
      return new HandTracker(video, await make('GPU'), 'GPU');
    } catch (gpuErr) {
      console.warn('GPU delegate unavailable, falling back to CPU', gpuErr);
      return new HandTracker(video, await make('CPU'), 'CPU');
    }
  }

  /** Returns detected hands for a new video frame, or null if there is no new frame yet. */
  detect(nowMs: number): HandFrame[] | null {
    const { video } = this;
    if (video.readyState < 2 || video.currentTime === this.lastVideoTime) return null;
    this.lastVideoTime = video.currentTime;

    const start = performance.now();
    const result = this.landmarker.detectForVideo(video, nowMs);
    this.inferenceMs = performance.now() - start;

    return result.landmarks.map((landmarks, i) => {
      const category = result.handedness[i]?.[0];
      const handedness: Handedness = category?.categoryName === 'Left' ? 'Left' : 'Right';
      return { landmarks, handedness, score: category?.score ?? 0 };
    });
  }

  stop(): void {
    const stream = this.video.srcObject;
    if (stream instanceof MediaStream) stream.getTracks().forEach((t) => t.stop());
    this.landmarker.close();
  }
}
