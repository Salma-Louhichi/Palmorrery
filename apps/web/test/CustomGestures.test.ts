import { KnnClassifier, toPoints, type HandFrame } from '@palmorrery/gesture-engine';
import { describe, expect, it } from 'vitest';
import { CustomGestures } from '../src/training/CustomGestures';
import { parseTraining } from '../src/training/Trainer';
import fixtureJson from '../../../e2e/fixtures/gestures.json';

// Real webcam frames: a peace sign, a pinch and other movements.
const fixture = parseTraining(fixtureJson);
const model = KnnClassifier.train(fixture.samples).toJSON();
const training = {
  ...fixture,
  // A learned "peace" mapped to the opposite of what the built-in peace sign does.
  classes: [{ label: 'peace', action: 'previous-model' as const }],
  model,
};
const peaceFrame = (): HandFrame[] => {
  const s = fixture.samples.find((x) => x.label === 'peace')!;
  return [{ landmarks: toPoints(s.landmarks), handedness: s.handedness, score: 1 }];
};

describe('CustomGestures', () => {
  it('fires a learned gesture once it has been held', async () => {
    const g = new CustomGestures();
    await g.use(training);
    expect(g.update(peaceFrame(), 0)).toBeNull();
    expect(g.update(peaceFrame(), 500)).toBe('previous-model');
  });

  it('stays quiet while the app’s own peace sign is showing, so one sign never does two things', async () => {
    const g = new CustomGestures();
    await g.use(training);
    for (const t of [0, 500, 1000, 1500]) expect(g.update(peaceFrame(), t, 'peace')).toBeNull();
  });

  it('does nothing without a model, or after the gestures are removed', async () => {
    const g = new CustomGestures();
    expect(g.update(peaceFrame(), 0)).toBeNull();
    await g.use(training);
    await g.use(null);
    expect(g.active).toBe(false);
    expect(g.update(peaceFrame(), 1000)).toBeNull();
  });
});
