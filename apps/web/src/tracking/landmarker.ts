import {
  FilesetResolver,
  HandLandmarker,
  type HandLandmarkerResult,
} from '@mediapipe/tasks-vision';
import type { HandFrame, Handedness } from '@palmorrery/gesture-engine';

export type Delegate = 'GPU' | 'CPU';

/** MediaPipe's HandLandmarker on the GPU, or the CPU if WebGL isn't available here. */
export async function createLandmarker(
  wasmBase: string,
  modelUrl: string,
): Promise<{ landmarker: HandLandmarker; delegate: Delegate }> {
  const vision = await FilesetResolver.forVisionTasks(wasmBase);
  const make = (delegate: Delegate) =>
    HandLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: modelUrl, delegate },
      runningMode: 'VIDEO',
      numHands: 2,
      minHandDetectionConfidence: 0.6,
      minHandPresenceConfidence: 0.6,
      minTrackingConfidence: 0.5,
    });
  try {
    return { landmarker: await make('GPU'), delegate: 'GPU' };
  } catch (gpuErr) {
    console.warn('GPU delegate unavailable, falling back to CPU', gpuErr);
    return { landmarker: await make('CPU'), delegate: 'CPU' };
  }
}

/** MediaPipe's result as the gesture engine's hand frames. */
export function toHands(result: HandLandmarkerResult): HandFrame[] {
  return result.landmarks.map((landmarks, i) => {
    const category = result.handedness[i]?.[0];
    const handedness: Handedness = category?.categoryName === 'Left' ? 'Left' : 'Right';
    return { landmarks, handedness, score: category?.score ?? 0 };
  });
}
