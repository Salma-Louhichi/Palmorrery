import type { HandLandmarker, HandLandmarkerResult } from '@mediapipe/tasks-vision';
import type { HandFrame } from '@palmorrery/gesture-engine';
import { t } from '../i18n';
import { RollingStats } from '../perf/Stats';
import type { Delegate } from './landmarker';
import type { FromWorker, ToWorker } from './workerProtocol';

const asset = (path: string) =>
  new URL(`${import.meta.env.BASE_URL}mediapipe/${path}`, location.href).href;

export class CameraError extends Error {
  override name = 'CameraError';
}

/** Where the model runs: a Web Worker (default), or the main thread (`?tracking=main`). */
export type TrackingMode = 'worker' | 'main';

/** Explains getUserMedia failures in plain language. */
function describeCameraError(err: unknown): string {
  if (!window.isSecureContext) return t('The camera needs a secure page (https or localhost).');
  const name = err instanceof DOMException ? err.name : '';
  switch (name) {
    case 'NotAllowedError':
      return t('Camera access was blocked. Allow it in the address bar, or use the mouse instead.');
    case 'NotFoundError':
    case 'OverconstrainedError':
      return t('No camera was found on this device.');
    case 'NotReadableError':
      return t('The camera is being used by another app. Close it and try again.');
    default:
      return t('The camera could not be started.');
  }
}

/** Starts the worker and waits for its model, or rejects so the page can fall back. */
function startWorker(): Promise<{ worker: Worker; delegate: Delegate }> {
  // Production builds the worker as a classic script, so MediaPipe loads its WASM glue with
  // importScripts and the page's Content Security Policy can forbid eval. The dev server only
  // serves ES modules, so there it is a module worker (see the fallback in the worker).
  const worker = import.meta.env.DEV
    ? new Worker(new URL('./tracker.worker.ts', import.meta.url), { type: 'module' })
    : new Worker(new URL('./tracker.worker.ts', import.meta.url));
  return new Promise((resolve, reject) => {
    const fail = (why: unknown) => {
      clearTimeout(timer);
      worker.terminate();
      reject(why instanceof Error ? why : new Error(String(why)));
    };
    const timer = setTimeout(() => fail('Hand-tracking worker timed out'), 30_000);
    worker.onerror = (e) => fail(e.message || 'Hand-tracking worker failed to start');
    worker.onmessage = (e: MessageEvent<FromWorker>) => {
      if (e.data.type === 'ready') {
        clearTimeout(timer);
        resolve({ worker, delegate: e.data.delegate });
      } else if (e.data.type === 'error') fail(e.data.message);
    };
    const init: ToWorker = {
      type: 'init',
      wasmBase: asset('wasm'),
      modelUrl: asset('hand_landmarker.task'),
    };
    worker.postMessage(init);
  });
}

/**
 * The webcam and MediaPipe's HandLandmarker. `detect()` is called every animation frame and
 * never blocks on the model in worker mode: it sends the newest camera frame when the worker
 * is free (older frames are dropped, never queued) and hands back results as they arrive.
 */
export class HandTracker {
  /** Duration of the last inference, in ms. */
  inferenceMs = 0;
  /** Model time per frame, ms. */
  readonly inference = new RollingStats();
  /** Camera capture → hands ready for the scene (the frame that uses them is drawn next), ms. */
  readonly latency = new RollingStats();

  private lastVideoTime = -1;
  /** Capture time (performance.now() clock) of the newest frame the video has shown. */
  private captureTime = 0;
  private nextId = 0;
  private inFlight: { id: number; captured: number } | null = null;
  private ready: { hands: HandFrame[]; captured: number } | null = null;
  private stopped = false;
  /** Called if the camera goes away by itself (unplugged, or permission taken back). */
  onLost: (() => void) | null = null;

  private constructor(
    readonly video: HTMLVideoElement,
    readonly mode: TrackingMode,
    readonly delegate: Delegate,
    private readonly worker: Worker | null,
    private readonly local: {
      landmarker: HandLandmarker;
      toHands: (r: HandLandmarkerResult) => HandFrame[];
    } | null = null,
  ) {
    this.watchFrames();
    const stream = video.srcObject;
    if (stream instanceof MediaStream) {
      // `ended` fires only when the camera stops by itself, not on our own stop().
      for (const t of stream.getTracks())
        t.addEventListener('ended', () => !this.stopped && this.onLost?.());
    }
    worker?.addEventListener('message', (e: MessageEvent<FromWorker>) => this.onWorker(e.data));
  }

  static async create(
    video: HTMLVideoElement,
    mode: TrackingMode = 'worker',
  ): Promise<HandTracker> {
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
    try {
      return await HandTracker.start(video, stream, mode);
    } catch (err) {
      // Never leave the camera (and its light) on when hand tracking could not start.
      stream.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
      throw err;
    }
  }

  private static async start(
    video: HTMLVideoElement,
    stream: MediaStream,
    mode: TrackingMode,
  ): Promise<HandTracker> {
    video.srcObject = stream;
    await video.play();

    if (mode === 'worker' && typeof createImageBitmap === 'function') {
      try {
        const { worker, delegate } = await startWorker();
        return new HandTracker(video, 'worker', delegate, worker);
      } catch (err) {
        console.warn('Worker hand tracking unavailable, using the main thread', err);
      }
    }
    // Loaded only here, so worker mode never puts MediaPipe in the page's own bundle.
    const { createLandmarker, toHands } = await import('./landmarker');
    const { landmarker, delegate } = await createLandmarker(
      asset('wasm'),
      asset('hand_landmarker.task'),
    );
    return new HandTracker(video, 'main', delegate, null, { landmarker, toHands });
  }

  /** Records when each camera frame was captured, where the browser says so. */
  private watchFrames(): void {
    const video = this.video;
    if (!('requestVideoFrameCallback' in video)) return;
    const onFrame: VideoFrameRequestCallback = (now, meta) => {
      // The video element outlives this tracker when the camera is turned off and on again.
      if (this.stopped) return;
      this.captureTime = meta.captureTime ?? now;
      // Send the frame to the worker the moment it arrives, not at the next animation frame.
      this.sendToWorker();
      video.requestVideoFrameCallback(onFrame);
    };
    video.requestVideoFrameCallback(onFrame);
  }

  /** True once per new video frame. */
  private newFrame(): boolean {
    const { video } = this;
    if (video.readyState < 2 || video.currentTime === this.lastVideoTime) return false;
    this.lastVideoTime = video.currentTime;
    return true;
  }

  private captured(): number {
    // Without requestVideoFrameCallback, the best we know is "now".
    return this.captureTime || performance.now();
  }

  /** Returns hands for a new frame, or null if there is nothing new yet. */
  detect(nowMs: number): HandFrame[] | null {
    return this.worker ? this.detectInWorker() : this.detectHere(nowMs);
  }

  private detectHere(nowMs: number): HandFrame[] | null {
    if (!this.local || !this.newFrame()) return null;
    const captured = this.captured();
    const start = performance.now();
    const result = this.local.landmarker.detectForVideo(this.video, nowMs);
    this.inferenceMs = performance.now() - start;
    this.inference.add(this.inferenceMs);
    this.latency.add(performance.now() - captured);
    return this.local.toHands(result);
  }

  /** Sends the newest frame if the worker is free; frames that arrive while it is busy are dropped. */
  private sendToWorker(): void {
    const worker = this.worker;
    if (!worker || this.inFlight || !this.newFrame()) return;
    const job = { id: ++this.nextId, captured: this.captured() };
    this.inFlight = job;
    createImageBitmap(this.video).then(
      (bitmap) => {
        const msg: ToWorker = { type: 'frame', id: job.id, bitmap, timestamp: performance.now() };
        worker.postMessage(msg, [bitmap]);
      },
      () => (this.inFlight = null),
    );
  }

  private detectInWorker(): HandFrame[] | null {
    // Also polled here, for browsers without requestVideoFrameCallback.
    this.sendToWorker();
    const ready = this.ready;
    if (!ready) return null;
    this.ready = null;
    this.latency.add(performance.now() - ready.captured);
    return ready.hands;
  }

  private onWorker(msg: FromWorker): void {
    if (msg.type === 'hands') {
      if (this.inFlight?.id !== msg.id) return;
      this.ready = { hands: msg.hands, captured: this.inFlight.captured };
      this.inFlight = null;
      this.inferenceMs = msg.inferenceMs;
      this.inference.add(msg.inferenceMs);
    } else if (msg.type === 'error') {
      console.warn('Hand tracking:', msg.message);
      this.inFlight = null;
    }
  }

  /** Turns the camera off and frees the model. A new tracker can use the same video after. */
  stop(): void {
    this.stopped = true;
    const stream = this.video.srcObject;
    if (stream instanceof MediaStream) stream.getTracks().forEach((t) => t.stop());
    this.video.srcObject = null;
    this.local?.landmarker.close();
    this.worker?.terminate();
  }
}
