/// <reference types="vite/client" />
import {
  evaluate,
  parseRecording,
  replay,
  sampleVector,
  scoreWithReaction,
  type Recording,
  type Sample,
} from '@palmorrery/gesture-engine';
import * as tf from '@tensorflow/tfjs-core';
import { beforeAll, describe, expect, it } from 'vitest';
import { MlpClassifier } from '../src/training/mlp';

beforeAll(async () => {
  await tf.setBackend('cpu');
});

const sessions = Object.values(
  import.meta.glob<{ default: unknown }>(
    '../../../packages/gesture-engine/test/recordings/*.json',
    { eager: true },
  ),
).map((m) => parseRecording(m.default));

const GESTURES = ['open', 'fist', 'point', 'pinch', 'peace'];

function labelledFrames(rec: Recording): Sample[] {
  const { reactionMs } = scoreWithReaction(rec.labels, replay(rec));
  return rec.labels
    .filter((l) => GESTURES.includes(l.gesture))
    .flatMap((l) =>
      rec.frames
        .filter((f) => f.t >= l.from + reactionMs + 700 && f.t < l.to + reactionMs && f.hands[0])
        .map((f) => ({
          label: l.gesture,
          handedness: f.hands[0]!.handedness,
          landmarks: f.hands[0]!.landmarks,
        })),
    );
}

describe('MlpClassifier', () => {
  it('needs samples', async () => {
    await expect(MlpClassifier.train([])).rejects.toThrow();
  });

  describe.skipIf(sessions.length < 2)('on the real sessions', () => {
    const data = sessions.map(labelledFrames);
    const test = data[data.length - 1]!;
    const train = data.slice(0, -1).flat();
    let mlp: MlpClassifier;
    const losses: number[] = [];

    beforeAll(async () => {
      mlp = await MlpClassifier.train(train, {
        epochs: 12,
        copies: 0,
        onEpoch: (_, loss) => losses.push(loss),
      });
    }, 120_000);

    it('learns: the loss falls epoch by epoch', () => {
      expect(losses.length).toBe(12);
      expect(losses.at(-1)!).toBeLessThan(losses[0]! / 2);
    });

    // Seeded: 98.2 % every time. (Before, some random starts fell below 90 %.)
    it('recognises the last session after training on the others', () => {
      const e = evaluate(
        test.map((s) => s.label),
        mlp.predictMany(test.map(sampleVector)),
        GESTURES,
      );
      expect(e.accuracy).toBeGreaterThan(0.9);
    });

    it('is repeatable: the same seed gives the same network', async () => {
      const few = train.filter((_, i) => i % 20 === 0);
      const weights = async () => {
        const m = await MlpClassifier.train(few, { epochs: 2, copies: 1, seed: 5 });
        const json = JSON.stringify(m.toJSON().weights);
        m.dispose();
        return json;
      };
      expect(await weights()).toBe(await weights());
    });

    it('gives the same answers after saving and loading', () => {
      const copy = MlpClassifier.load(JSON.parse(JSON.stringify(mlp.toJSON())));
      const some = test.slice(0, 50).map(sampleVector);
      expect(copy.predictMany(some)).toEqual(mlp.predictMany(some));
      const one = copy.predictVector(some[0]!);
      expect(one.confidence).toBeGreaterThan(0);
      expect(GESTURES).toContain(one.label);
      copy.dispose();
    });
  });
});
