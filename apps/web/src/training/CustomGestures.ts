import {
  handVector,
  KnnClassifier,
  type HandFrame,
  type Prediction,
} from '@palmorrery/gesture-engine';
import { GestureFirer, type ActionId, type SavedTraining } from './Trainer';

interface Classifier {
  predictVector(v: Float32Array): Prediction;
}

/**
 * Runs the visitor's learned gestures on every new camera frame and reports the action to
 * do when one is held. TensorFlow is loaded only if the saved model is the neural network.
 */
export class CustomGestures {
  private classifier: Classifier | null = null;
  private actions = new Map<string, ActionId>();
  private readonly firer = new GestureFirer();
  /** The latest prediction, for the trainer's live preview. */
  last: Prediction | null = null;

  get active(): boolean {
    return this.classifier !== null;
  }

  async use(training: SavedTraining | null): Promise<void> {
    this.firer.reset();
    this.last = null;
    const model = training?.model;
    if (!training || !model) {
      this.classifier = null;
      return;
    }
    this.actions = new Map(training.classes.map((c) => [c.label, c.action]));
    if (model.kind === 'knn') {
      this.classifier = KnnClassifier.load(model);
    } else {
      const { MlpClassifier, pickBackend } = await import('./mlp');
      await pickBackend();
      this.classifier = MlpClassifier.load(model);
    }
  }

  /** The action to run now, if a learned gesture has just been held long enough. */
  update(hands: readonly HandFrame[] | null, now: number): ActionId | null {
    if (!this.classifier || !hands) return null;
    const hand = hands[0];
    this.last = hand
      ? this.classifier.predictVector(handVector(hand.landmarks, hand.handedness))
      : null;
    const fired = this.firer.update(this.last, now);
    return fired ? (this.actions.get(fired) ?? null) : null;
  }
}
