import { parseRecording, type HandFrame } from '@palmorrery/gesture-engine';
import { describe, expect, it } from 'vitest';
import { GuidedRecording, SCRIPT } from '../src/tracking/Recorder';

const hand: HandFrame = {
  handedness: 'Right',
  score: 0.9,
  landmarks: Array.from({ length: 21 }, (_, i) => ({ x: i / 21, y: 0.5, z: 0 })),
};

describe('GuidedRecording', () => {
  it('walks through the script and then finishes', () => {
    const rec = new GuidedRecording(1000);
    expect(rec.progress(1000)).toMatchObject({ index: 0, done: false, step: SCRIPT[0] });
    const first = SCRIPT[0]?.ms ?? 0;
    expect(rec.progress(1000 + first + 1).index).toBe(1);
    expect(rec.progress(1000 + first - 500).remaining).toBeCloseTo(0.5);
    expect(rec.progress(1000 + rec.duration)).toMatchObject({ done: true, step: null });
  });

  it('asks for every gesture the app uses, and for no hand', () => {
    const asked = new Set(SCRIPT.map((s) => s.gesture));
    expect([...asked].sort()).toEqual(['fist', 'none', 'open', 'peace', 'pinch', 'point']);
  });

  it('records frames inside the session only, with times from its start', () => {
    const rec = new GuidedRecording(1000);
    rec.add([hand], 900);
    rec.add([hand], 1500);
    rec.add([], 1533);
    rec.add([hand], 1000 + rec.duration + 1);
    expect(rec.frameCount).toBe(2);
    const out = rec.toRecording('test', new Date('2026-12-05T10:00:00Z'));
    expect(out.frames.map((f) => f.t)).toEqual([500, 533]);
    expect(out.frames[1]?.hands).toEqual([]);
  });

  it('labels each request back to back, and makes a valid recording', () => {
    const rec = new GuidedRecording(0);
    rec.add([hand], 10);
    const out = rec.toRecording('Chrome/131');
    expect(out.labels).toHaveLength(SCRIPT.length);
    expect(out.labels[0]).toEqual({ gesture: 'none', from: 0, to: SCRIPT[0]?.ms });
    expect(out.labels.at(-1)?.to).toBe(rec.duration);
    out.labels.slice(1).forEach((l, i) => expect(l.from).toBe(out.labels[i]?.to));
    expect(parseRecording(JSON.parse(JSON.stringify(out)))).toEqual(out);
  });
});
