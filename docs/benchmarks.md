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
