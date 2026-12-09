/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import {
  augment,
  classify,
  evaluate,
  extractFeatures,
  FEATURE_SIZE,
  flatten,
  handVector,
  KnnClassifier,
  parseRecording,
  replay,
  scoreWithReaction,
  seededRandom,
  splitByLabel,
  toPoints,
  type Recording,
  type Sample,
} from '../src';
import { place, POSES } from './poses';

const SHAPE = FEATURE_SIZE - 3; // everything but the on-screen direction
const near = (a: Float32Array, b: Float32Array, n = a.length) => {
  let worst = 0;
  for (let i = 0; i < n; i++) worst = Math.max(worst, Math.abs((a[i] ?? 0) - (b[i] ?? 0)));
  return worst;
};

describe('handVector', () => {
  const base = handVector(place(POSES.peace));

  it('has a fixed size', () => {
    expect(base.length).toBe(FEATURE_SIZE);
  });

  it('ignores position, size and 3D rotation in the shape features', () => {
    for (const p of [
      { center: { x: 0.2, y: 0.3 } },
      { size: 0.3 },
      { roll: 0.8 },
      { yaw: 0.6 },
      { roll: -1.2, yaw: -0.4, size: 0.08 },
    ]) {
      expect(near(handVector(place(POSES.peace, p)), base, SHAPE)).toBeLessThan(1e-5);
    }
  });

  it('keeps which way the hand points on screen', () => {
    const up = handVector(place(POSES.point));
    const down = handVector(place(POSES.point, { roll: Math.PI }));
    expect(up[FEATURE_SIZE - 2]).toBeCloseTo(1, 5);
    expect(down[FEATURE_SIZE - 2]).toBeCloseTo(-1, 5);
  });

  it('gives a mirrored left hand the same vector as the right hand', () => {
    const right = place(POSES.peace, { roll: 0.3, yaw: 0.4 });
    const left = right.map((p) => ({ x: 1 - p.x, y: p.y, z: p.z }));
    expect(near(handVector(left, 'Left'), handVector(right, 'Right'))).toBeLessThan(1e-5);
  });

  it('tells different gestures apart', () => {
    expect(near(handVector(place(POSES.fist)), base)).toBeGreaterThan(0.3);
  });

  it('rejects a short landmark list', () => {
    expect(() => handVector(place(POSES.open).slice(0, 5))).toThrow(RangeError);
  });

  it('round-trips landmarks through flat arrays', () => {
    const lm = place(POSES.open);
    expect(toPoints(flatten(lm))).toEqual(lm);
  });
});

const sample = (label: string, pose: keyof typeof POSES, roll = 0): Sample => {
  const p = POSES[pose];
  if (typeof p === 'function') throw new Error('not a pose');
  return { label, handedness: 'Right', landmarks: flatten(place(p, { roll })) };
};

describe('data tools', () => {
  it('splits each label at the end of its recording', () => {
    const samples = [
      ...Array.from({ length: 10 }, (_, i) => ({ ...sample('a', 'open'), landmarks: [i] })),
      ...Array.from({ length: 5 }, (_, i) => ({ ...sample('b', 'fist'), landmarks: [i] })),
    ];
    const { train, test } = splitByLabel(samples, 0.2);
    expect(train.length).toBe(12);
    expect(test.map((s) => `${s.label}${s.landmarks[0]}`)).toEqual(['a8', 'a9', 'b4']);
  });

  it('augments with small rotations that keep the shape', () => {
    const s = sample('peace', 'peace');
    const copy = augment(s, seededRandom(1));
    expect(copy.landmarks).not.toEqual(s.landmarks);
    expect(
      near(handVector(toPoints(copy.landmarks)), handVector(toPoints(s.landmarks)), SHAPE),
    ).toBeLessThan(0.15);
  });

  it('builds a confusion matrix', () => {
    const e = evaluate(['a', 'a', 'b', 'b'], ['a', 'b', 'b', 'b']);
    expect(e.labels).toEqual(['a', 'b']);
    expect(e.confusion).toEqual([
      [1, 1],
      [0, 2],
    ]);
    expect(e.accuracy).toBe(0.75);
    expect(e.perLabel).toEqual({ a: 0.5, b: 1 });
    expect(evaluate([], []).accuracy).toBe(0);
  });
});

describe('KnnClassifier', () => {
  const rand = seededRandom(7);
  const train: Sample[] = (['open', 'fist', 'point', 'peace'] as const).flatMap((pose) =>
    Array.from({ length: 20 }, () => augment(sample(pose, pose), rand)),
  );
  const knn = KnnClassifier.train(train);

  it('recognises new copies of each pose, turned and moved', () => {
    for (const pose of ['open', 'fist', 'point', 'peace'] as const) {
      const p = knn.predict(place(POSES[pose], { roll: 0.1, center: { x: 0.3, y: 0.4 } }));
      expect(p.label).toBe(pose);
      expect(p.confidence).toBeGreaterThan(0.6);
    }
  });

  it('saves and loads', () => {
    const copy = KnnClassifier.load(JSON.parse(JSON.stringify(knn.toJSON())));
    expect(copy.labels).toEqual(['fist', 'open', 'peace', 'point']);
    expect(copy.predict(place(POSES.peace)).label).toBe('peace');
  });

  it('needs samples', () => {
    expect(() => KnnClassifier.train([])).toThrow();
  });
});

// ---- On the four real webcam sessions ------------------------------------------------------

const sessions = Object.values(
  import.meta.glob<{ default: unknown }>('./recordings/*.json', { eager: true }),
).map((m) => parseRecording(m.default));

const GESTURES = ['open', 'fist', 'point', 'pinch', 'peace'];

/** Frames with a hand inside each prompt, after the person's reaction time and 0.7 s grace. */
function labelledFrames(rec: Recording): Sample[] {
  const { reactionMs } = scoreWithReaction(rec.labels, replay(rec));
  const out: Sample[] = [];
  for (const label of rec.labels) {
    if (!GESTURES.includes(label.gesture)) continue;
    const from = label.from + reactionMs + 700;
    const to = label.to + reactionMs;
    for (const frame of rec.frames) {
      const hand = frame.hands[0];
      if (frame.t >= from && frame.t < to && hand) {
        out.push({ label: label.gesture, handedness: hand.handedness, landmarks: hand.landmarks });
      }
    }
  }
  return out;
}

describe.skipIf(sessions.length < 2)('trained on some sessions, tested on another', () => {
  const data = sessions.map(labelledFrames);

  const folds = data.map((test, i) => {
    const train = data.filter((_, j) => j !== i).flat();
    const knn = KnnClassifier.train(train);
    const truth = test.map((s) => s.label);
    const learned = evaluate(
      truth,
      test.map((s) => knn.predict(toPoints(s.landmarks), s.handedness).label),
      GESTURES,
    );
    // The built-in rules on the same single frames (no smoothing or hold time).
    const rules = evaluate(
      truth,
      test.map((s) => classify(extractFeatures(toPoints(s.landmarks))).gesture),
      GESTURES,
    );
    return { frames: test.length, learned, rules };
  });

  const report = folds
    .map(
      (f, i) =>
        `session ${i + 1}: ${f.frames} frames, k-NN ${(f.learned.accuracy * 100).toFixed(1)} %, rules ${(f.rules.accuracy * 100).toFixed(1)} %`,
    )
    .join('\n');
  const overall = (pick: (f: (typeof folds)[number]) => number) =>
    folds.reduce((sum, f) => sum + pick(f) * f.frames, 0) /
    folds.reduce((sum, f) => sum + f.frames, 0);

  // Measured: 80.9, 94.3, 96.8, 98.1 % (92.6 % overall) against the rules' 81.1, 92.5, 96.8,
  // 98.3 % (92.3 %). Session 1's low score is shared by both: its prompts and poses drift
  // apart (see docs/benchmarks.md), so it is the labels, not the models.
  it('learns the gestures as well as the hand-tuned rules, with no tuning', () => {
    for (const f of folds) {
      expect(f.learned.accuracy, report).toBeGreaterThan(f.rules.accuracy - 0.02);
      expect(f.learned.accuracy, report).toBeGreaterThan(0.78);
    }
    expect(
      overall((f) => f.learned.accuracy),
      report,
    ).toBeGreaterThan(0.9);
  });
});
