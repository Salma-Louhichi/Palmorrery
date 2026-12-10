# Benchmarks

## Gesture recognition on real webcam sessions

Four sessions were recorded on 5 December 2026 with the guided recorder (`?record`), in Chrome on a MacBook webcam. Each lasts 30 seconds at about 41 frames per second. The recorder asks for nine poses in turn: no hand, open, fist, point, pinch, peace, open while tilting, fist while moving, no hand. The files keep only MediaPipe's 21 landmarks per hand, no images. They are in [`packages/gesture-engine/test/recordings`](../packages/gesture-engine/test/recordings) and are replayed through the engine in CI.

A frame counts as correct when the engine's debounced gesture, the one the app acts on, is the one that was asked for. Scoring:

- **Grace period.** The first 0.7 s of each prompt is not scored, because the hand is still moving into the pose.
- **Reaction time.** The person needs time to read each prompt before moving. The scorer finds the delay that fits best, up to 2.5 s, and shifts all prompts by it. Without this, a correct reading that comes a second late would count as wrong. The delay is capped at 2.5 s so it can't hide real misses.

| Session  | Frames | With a hand | Reaction | Accuracy | Per gesture (%)                                     |
| -------- | -----: | ----------: | -------: | -------: | --------------------------------------------------- |
| 21-00-23 |  1,225 |         985 |    1.7 s |   82.9 % | open 97, fist 77, point 75, pinch 52, peace 88      |
| 21-01-00 |  1,228 |       1,019 |    1.4 s |   92.3 % | open 93, fist 97, point 100, pinch 81, peace 100    |
| 21-02-10 |  1,265 |       1,017 |    1.1 s |   98.5 % | open 100, fist 94, point 100, pinch 100, peace 99   |
| 21-04-29 |  1,222 |         994 |    0.8 s |   99.8 % | open 100, fist 100, point 100, pinch 100, peace 100 |

**Overall: 93.6 % of 3,662 scored frames.** In every session, the gestures the engine reported come in exactly the order that was asked, once flickers shorter than 0.5 s are ignored.

Accuracy rises as the reaction time falls, which suggests most of the errors come from the person's timing and not from the engine. The first session was the first try. There, the delay grew from 1.6 s to 2.2 s during the session, and a single fixed delay can't match that.

### Confusion matrix (all sessions, frames)

Rows are the gesture that was asked for; columns are what the engine reported.

| Asked \ Reported | none | open | fist | point | pinch | peace |
| ---------------- | ---: | ---: | ---: | ----: | ----: | ----: |
| none             |  500 |    0 |   26 |     0 |     4 |     0 |
| open             |    1 |  925 |   11 |     0 |     0 |    12 |
| fist             |    0 |   60 |  807 |     4 |     6 |     0 |
| point            |    0 |    0 |   26 |   411 |     0 |     0 |
| pinch            |    0 |    0 |    0 |    70 |   366 |     0 |
| peace            |    0 |   14 |    0 |     0 |     0 |   419 |

Almost every error falls on the gesture that came just before in the script (fist → open, point → fist, pinch → point). That is what a late reaction looks like. It is not a pair of gestures the engine mixes up in general.

### Fist roll, used to tune the time twist

How far the fist rolls when the person is _not_ trying to turn it:

| Session  | Fist held still |       Fist moved around |
| -------- | --------------: | ----------------------: |
| 21-00-23 |              5° | 55° (hand leaving view) |
| 21-01-00 |              6° |                       – |
| 21-02-10 |              6° |                      7° |
| 21-04-29 |              1° |                     19° |

A dash means the fist was not held long enough to measure. The time twist starts at 25°, above all of these apart from the hand dropping out of view at the very end of one session.

### What to improve

- **Pinch → point.** This is the largest error, and nearly all of it is reaction time. Session 21-01-00 also shows a held pinch turning into "point" for about 0.5 s. The landmarks show this was not a flicker: the thumb–index distance went from 0.12 to 0.74 palm sizes, and the index finger straightened fully, before the person pinched again. The engine was right, so the thresholds were not changed. Widening them to hide this would make a real point harder to recognise.
- **No hand → fist.** When the hand drops out of view it curls for a moment, and the engine reports a short fist before losing the hand. This could shrink or pull a model by mistake at the end of a gesture.
- **Recorder.** The last "no hand" step was too short for slow reactions, and two sessions end before the hand leaves. The step is now 4 s, and the recorder previews the next prompt 1.5 s before it starts, to shorten reaction times in new sessions.

To reproduce, run `npx vitest run packages/gesture-engine/test/replay.test.ts`. To add a session, see the [recordings README](../packages/gesture-engine/test/recordings/README.md).

## Rendering and hand-tracking speed

Measured on 9 December 2026 with `?bench`: 3 s of warm-up after the camera starts, then 10 s of measuring. Setup: an Apple M1 MacBook, Chrome 158 headless on the Metal GPU, Chrome's fake 640×480 camera, and a 1440×900 window at 2× pixel density. The fake camera shows a test pattern, not a hand. Frame times are between animation frames. Inference is the model's time per camera frame. Camera→scene runs from the moment the browser says a camera frame was captured (`requestVideoFrameCallback`) to the frame loop that hands its result to the scene; that frame is drawn right after.

| Scene        | Particles | Tracking         |  fps | Frame p50 / p95 | Inference p50 / p95 | Camera→scene p50 / p95 |
| ------------ | --------: | ---------------- | ---: | --------------- | ------------------- | ---------------------- |
| Solar System |    47,005 | off              | 60.1 | 16.7 / 16.7 ms  | –                   | –                      |
| Milky Way    |   112,475 | off              | 59.9 | 16.7 / 16.8 ms  | –                   | –                      |
| Solar System |    47,005 | Web Worker, GPU  | 60.0 | 16.7 / 16.8 ms  | 12.3 / 13.9 ms      | 38.9 / 56.1 ms         |
| Solar System |    47,005 | main thread, GPU | 60.0 | 16.7 / 16.8 ms  | 9.1 / 11.6 ms       | 42.2 / 60.2 ms         |

**With the real webcam** (the MacBook Air's FaceTime camera, a 1440×696 window at 2×, measured by the owner with `?bench` on 9 December 2026):

| Scene        | Particles | Tracking        | fps | Frame p50 / p95 | Inference p50 / p95 | Camera→scene p50 / p95 |
| ------------ | --------: | --------------- | --: | --------------- | ------------------- | ---------------------- |
| Solar System |    37,120 | Web Worker, GPU |  60 | 16.7 / 17.6 ms  | 33.1 / 44.8 ms      | 65.1 / 82.7 ms         |

Both inference and latency are higher than with the fake camera. One likely reason: the fake camera shows a test pattern with no hand, so only MediaPipe's palm detector runs, while a visible hand also needs the landmark model. The two runs also differ in other ways (a headed browser, a real camera pipeline), and their effects were not measured separately. **The real-webcam row is the one to quote.** The page still draws at 60 fps, because the model runs in the worker.

What this shows:

- **The particles cost the CPU almost nothing.** Every particle's position is fixed in its buffer; the planets move by moving their groups, and the twinkle is done in the vertex shader from a single time uniform. Going from 47,000 to 112,000 particles leaves the frame time at the 60 Hz display limit.
- **On an M1, both tracking modes keep 60 fps.** The difference is where the 9–12 ms of inference goes. On the main thread it blocks the page 30 times a second, so scrolling, input and drawing all wait behind it. In the worker, the page only grabs the frame (`createImageBitmap`, which doesn't copy it) and posts it. On a slower laptop, where inference takes longer than a frame, that is the difference between dropping frames and not.
- **The worker is no slower end to end.** Each frame is sent the moment the camera delivers it. Frames that arrive while the model is busy are dropped, never queued, so there is never a backlog. Inference itself is a few milliseconds slower in the worker, because it runs on its own GPU context.

Run it yourself: open the app with `?bench` (add `&tracking=main` to compare). The report shows on screen and in the console, as a row for this table. These numbers came from a fake camera in a headless browser. Results with a real webcam, on battery, or on other machines will differ.

## Learned gestures

The same four sessions, used to test the gestures people teach the app. Each model is trained on the labelled frames of three sessions and tested on the fourth, so it never sees the person's hand in that session. Frames are those with a hand inside each prompt, after the session's reaction delay and the 0.7 s grace period. The rules row is the built-in classifier on the same single frames, without smoothing or hold time.

| Held-out session | Frames |       k-NN | Neural network |      Rules |
| ---------------- | -----: | ---------: | -------------: | ---------: |
| 1                |    763 |     80.9 % |         80.1 % |     81.1 % |
| 2                |    776 |     94.3 % |         95.0 % |     92.5 % |
| 3                |    803 |     96.8 % |         96.0 % |     96.8 % |
| 4                |    778 |     98.1 % |         98.2 % |     98.3 % |
| **All**          |  3,120 | **92.6 %** |     **92.4 %** | **92.3 %** |

| Model                                         | Training (about 2,350 frames) | Per prediction |
| --------------------------------------------- | ----------------------------- | -------------: |
| k-NN, k = 5                                   | 20–25 ms                      |   0.23–0.43 ms |
| Neural network, 40 epochs, 2 augmented copies | 34–37 s (Node, CPU)           |   0.07–0.11 ms |

- **Learned models reach the hand-tuned rules with no tuning.** All three are within half a point overall. Session 1 is the lowest for all three, which agrees with the finding above: its prompts and poses drift apart, so the labels are wrong more often there, not the models.
- **The neural network depends on its random start; k-NN doesn't.** Training is seeded, so the table can be reproduced exactly (seed 1, the app's default; other seeds were not run at these settings). With a much shorter training (12 epochs, no augmented copies, tested on session 4), 10 of 12 seeds scored 98–99 %, but two fell to 88.3 % and 85.5 %. That is one more reason the trainer compares both methods on held-out frames and prefers k-NN on a tie.
- **The neural network's mistakes** (from an earlier, unseeded run with the same overall score; all folds; rows asked, columns predicted, in the order open, fist, point, pinch, peace): mostly fist read as open (59 frames) and pinch read as point (41). Those are the in-between moments: a fist opening, or a pinch letting go.
- **In the browser**, with a typical trainer dataset (300 frames, 3 classes), the k-NN trained in 4 ms and the network in 3.4 s, both at about 0.1 ms per prediction. On WebGL the same network took 8.5 ms per prediction, so it runs on the CPU.

## Page load (Lighthouse)

Lighthouse 13, mobile settings (4× slower CPU, slow 4G), on the production build served with the live site's headers. Measured on 9 December 2026 on the M1, with the GPU.

| Change                                       | Performance | Blocking time | First paint | SEO |
| -------------------------------------------- | ----------: | ------------: | ----------: | --: |
| All four models built before the first frame |          75 |      1,050 ms |       1.9 s |  91 |
| Only the model on screen, the rest when idle |       94–95 |    260–300 ms |       0.8 s | 100 |

Accessibility and best practices are 100 in both. Building every model up front (over 200,000 particles) was one long task before anything could appear. Now the others are built one per idle moment, 6 s after load, so switching models is still instant. The SEO point was a missing `robots.txt`.

**In CI**, Lighthouse runs on every push with three runs per check. GitHub's machines have no GPU, so the scene renders in software and performance scores about 63 there (blocking time about 1.6 s), for the same code. The CI bar for performance is set for that, to catch real regressions. Accessibility (100), best practices and SEO (95+) and layout shift are held to the same bar everywhere. A separate check keeps the JavaScript and CSS needed to start under 250 KB gzipped (now 174 KB), and every lazy chunk under 200 KB.

## How many particles at 60 fps

`?stress=N` adds N particles in a thick, twinkling disc, drawn and animated by the same shader as the models' particles. Same M1, headless Chrome on the Metal GPU, 1440×900 at 2×, Solar System on screen (47,005 particles of its own):

| Particles on screen | Hand tracking   |  fps | Frame p50 / p95 |
| ------------------: | --------------- | ---: | --------------- |
|             247,005 | off             | 59.9 | 16.7 / 16.7 ms  |
|             347,005 | off             | 59.8 | 16.7 / 16.7 ms  |
|             447,005 | off             | 59.8 | 16.7 / 16.8 ms  |
|             447,005 | Web Worker, GPU | 60.0 | 16.7 / 16.7 ms  |
|             547,005 | off             | 47.8 | 16.7 / 33.4 ms  |
|           1,047,005 | off             | 41.8 | 16.7 / 33.4 ms  |

The page holds 60 fps up to about 450,000 particles and drops frames from about 550,000. The row with tracking used the fake camera, with no hand in view: a visible hand costs the GPU more, so the limit while steering by hand may be lower and has not been measured. The CPU does the same small amount of work per frame at every size, because positions never leave the GPU, so the limit is most likely the GPU drawing overlapping glowing points.
