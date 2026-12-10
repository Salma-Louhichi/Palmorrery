import * as tf from '@tensorflow/tfjs-core';
import '@tensorflow/tfjs-backend-cpu';
import * as tfl from '@tensorflow/tfjs-layers';
import {
  augment,
  FEATURE_SIZE,
  sampleVector,
  seededRandom,
  type Prediction,
  type Sample,
} from '@palmorrery/gesture-engine';

/**
 * A small neural network (multilayer perceptron) for learned gestures, in TensorFlow.js.
 * Loaded only when the trainer opens, so the main page never downloads TensorFlow.
 */

export interface MlpModel {
  kind: 'mlp';
  labels: string[];
  mean: number[];
  std: number[];
  /** Weights of each layer, flattened, with their shapes. */
  weights: Array<{ shape: number[]; values: number[] }>;
}

export interface TrainOptions {
  epochs?: number;
  /** Extra augmented copies of each sample. */
  copies?: number;
  seed?: number;
  onEpoch?: (epoch: number, loss: number) => void;
}

/** `seed` fixes the starting weights and the dropout, so training can be repeated exactly. */
function build(inputs: number, classes: number, seed = 1): tfl.Sequential {
  const init = (n: number) => tfl.initializers.glorotUniform({ seed: seed * 10 + n });
  const model = tfl.sequential({
    layers: [
      tfl.layers.dense({
        inputShape: [inputs],
        units: 64,
        activation: 'relu',
        kernelInitializer: init(1),
      }),
      tfl.layers.dropout({ rate: 0.2, seed }),
      tfl.layers.dense({ units: 32, activation: 'relu', kernelInitializer: init(2) }),
      tfl.layers.dense({ units: classes, activation: 'softmax', kernelInitializer: init(3) }),
    ],
  });
  model.compile({
    optimizer: tf.train.adam(0.005),
    loss: 'categoricalCrossentropy',
    metrics: ['accuracy'],
  });
  return model;
}

/**
 * Runs on the CPU, on purpose. This network is tiny (about 7,500 weights), so on WebGL each
 * prediction is mostly spent uploading the input and reading the answer back: 8.5 ms a frame
 * there, against well under 1 ms in plain JavaScript.
 */
export async function pickBackend(): Promise<string> {
  await tf.setBackend('cpu');
  return 'cpu';
}

export class MlpClassifier {
  private constructor(
    private readonly model: tfl.Sequential,
    readonly labels: readonly string[],
    private readonly mean: number[],
    private readonly std: number[],
  ) {}

  static async train(samples: readonly Sample[], options: TrainOptions = {}) {
    const { epochs = 40, copies = 2, seed = 1, onEpoch } = options;
    if (samples.length === 0) throw new Error('No samples to train on');
    const labels = [...new Set(samples.map((s) => s.label))].sort();
    const rand = seededRandom(seed);
    const all = samples.flatMap((s) => [
      s,
      ...Array.from({ length: copies }, () => augment(s, rand)),
    ]);
    const raw = all.map(sampleVector);

    const mean = new Array<number>(FEATURE_SIZE).fill(0);
    const std = new Array<number>(FEATURE_SIZE).fill(0);
    for (const v of raw) v.forEach((x, i) => (mean[i]! += x / raw.length));
    for (const v of raw) v.forEach((x, i) => (std[i]! += (x - mean[i]!) ** 2 / raw.length));
    for (let i = 0; i < FEATURE_SIZE; i++) std[i] = Math.sqrt(std[i]!) || 1;

    // Shuffled with the seed too. (TensorFlow's own shuffling can't be seeded, so it is off.)
    for (let i = raw.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [raw[i], raw[j]] = [raw[j]!, raw[i]!];
      [all[i], all[j]] = [all[j]!, all[i]!];
    }
    const xs = tf.tensor2d(raw.map((v) => Array.from(v, (x, i) => (x - mean[i]!) / std[i]!)));
    const ys = tf.oneHot(
      tf.tensor1d(
        all.map((s) => labels.indexOf(s.label)),
        'int32',
      ),
      labels.length,
    );
    const model = build(FEATURE_SIZE, labels.length, seed);
    await model.fit(xs, ys, {
      epochs,
      batchSize: 32,
      shuffle: false,
      verbose: 0,
      callbacks: {
        onEpochEnd: (epoch, logs) => onEpoch?.(epoch + 1, Number(logs?.loss ?? NaN)),
      },
    });
    xs.dispose();
    ys.dispose();
    return new MlpClassifier(model, labels, mean, std);
  }

  static load(json: MlpModel): MlpClassifier {
    const model = build(FEATURE_SIZE, json.labels.length);
    model.setWeights(json.weights.map((w) => tf.tensor(w.values, w.shape)));
    return new MlpClassifier(model, json.labels, json.mean, json.std);
  }

  toJSON(): MlpModel {
    return {
      kind: 'mlp',
      labels: [...this.labels],
      mean: this.mean,
      std: this.std,
      weights: this.model.getWeights().map((w) => ({
        shape: w.shape,
        values: Array.from(w.dataSync()),
      })),
    };
  }

  predictVector(v: Float32Array): Prediction {
    const probs = tf.tidy(() => {
      const x = tf.tensor2d([Array.from(v, (x, i) => (x - this.mean[i]!) / this.std[i]!)]);
      return (this.model.predict(x) as tf.Tensor).dataSync();
    });
    let top = 0;
    for (let i = 1; i < probs.length; i++) if (probs[i]! > probs[top]!) top = i;
    return { label: this.labels[top] ?? 'none', confidence: probs[top] ?? 0 };
  }

  /** Predicts many at once (one call into TensorFlow), for evaluation. */
  predictMany(vectors: readonly Float32Array[]): string[] {
    if (vectors.length === 0) return [];
    const out = tf.tidy(() => {
      const x = tf.tensor2d(
        vectors.map((v) => Array.from(v, (x, i) => (x - this.mean[i]!) / this.std[i]!)),
      );
      return tf.argMax(this.model.predict(x) as tf.Tensor, 1).dataSync();
    });
    return Array.from(out, (i) => this.labels[i] ?? 'none');
  }

  dispose(): void {
    this.model.dispose();
  }
}
