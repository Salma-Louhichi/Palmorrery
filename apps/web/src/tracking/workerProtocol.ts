import type { HandFrame } from '@palmorrery/gesture-engine';
import type { Delegate } from './landmarker';

/** Messages between the page and the hand-tracking worker. */
export type ToWorker =
  | { type: 'init'; wasmBase: string; modelUrl: string }
  | { type: 'frame'; id: number; bitmap: ImageBitmap; timestamp: number };

export type FromWorker =
  | { type: 'ready'; delegate: Delegate }
  | { type: 'hands'; id: number; hands: HandFrame[]; inferenceMs: number }
  | { type: 'error'; message: string };
