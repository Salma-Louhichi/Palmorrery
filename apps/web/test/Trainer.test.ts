import type { HandFrame } from '@palmorrery/gesture-engine';
import { describe, expect, it } from 'vitest';
import { Capture, GestureFirer, isAction, NONE, parseTraining } from '../src/training/Trainer';

const hand: HandFrame = {
  handedness: 'Right',
  score: 0.9,
  landmarks: Array.from({ length: 21 }, (_, i) => ({ x: i / 21, y: 0.5, z: 0 })),
};

describe('Capture', () => {
  it('waits, records every frame with a hand for 3 s, then stops', () => {
    const c = new Capture('wave', 0);
    expect(c.update([hand], 1000).phase).toBe('ready');
    expect(c.update([hand], 1000).remainingMs).toBe(500);
    expect(c.update([hand], 1600).phase).toBe('recording');
    c.update(null, 1700);
    c.update([], 1800);
    c.update([hand], 4400);
    expect(c.update([hand], 4500).phase).toBe('done');
    expect(c.samples.length).toBe(2);
    expect(c.samples[0]).toMatchObject({ label: 'wave', handedness: 'Right' });
    expect(c.samples[0]?.landmarks.length).toBe(63);
  });
});

describe('GestureFirer', () => {
  const p = (label: string, confidence = 0.9) => ({ label, confidence });

  it('fires once a gesture has been held, and only once', () => {
    const f = new GestureFirer(400, 0.75);
    expect(f.update(p('wave'), 0)).toBeNull();
    expect(f.update(p('wave'), 300)).toBeNull();
    expect(f.update(p('wave'), 400)).toBe('wave');
    expect(f.update(p('wave'), 1000)).toBeNull();
  });

  it('fires again after the hand has done something else', () => {
    const f = new GestureFirer(400);
    f.update(p('wave'), 0);
    f.update(p('wave'), 500);
    f.update(p(NONE), 600);
    f.update(p('wave'), 700);
    expect(f.update(p('wave'), 1100)).toBe('wave');
  });

  it('ignores unsure predictions and "none"', () => {
    const f = new GestureFirer(100, 0.75);
    f.update(p('wave', 0.5), 0);
    expect(f.update(p('wave', 0.5), 500)).toBeNull();
    f.update(p(NONE), 600);
    expect(f.update(p(NONE), 900)).toBeNull();
    expect(f.update(null, 1000)).toBeNull();
  });

  it('starts over after reset', () => {
    const f = new GestureFirer(100);
    f.update(p('wave'), 0);
    expect(f.update(p('wave'), 100)).toBe('wave');
    f.reset();
    f.update(p('wave'), 200);
    expect(f.update(p('wave'), 300)).toBe('wave');
  });
});

describe('parseTraining', () => {
  const good = {
    version: 1,
    classes: [{ label: 'wave', action: 'next-model' }],
    samples: [{ label: 'wave', handedness: 'Right', landmarks: new Array(63).fill(0) }],
    model: { kind: 'knn' },
  };

  it('accepts a saved training', () => {
    expect(parseTraining(good).classes[0]?.action).toBe('next-model');
    expect(parseTraining({ ...good, model: { kind: 'other' } }).model).toBeNull();
  });

  it.each([
    [null, 'Not a Palmorrery'],
    [{ ...good, version: 2 }, 'Not a Palmorrery'],
    [{ ...good, classes: 'x' }, 'Missing'],
    [{ ...good, classes: [{ label: 'x', action: 'explode' }] }, 'Bad gesture'],
    [{ ...good, samples: [{ label: 'x', landmarks: [1] }] }, 'Bad sample'],
  ])('rejects %j', (json, why) => {
    expect(() => parseTraining(json)).toThrow(why);
  });

  it('knows the actions', () => {
    expect(isAction('tour')).toBe(true);
    expect(isAction('explode')).toBe(false);
  });
});
