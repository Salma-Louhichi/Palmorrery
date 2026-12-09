import type { HandFrame, KnnModel, Prediction, Sample } from '@palmorrery/gesture-engine';
import { flatten } from '@palmorrery/gesture-engine';
import type { MlpModel } from './mlp';

/** What a learned gesture can do. */
export const ACTIONS = {
  'next-model': 'Next model',
  'previous-model': 'Previous model',
  'play-pause': 'Play or pause time',
  now: 'Back to today',
  labels: 'Show or hide labels',
  tour: 'Start or stop the tour',
  'reset-view': 'Reset the view',
  recitation: 'Recitation on or off',
} as const;
export type ActionId = keyof typeof ACTIONS;

export const isAction = (v: unknown): v is ActionId => typeof v === 'string' && v in ACTIONS;

/** The class for "my hand is doing something else", recorded like any other. */
export const NONE = 'none';

export interface GestureClass {
  label: string;
  action: ActionId;
}

export interface SavedTraining {
  version: 1;
  classes: GestureClass[];
  samples: Sample[];
  model: KnnModel | MlpModel | null;
}

/**
 * Records one gesture's examples: "get ready" for `readyMs`, then every frame with a hand for
 * `durationMs` (about 90 samples at 30 frames a second).
 */
export class Capture {
  readonly samples: Sample[] = [];
  private readonly start: number;

  constructor(
    readonly label: string,
    now: number,
    readonly readyMs = 1500,
    readonly durationMs = 3000,
  ) {
    this.start = now;
  }

  /** Adds the primary hand if recording; returns where the capture is. */
  update(
    hands: readonly HandFrame[] | null,
    now: number,
  ): { phase: 'ready' | 'recording' | 'done'; remainingMs: number } {
    const t = now - this.start;
    if (t < this.readyMs) return { phase: 'ready', remainingMs: this.readyMs - t };
    if (t >= this.readyMs + this.durationMs) return { phase: 'done', remainingMs: 0 };
    const hand = hands?.[0];
    if (hand) {
      this.samples.push({
        label: this.label,
        handedness: hand.handedness,
        landmarks: flatten(hand.landmarks),
      });
    }
    return { phase: 'recording', remainingMs: this.readyMs + this.durationMs - t };
  }
}

/**
 * Turns per-frame predictions into actions: a learned gesture fires once it has been seen
 * with enough confidence for `holdMs`, and only again after the hand has done something else.
 */
export class GestureFirer {
  private candidate: string | null = null;
  private since = 0;
  private fired: string | null = null;

  constructor(
    readonly holdMs = 400,
    readonly minConfidence = 0.75,
  ) {}

  update(p: Prediction | null, now: number): string | null {
    const label = p && p.label !== NONE && p.confidence >= this.minConfidence ? p.label : null;
    if (label !== this.candidate) {
      this.candidate = label;
      this.since = now;
      if (label !== this.fired) this.fired = null;
      return null;
    }
    if (label && label !== this.fired && now - this.since >= this.holdMs) {
      this.fired = label;
      return label;
    }
    return null;
  }

  reset(): void {
    this.candidate = null;
    this.fired = null;
  }
}

/** Checks a saved training (from storage or an imported file). */
export function parseTraining(json: unknown): SavedTraining {
  const t = json as Partial<SavedTraining> | null;
  if (!t || t.version !== 1) throw new Error('Not a Palmorrery gesture file');
  if (!Array.isArray(t.classes) || !Array.isArray(t.samples)) throw new Error('Missing gestures');
  for (const c of t.classes) {
    if (typeof c?.label !== 'string' || !isAction(c.action)) throw new Error('Bad gesture entry');
  }
  for (const s of t.samples) {
    if (typeof s?.label !== 'string' || s.landmarks?.length !== 63) {
      throw new Error('Bad sample');
    }
  }
  return {
    version: 1,
    classes: t.classes,
    samples: t.samples,
    model: t.model && (t.model.kind === 'knn' || t.model.kind === 'mlp') ? t.model : null,
  };
}
