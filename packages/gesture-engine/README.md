# @palmorrery/gesture-engine

Turn hand landmarks (21 points per hand, as [MediaPipe Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) returns them) into stable, smoothed gestures. It can also learn new gestures from a few seconds of examples.

Pure TypeScript with no dependencies, no DOM and no WebGL, so it runs in the browser, in a Web Worker or in Node. It is the engine behind [Palmorrery](https://github.com/Salma-Louhichi/Palmorrery), a solar system you control with your hand.

```bash
npm install @palmorrery/gesture-engine
```

## Quick start

```ts
import { GestureEngine } from '@palmorrery/gesture-engine';

const engine = new GestureEngine();

// Each video frame: pass MediaPipe's result, converted to { landmarks, handedness, score }.
const hands = result.landmarks.map((landmarks, i) => ({
  landmarks,
  handedness: result.handedness[i]?.[0]?.categoryName === 'Left' ? 'Left' : 'Right',
  score: result.handedness[i]?.[0]?.score ?? 0,
}));
const state = engine.update(hands, performance.now());

state.primary?.gesture; // 'open' | 'fist' | 'point' | 'pinch' | 'peace' | 'none'
state.primary?.openness; // 0 (fist) … 1 (open hand), smoothed
state.primary?.roll; // palm roll in degrees, smoothed
state.primary?.pinchPoint; // between thumb and index tips, smoothed
state.twoHandDistance; // distance between palms when two hands are visible
```

## What it does

- **Features that don't depend on the hand's position, size or 3D rotation.** Finger extension comes from joint angles and reach ratios. The tests check this on rotated, scaled and moved copies of each pose.
- **Rule-based classifier** for six gestures, with **hysteresis** on pinch so it doesn't flicker at the threshold.
- **Debouncing.** A gesture must be held for 120 ms (configurable) before it counts.
- **One Euro filter** (Casiez et al., CHI 2012) on every continuous value: steady when the hand is still, little lag when it moves. `OneEuroFilter` and `OneEuroFilterVec3` are exported too.
- **Sticky primary hand.** With two hands in view, the app keeps following the same one.

## Learn your own gestures

```ts
import {
  KnnClassifier,
  flatten,
  splitByLabel,
  evaluate,
  sampleVector,
} from '@palmorrery/gesture-engine';

// Samples: { label, handedness, landmarks: number[63] }, a few seconds of each gesture,
// plus a 'none' class of the hand doing other things.
const { train, test } = splitByLabel(samples, 0.2);
const knn = KnnClassifier.train(train);

const e = evaluate(
  test.map((s) => s.label),
  test.map((s) => knn.predictVector(sampleVector(s)).label),
);
e.accuracy; // share of held-out frames predicted right
e.confusion; // rows: true label, columns: predicted

knn.predict(landmarks, 'Right'); // { label, confidence }
JSON.stringify(knn.toJSON()); // save; KnnClassifier.load(json) to restore
```

`handVector` turns a hand into 78 numbers: every landmark in the hand's own frame, finger extension, fingertip spacing, and which way the hand points on screen. A left hand gives the same vector as a mirrored right hand. `augment` makes slightly rotated, scaled and jittered copies for training. `splitByLabel` keeps the end of each recording for testing: neighbouring frames are near-copies, so a random split would overstate accuracy.

## Replay testing

Record sessions as landmarks only (no video), with what the person was asked to do, and replay them through the engine in your tests:

```ts
import {
  parseRecording,
  replay,
  scoreWithReaction,
  gestureSequence,
} from '@palmorrery/gesture-engine';

const rec = parseRecording(json);
const states = replay(rec);
const score = scoreWithReaction(rec.labels, states); // allows for the person's reaction time
score.accuracy;
score.confusion;
gestureSequence(states, 500); // gestures in order, ignoring flickers under 500 ms
```

## Accuracy

On four real webcam sessions (3,662 scored frames), the rules report the asked gesture in **93.6 %** of frames. Trained on three sessions and tested on the fourth, k-NN gets **92.6 %**, as good as the hand-tuned rules on the same frames. Details are in the [benchmarks](https://github.com/Salma-Louhichi/Palmorrery/blob/main/docs/benchmarks.md).

## License

MIT
