/**
 * Hand tracking off the main thread. The page sends one camera frame at a time as an
 * ImageBitmap (transferred, not copied) and gets the hands back; the render loop never
 * waits for the model.
 */
import type { HandLandmarker } from '@mediapipe/tasks-vision';
import { createLandmarker, toHands } from './landmarker';
import type { ToWorker, FromWorker } from './workerProtocol';

// Typed by hand: the "webworker" lib would retype every global in the app's DOM code.
declare const self: {
  postMessage(message: FromWorker): void;
  onmessage: ((e: MessageEvent<ToWorker>) => void) | null;
  import?: (url: string) => Promise<void>;
};

// Dev server only (production runs this as a classic worker, where importScripts works and
// this is never called): module workers have no importScripts, so MediaPipe tries
// `self.import`. The glue is a classic script that defines a global, so run it as one.
self.import = async (url: string) => {
  const code = await (await fetch(url)).text();
  (0, eval)(code);
};

let landmarker: HandLandmarker | null = null;
const post = (msg: FromWorker) => self.postMessage(msg);

self.onmessage = async (e: MessageEvent<ToWorker>) => {
  const msg = e.data;
  if (msg.type === 'init') {
    try {
      const made = await createLandmarker(msg.wasmBase, msg.modelUrl);
      landmarker = made.landmarker;
      post({ type: 'ready', delegate: made.delegate });
    } catch (err) {
      post({ type: 'error', message: err instanceof Error ? err.message : String(err) });
    }
    return;
  }
  if (msg.type === 'frame') {
    const { bitmap } = msg;
    try {
      if (!landmarker) throw new Error('Hand tracking is not ready');
      const start = performance.now();
      const result = landmarker.detectForVideo(bitmap, msg.timestamp);
      const inferenceMs = performance.now() - start;
      post({ type: 'hands', id: msg.id, hands: toHands(result), inferenceMs });
    } catch (err) {
      post({ type: 'error', message: err instanceof Error ? err.message : String(err) });
    } finally {
      bitmap.close();
    }
  }
};
