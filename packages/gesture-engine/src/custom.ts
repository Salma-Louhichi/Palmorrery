import { fingerExtension, palmSize } from './features';
import { FINGERS, LANDMARK_COUNT, LM } from './landmarks';
import type { Handedness, Landmarks, Vec3 } from './types';
import { cross, distance, dot, normalize, scale, sub } from './vec';

/**
 * Gestures people teach the app themselves: a feature vector that doesn't care where the hand
 * is or how big it looks, a k-nearest-neighbour classifier that trains instantly, and the
 * tools to measure it honestly (stratified split, augmentation, confusion matrix).
 */

const TIPS = [LM.THUMB_TIP, LM.INDEX_TIP, LM.MIDDLE_TIP, LM.RING_TIP, LM.PINKY_TIP] as const;

/** 20 landmarks × 3 (wrist dropped: always 0), 5 extensions, 10 tip distances, 3 for "up". */
export const FEATURE_SIZE = 20 * 3 + 5 + 10 + 3;

/** A labelled hand pose, stored as raw landmarks so features can change later. */
export interface Sample {
  label: string;
  handedness: Handedness;
  /** 21 landmarks as x, y, z triples (63 numbers), MediaPipe's normalised image coordinates. */
  landmarks: number[];
}

export const toPoints = (flat: readonly number[]): Vec3[] =>
  Array.from({ length: flat.length / 3 }, (_, i) => ({
    x: flat[i * 3] ?? 0,
    y: flat[i * 3 + 1] ?? 0,
    z: flat[i * 3 + 2] ?? 0,
  }));

export const flatten = (lm: Landmarks): number[] => lm.flatMap((p) => [p.x, p.y, p.z]);

function point(lm: Landmarks, i: number): Vec3 {
  const p = lm[i];
  if (!p) throw new RangeError(`Missing landmark ${i}`);
  return p;
}

/**
 * The feature vector for one hand:
 * - every landmark in the hand's own frame (origin at the wrist, y along the palm, x across
 *   the knuckles), divided by palm size: the shape, whatever the hand's position, size or
 *   3D rotation. A left hand is a mirror image of a right one, which in the hand's own frame
 *   only flips the palm's normal (z): flipping it back lets one model serve both hands;
 * - how extended each finger is, and how far apart the fingertips are;
 * - which way the palm points on screen, so thumbs-up and thumbs-down stay different.
 */
export function handVector(lm: Landmarks, handedness: Handedness = 'Right'): Float32Array {
  if (lm.length < LANDMARK_COUNT) {
    throw new RangeError(`Expected ${LANDMARK_COUNT} landmarks, got ${lm.length}`);
  }
  const mirror = handedness === 'Left' ? -1 : 1;
  const wrist = point(lm, LM.WRIST);
  const size = palmSize(lm);
  const y = normalize(sub(point(lm, LM.MIDDLE_MCP), wrist));
  const across = sub(point(lm, LM.PINKY_MCP), point(lm, LM.INDEX_MCP));
  const x = normalize(sub(across, scale(y, dot(across, y))));
  const z = cross(x, y);

  const out = new Float32Array(FEATURE_SIZE);
  let k = 0;
  for (let i = 1; i < LANDMARK_COUNT; i++) {
    const d = sub(point(lm, i), wrist);
    out[k++] = dot(d, x) / size;
    out[k++] = dot(d, y) / size;
    out[k++] = (mirror * dot(d, z)) / size;
  }
  for (const finger of FINGERS) out[k++] = fingerExtension(lm, finger);
  out[k++] = distance(point(lm, LM.THUMB_TIP), point(lm, LM.INDEX_MCP)) / size;
  for (let a = 0; a < TIPS.length; a++) {
    for (let b = a + 1; b < TIPS.length; b++) {
      out[k++] = distance(point(lm, TIPS[a] as number), point(lm, TIPS[b] as number)) / size;
    }
  }
  // Up on screen is −y in image coordinates.
  out[k++] = mirror * y.x;
  out[k++] = -y.y;
  out[k] = y.z;
  return out;
}

export const sampleVector = (s: Sample): Float32Array =>
  handVector(toPoints(s.landmarks), s.handedness);

// ---- Data ----------------------------------------------------------------------------------

/** Small deterministic PRNG (mulberry32), so splits and augmentation are reproducible. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Splits samples into train and test sets with the same share of each label in both.
 * Takes contiguous blocks (the end of each label's recording) rather than random frames:
 * neighbouring video frames are near-copies, so a random split would leak and flatter.
 */
export function splitByLabel(
  samples: readonly Sample[],
  testFraction = 0.2,
): { train: Sample[]; test: Sample[] } {
  const byLabel = new Map<string, Sample[]>();
  for (const s of samples) byLabel.set(s.label, [...(byLabel.get(s.label) ?? []), s]);
  const train: Sample[] = [];
  const test: Sample[] = [];
  for (const group of byLabel.values()) {
    const cut = Math.round(group.length * (1 - testFraction));
    train.push(...group.slice(0, cut));
    test.push(...group.slice(cut));
  }
  return { train, test };
}

/**
 * A copy of a sample, slightly rotated in the image plane (±maxDeg), scaled and jittered:
 * cheap extra training data that teaches the model what doesn't matter.
 */
export function augment(s: Sample, rand: () => number, maxDeg = 12, jitter = 0.003): Sample {
  const pts = toPoints(s.landmarks);
  const c = pts[0] ?? { x: 0, y: 0, z: 0 };
  const a = ((rand() * 2 - 1) * maxDeg * Math.PI) / 180;
  const k = 0.9 + rand() * 0.2;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  const noise = () => (rand() * 2 - 1) * jitter;
  const landmarks = pts.flatMap((p) => {
    const dx = p.x - c.x;
    const dy = p.y - c.y;
    return [
      c.x + k * (cos * dx - sin * dy) + noise(),
      c.y + k * (sin * dx + cos * dy) + noise(),
      p.z * k + noise(),
    ];
  });
  return { ...s, landmarks };
}

// ---- k-NN ----------------------------------------------------------------------------------

export interface Prediction {
  label: string;
  /** Share of the neighbours' weighted vote, 0–1. */
  confidence: number;
}

export interface KnnModel {
  kind: 'knn';
  k: number;
  labels: string[];
  mean: number[];
  std: number[];
  vectors: number[][];
  targets: number[];
}

/**
 * k-nearest neighbours on standardised features. No training step beyond storing the
 * examples, so it is ready the moment the last sample is recorded; the cost is paid at
 * prediction time, which is fine for a few hundred examples.
 */
export class KnnClassifier {
  private constructor(private readonly m: KnnModel) {}

  static train(samples: readonly Sample[], k = 5): KnnClassifier {
    if (samples.length === 0) throw new Error('No samples to train on');
    const labels = [...new Set(samples.map((s) => s.label))].sort();
    const raw = samples.map(sampleVector);
    const mean = new Array<number>(FEATURE_SIZE).fill(0);
    const std = new Array<number>(FEATURE_SIZE).fill(0);
    for (const v of raw)
      for (let i = 0; i < FEATURE_SIZE; i++) mean[i]! += (v[i] ?? 0) / raw.length;
    for (const v of raw) {
      for (let i = 0; i < FEATURE_SIZE; i++) std[i]! += ((v[i] ?? 0) - mean[i]!) ** 2 / raw.length;
    }
    for (let i = 0; i < FEATURE_SIZE; i++) std[i] = Math.sqrt(std[i]!) || 1;
    return new KnnClassifier({
      kind: 'knn',
      k,
      labels,
      mean,
      std,
      vectors: raw.map((v) => Array.from(v, (x, i) => (x - mean[i]!) / std[i]!)),
      targets: samples.map((s) => labels.indexOf(s.label)),
    });
  }

  static load(model: KnnModel): KnnClassifier {
    return new KnnClassifier(model);
  }

  toJSON(): KnnModel {
    return this.m;
  }

  get labels(): readonly string[] {
    return this.m.labels;
  }

  predictVector(v: Float32Array): Prediction {
    const { mean, std, vectors, targets, labels } = this.m;
    const z = Array.from(v, (x, i) => (x - (mean[i] ?? 0)) / (std[i] ?? 1));
    // Keep the k closest (insertion into a short sorted list: k is tiny).
    const best: Array<[number, number]> = [];
    for (let j = 0; j < vectors.length; j++) {
      const row = vectors[j]!;
      let d = 0;
      for (let i = 0; i < z.length; i++) d += (z[i]! - row[i]!) ** 2;
      if (best.length < this.m.k || d < best[best.length - 1]![0]) {
        best.push([d, targets[j]!]);
        best.sort((a, b) => a[0] - b[0]);
        if (best.length > this.m.k) best.pop();
      }
    }
    const votes = new Array<number>(labels.length).fill(0);
    let total = 0;
    for (const [d, t] of best) {
      const w = 1 / (Math.sqrt(d) + 1e-6);
      votes[t]! += w;
      total += w;
    }
    let top = 0;
    for (let i = 1; i < votes.length; i++) if (votes[i]! > votes[top]!) top = i;
    return { label: labels[top] ?? 'none', confidence: total ? votes[top]! / total : 0 };
  }

  predict(lm: Landmarks, handedness: Handedness = 'Right'): Prediction {
    return this.predictVector(handVector(lm, handedness));
  }
}

// ---- Scoring -------------------------------------------------------------------------------

export interface Evaluation {
  labels: string[];
  /** rows: true label, columns: predicted label. */
  confusion: number[][];
  accuracy: number;
  /** Recall per label (share of that label's samples predicted right). */
  perLabel: Record<string, number>;
}

export function evaluate(
  truth: readonly string[],
  predicted: readonly string[],
  labels: readonly string[] = [...new Set([...truth, ...predicted])].sort(),
): Evaluation {
  const index = new Map(labels.map((l, i) => [l, i]));
  const confusion = labels.map(() => labels.map(() => 0));
  let right = 0;
  truth.forEach((t, i) => {
    const p = predicted[i] ?? '';
    const r = index.get(t);
    const c = index.get(p);
    if (r !== undefined && c !== undefined) confusion[r]![c]!++;
    if (t === p) right++;
  });
  const perLabel = Object.fromEntries(
    labels.map((l, i) => {
      const row = confusion[i]!;
      const n = row.reduce((a, b) => a + b, 0);
      return [l, n ? row[i]! / n : 0];
    }),
  );
  return {
    labels: [...labels],
    confusion,
    accuracy: truth.length ? right / truth.length : 0,
    perLabel,
  };
}
