/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import {
  gestureSequence,
  labelSequence,
  parseRecording,
  recordFrame,
  replay,
  scoreReplay,
  scoreWithReaction,
  timeline,
  toHandFrames,
  type Gesture,
  type LabelWindow,
  type Landmarks,
  type RecordedFrame,
  type Recording,
} from '../src';
import { place, POSES } from './poses';

/** Small deterministic random numbers, so the noise is the same on every run. */
function mulberry32(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A synthetic session at 30 fps: each gesture held for 2 s, the hand drifting and jittering
 * like a real one (about 2 px of noise on a 640 px camera), then the hand leaves the frame.
 */
function syntheticSession(): Recording {
  const rand = mulberry32(42);
  const script: Array<[Gesture, number[][] | null]> = [
    ['open', POSES.open],
    ['fist', POSES.fist],
    ['point', POSES.point],
    ['pinch', POSES.pinch],
    ['peace', POSES.peace],
    ['none', null],
  ];
  const frames: RecordedFrame[] = [];
  const labels: LabelWindow[] = [];
  const step = 1000 / 30;
  script.forEach(([gesture, pose], i) => {
    const from = i * 2000;
    labels.push({ gesture, from, to: from + 2000 });
    for (let t = from; t < from + 2000; t += step) {
      if (!pose) {
        frames.push({ t: Math.round(t), hands: [] });
        continue;
      }
      const landmarks: Landmarks = place(pose as [number, number, number][], {
        roll: 0.15 * Math.sin(t / 700),
        size: 0.14 + 0.01 * Math.sin(t / 900),
        center: { x: 0.5 + 0.05 * Math.sin(t / 1100), y: 0.6 },
      }).map((p) => ({
        x: p.x + (rand() - 0.5) * 0.006,
        y: p.y + (rand() - 0.5) * 0.006,
        z: p.z + (rand() - 0.5) * 0.006,
      }));
      frames.push(recordFrame([{ handedness: 'Right', landmarks, score: 0.97 }], t));
    }
  });
  return { version: 1, createdAt: '2026-12-05', note: 'synthetic', labels, frames };
}

describe('recording format', () => {
  it('round-trips a frame, rounded to 4 decimals', () => {
    const landmarks = place(POSES.open as [number, number, number][]);
    const frame = recordFrame([{ handedness: 'Left', landmarks }], 12.6);
    expect(frame.t).toBe(13);
    expect(frame.hands[0]?.landmarks).toHaveLength(63);
    expect(frame.hands[0]?.score).toBe(1);
    const back = toHandFrames(frame)[0];
    expect(back?.handedness).toBe('Left');
    back?.landmarks.forEach((p, i) => {
      expect(p.x).toBeCloseTo(landmarks[i]?.x ?? NaN, 4);
      expect(p.y).toBeCloseTo(landmarks[i]?.y ?? NaN, 4);
    });
  });

  it('survives JSON', () => {
    const rec = syntheticSession();
    expect(parseRecording(JSON.parse(JSON.stringify(rec)))).toEqual(rec);
  });

  it('fills in a missing date and note', () => {
    const parsed = parseRecording({ version: 1, labels: [], frames: [] });
    expect(parsed.createdAt).toBe('');
    expect(parsed.note).toBe('');
  });

  const hand = { handedness: 'Right', score: 1, landmarks: Array(63).fill(0.5) };
  it.each([
    ['not an object', null],
    ['unsupported version', { version: 2, labels: [], frames: [] }],
    ['no frames', { version: 1, labels: [] }],
    ['no labels', { version: 1, frames: [] }],
    ['frame 0 is malformed', { version: 1, labels: [], frames: [{ hands: [] }] }],
    [
      'goes back in time',
      {
        version: 1,
        labels: [],
        frames: [
          { t: 5, hands: [] },
          { t: 4, hands: [] },
        ],
      },
    ],
    [
      'hand 0 of frame 0',
      { version: 1, labels: [], frames: [{ t: 0, hands: [{ ...hand, landmarks: [1, 2] }] }] },
    ],
    [
      'hand 0 of frame 0',
      { version: 1, labels: [], frames: [{ t: 0, hands: [{ ...hand, handedness: 'Both' }] }] },
    ],
    ['label 0', { version: 1, frames: [], labels: [{ gesture: 'wave', from: 0, to: 1 }] }],
    ['label 0', { version: 1, frames: [], labels: [{ gesture: 'open', from: 5, to: 1 }] }],
  ])('rejects a recording with %s', (why, json) => {
    expect(() => parseRecording(json)).toThrow(why);
  });
});

describe('replay', () => {
  const rec = syntheticSession();

  it('lists the gestures in order, without flickers', () => {
    expect(gestureSequence(replay(rec))).toEqual(labelSequence(rec.labels));
    expect(labelSequence([...rec.labels, { gesture: 'none', from: 12000, to: 13000 }])).toEqual(
      labelSequence(rec.labels),
    );
  });

  it('finds the reaction time of a slow person', () => {
    // Prompts shown 1.2 s before the hand changed.
    const early = rec.labels.map((l) => ({ ...l, from: l.from - 1200, to: l.to - 1200 }));
    const states = replay(rec);
    const plain = scoreReplay(early, states);
    const aligned = scoreWithReaction(early, states);
    // Any delay from 1.2 s minus the 0.7 s grace period (plus the engine's own hold time)
    // up to 1.2 s fits; the smallest is kept.
    expect(aligned.reactionMs).toBeGreaterThanOrEqual(500);
    expect(aligned.reactionMs).toBeLessThanOrEqual(1200);
    expect(aligned.accuracy).toBeGreaterThan(0.97);
    expect(plain.accuracy).toBeLessThan(aligned.accuracy);
    expect(scoreWithReaction(rec.labels, states).reactionMs).toBeLessThan(300);
  });

  it('recovers the order of the gestures', () => {
    expect(gestureSequence(replay(rec), 200)).toEqual([
      'open',
      'fist',
      'point',
      'pinch',
      'peace',
      'none',
    ]);
  });

  it('scores the engine against the labels', () => {
    const score = scoreReplay(rec.labels, replay(rec));
    expect(score.accuracy).toBeGreaterThan(0.97);
    for (const w of score.windows) {
      expect(w.frames).toBeGreaterThan(30);
      expect(w.accuracy).toBeGreaterThan(0.9);
    }
    expect(score.confusion.fist.fist).toBe(score.windows[1]?.reported.fist);
  });

  it('is deterministic', () => {
    expect(timeline(replay(rec))).toEqual(timeline(replay(rec)));
  });

  it('honours engine options', () => {
    // A long hold means short gestures are never reported.
    const slow = timeline(replay(rec, { holdMs: 5000 }));
    expect(slow.map((s) => s.gesture)).toEqual(['none']);
  });

  it('scores empty input as zero', () => {
    const score = scoreReplay([{ gesture: 'open', from: 0, to: 100 }], []);
    expect(score.accuracy).toBe(0);
    expect(score.windows[0]?.accuracy).toBe(0);
  });
});

/**
 * Real sessions recorded from a webcam with the app's guided recorder (`?record`), saved in
 * test/recordings. Results for each are in docs/benchmarks.md.
 */
const recordings = Object.entries(
  import.meta.glob<{ default: unknown }>('./recordings/*.json', { eager: true }),
).map(
  ([file, module]) => [file.replace('./recordings/', ''), parseRecording(module.default)] as const,
);

/** Frames showing the asked gesture, once the person's reaction time is allowed for. */
const MIN_ACCURACY = 0.8;
/** People take about a second to read a prompt and move; more than this is a real miss. */
const MAX_REACTION_MS = 2500;

describe.skipIf(recordings.length === 0)('recorded webcam sessions', () => {
  it.each(recordings)('%s: shows the asked gestures in the asked order', (_, rec) => {
    const seen = gestureSequence(replay(rec), 500);
    const asked = labelSequence(rec.labels);
    // A slow reaction can push the hand leaving the camera past the end of the recording.
    const expected =
      seen.length === asked.length - 1 && asked.at(-1) === 'none' ? asked.slice(0, -1) : asked;
    expect(seen).toEqual(expected);
  });

  it.each(recordings)('%s: reports the asked gesture most of the time', (_, rec) => {
    const score = scoreWithReaction(rec.labels, replay(rec), { maxLagMs: MAX_REACTION_MS });
    expect(score.accuracy).toBeGreaterThan(MIN_ACCURACY);
  });
});
