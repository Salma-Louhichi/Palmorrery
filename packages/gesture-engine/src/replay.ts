import { GestureEngine, type GestureEngineOptions } from './engine';
import { LANDMARK_COUNT } from './landmarks';
import type { Gesture, GestureState, HandFrame, Handedness } from './types';

/**
 * Recorded hand-tracking sessions, and replaying them through the engine without a camera.
 *
 * A recording keeps exactly what MediaPipe returned each video frame. The guided recorder in
 * the app also stores labels: the time windows in which the person was asked to hold each
 * gesture. Replaying a labelled recording gives the engine's accuracy on real hands.
 */

export const RECORDING_VERSION = 1;

const GESTURES: readonly Gesture[] = ['none', 'open', 'fist', 'point', 'pinch', 'peace'];

export interface RecordedHand {
  handedness: Handedness;
  score: number;
  /** x, y, z for each of the 21 landmarks: 63 numbers. */
  landmarks: number[];
}

export interface RecordedFrame {
  /** Milliseconds since the recording started. */
  t: number;
  hands: RecordedHand[];
}

/** The person was asked to hold `gesture` from `from` to `to` (ms). */
export interface LabelWindow {
  gesture: Gesture;
  from: number;
  to: number;
}

export interface Recording {
  version: typeof RECORDING_VERSION;
  /** ISO date the recording was made. */
  createdAt: string;
  /** Free text: who, which camera, lighting… */
  note: string;
  labels: LabelWindow[];
  frames: RecordedFrame[];
}

/** Four decimals is about 0.06 px on a 640 px camera. `|| 0` turns -0 into 0, as JSON does. */
const round = (v: number) => Math.round(v * 10_000) / 10_000 || 0;

/** Turns MediaPipe's hands for one frame into a compact recorded frame. */
export function recordFrame(hands: readonly HandFrame[], t: number): RecordedFrame {
  return {
    t: Math.round(t),
    hands: hands.map((h) => ({
      handedness: h.handedness,
      score: round(h.score ?? 1),
      landmarks: h.landmarks.flatMap((p) => [round(p.x), round(p.y), round(p.z)]),
    })),
  };
}

/** The hands of a recorded frame, as the engine takes them. */
export function toHandFrames(frame: RecordedFrame): HandFrame[] {
  return frame.hands.map((h) => ({
    handedness: h.handedness,
    score: h.score,
    landmarks: Array.from({ length: LANDMARK_COUNT }, (_, i) => ({
      x: h.landmarks[i * 3] ?? 0,
      y: h.landmarks[i * 3 + 1] ?? 0,
      z: h.landmarks[i * 3 + 2] ?? 0,
    })),
  }));
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Checks untrusted JSON (a file) is a valid recording. Throws with the reason if not. */
export function parseRecording(json: unknown): Recording {
  const fail = (why: string): never => {
    throw new Error(`Invalid recording: ${why}`);
  };
  if (!isObject(json)) return fail('not an object');
  if (json.version !== RECORDING_VERSION)
    return fail(`unsupported version ${String(json.version)}`);
  if (!Array.isArray(json.frames)) return fail('no frames');
  if (!Array.isArray(json.labels)) return fail('no labels');

  let previous = -Infinity;
  const frames = json.frames.map((f, i): RecordedFrame => {
    if (!isObject(f) || !isFiniteNumber(f.t) || !Array.isArray(f.hands)) {
      return fail(`frame ${i} is malformed`);
    }
    if (f.t < previous) return fail(`frame ${i} goes back in time`);
    previous = f.t;
    const hands = f.hands.map((h, j): RecordedHand => {
      if (
        !isObject(h) ||
        (h.handedness !== 'Left' && h.handedness !== 'Right') ||
        !isFiniteNumber(h.score) ||
        !Array.isArray(h.landmarks) ||
        h.landmarks.length !== LANDMARK_COUNT * 3 ||
        !h.landmarks.every(isFiniteNumber)
      ) {
        return fail(`hand ${j} of frame ${i} is malformed`);
      }
      return { handedness: h.handedness, score: h.score, landmarks: h.landmarks as number[] };
    });
    return { t: f.t, hands };
  });

  const labels = json.labels.map((l, i): LabelWindow => {
    if (
      !isObject(l) ||
      !GESTURES.includes(l.gesture as Gesture) ||
      !isFiniteNumber(l.from) ||
      !isFiniteNumber(l.to) ||
      l.to <= l.from
    ) {
      return fail(`label ${i} is malformed`);
    }
    return { gesture: l.gesture as Gesture, from: l.from, to: l.to };
  });

  return {
    version: RECORDING_VERSION,
    createdAt: typeof json.createdAt === 'string' ? json.createdAt : '',
    note: typeof json.note === 'string' ? json.note : '',
    labels,
    frames,
  };
}

/** Runs a recording through a fresh engine, as if it were happening live. One state per frame. */
export function replay(
  recording: Pick<Recording, 'frames'>,
  options: Partial<GestureEngineOptions> = {},
): GestureState[] {
  const engine = new GestureEngine(options);
  return recording.frames.map((frame) => engine.update(toHandFrames(frame), frame.t));
}

/** A stretch of time during which the primary hand showed one gesture. */
export interface Segment {
  gesture: Gesture;
  from: number;
  to: number;
}

/** The primary hand's gesture over time, merged into segments ('none' when no hand is seen). */
export function timeline(states: readonly GestureState[]): Segment[] {
  const segments: Segment[] = [];
  for (const s of states) {
    const gesture = s.primary?.gesture ?? 'none';
    const current = segments.at(-1);
    if (current && current.gesture === gesture) current.to = s.timestamp;
    else segments.push({ gesture, from: s.timestamp, to: s.timestamp });
  }
  return segments;
}

export interface WindowScore {
  label: LabelWindow;
  /** Frames scored (inside the window, after the grace period). */
  frames: number;
  /** Fraction of those frames where the engine reported the asked gesture. */
  accuracy: number;
  /** How often each gesture was reported in the window. */
  reported: Record<Gesture, number>;
}

export interface ReplayScore {
  windows: WindowScore[];
  /** Over all scored frames. */
  accuracy: number;
  /** confusion[asked][reported] = frames. */
  confusion: Record<Gesture, Record<Gesture, number>>;
}

const zeroes = (): Record<Gesture, number> =>
  Object.fromEntries(GESTURES.map((g) => [g, 0])) as Record<Gesture, number>;

/**
 * Compares the engine's output with the labels. The first `graceMs` of each window are not
 * scored: that is the person moving into the pose, plus the engine's hold time.
 */
export function scoreReplay(
  labels: readonly LabelWindow[],
  states: readonly GestureState[],
  graceMs = 700,
): ReplayScore {
  const confusion = Object.fromEntries(GESTURES.map((g) => [g, zeroes()])) as Record<
    Gesture,
    Record<Gesture, number>
  >;
  let scored = 0;
  let correct = 0;
  const windows = labels.map((label): WindowScore => {
    const reported = zeroes();
    let frames = 0;
    for (const s of states) {
      if (s.timestamp < label.from + graceMs || s.timestamp > label.to) continue;
      const gesture = s.primary?.gesture ?? 'none';
      reported[gesture]++;
      confusion[label.gesture][gesture]++;
      frames++;
    }
    scored += frames;
    correct += reported[label.gesture];
    return { label, frames, accuracy: frames ? reported[label.gesture] / frames : 0, reported };
  });
  return { windows, accuracy: scored ? correct / scored : 0, confusion };
}

/**
 * The gestures shown, in order, ignoring flickers shorter than `minMs` (a hand passing through
 * a pose on its way to another one) and merging repeats.
 */
export function gestureSequence(states: readonly GestureState[], minMs = 400): Gesture[] {
  const out: Gesture[] = [];
  for (const s of timeline(states)) {
    if (s.to - s.from < minMs) continue;
    if (out.at(-1) !== s.gesture) out.push(s.gesture);
  }
  return out;
}

/** The asked gestures in order, with repeats merged. */
export function labelSequence(labels: readonly LabelWindow[]): Gesture[] {
  return labels.map((l) => l.gesture).filter((g, i, all) => g !== all[i - 1]);
}

export interface AlignedScore extends ReplayScore {
  /**
   * The smallest delay after the prompts (ms) that gives the best score. The true reaction
   * time is between this and this plus the grace period.
   */
  reactionMs: number;
}

/**
 * Scores a session allowing for the person's reaction time: people read a prompt and then
 * move, so their pose lags the prompt by a second or so. Tries every delay up to `maxLagMs`
 * and keeps the best. The bound stops a large shift from hiding real mistakes.
 */
export function scoreWithReaction(
  labels: readonly LabelWindow[],
  states: readonly GestureState[],
  { maxLagMs = 2500, stepMs = 100, graceMs = 700 } = {},
): AlignedScore {
  let best: AlignedScore = { ...scoreReplay(labels, states, graceMs), reactionMs: 0 };
  for (let lag = stepMs; lag <= maxLagMs; lag += stepMs) {
    const shifted = labels.map((l) => ({ ...l, from: l.from + lag, to: l.to + lag }));
    const score = scoreReplay(shifted, states, graceMs);
    if (score.accuracy > best.accuracy) best = { ...score, reactionMs: lag };
  }
  return best;
}
