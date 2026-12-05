import { twistRate } from '../src/controller/GestureController';
import {
  classify,
  extractFeatures,
  LANDMARK_COUNT,
  type Gesture,
} from '@palmorrery/gesture-engine';
import { describe, expect, it } from 'vitest';
import { demoPaths } from '../src/ui/HandDemos';
import {
  DEMO_STILL,
  demoFrame,
  handLandmarks,
  OPEN,
  type DemoName,
  type HandParams,
} from '../src/ui/handModel';

const gestureOf = (p: HandParams): Gesture => classify(extractFeatures(handLandmarks(p))).gesture;

describe('hand model', () => {
  it('produces the 21 MediaPipe landmarks', () => {
    expect(handLandmarks(OPEN)).toHaveLength(LANDMARK_COUNT);
  });

  it('is recognised by the real classifier for every basic pose', () => {
    expect(gestureOf(OPEN)).toBe('open');
    expect(gestureOf({ ...OPEN, curl: [1, 1, 1, 1, 1], spread: 0 })).toBe('fist');
    expect(gestureOf({ ...OPEN, curl: [0.85, 0, 1, 1, 1] })).toBe('point');
    expect(gestureOf({ ...OPEN, curl: [0.85, 0, 0, 1, 1], spread: 1.2 })).toBe('peace');
    expect(gestureOf({ curl: [0.25, 0.35, 0.15, 0.2, 0.25], spread: 0.5, pinch: 1, roll: 0 })).toBe(
      'pinch',
    );
  });

  it('keeps the same gesture when rolled', () => {
    expect(gestureOf({ ...OPEN, roll: 0.5 })).toBe('open');
    expect(gestureOf({ ...OPEN, roll: -0.5 })).toBe('open');
  });
});

describe('gesture demos', () => {
  // Each demo, at its key frame, must show the gesture its label names.
  const expected: Record<DemoName, Gesture> = {
    open: 'open',
    fist: 'fist',
    tilt: 'open',
    twist: 'fist',
    point: 'point',
    pinch: 'pinch',
    peace: 'peace',
    'two-hands': 'open',
  };

  for (const [name, gesture] of Object.entries(expected) as Array<[DemoName, Gesture]>) {
    it(`${name} acts out "${gesture}"`, () => {
      for (const h of demoFrame(name, DEMO_STILL[name])) expect(gestureOf(h.params)).toBe(gesture);
    });
  }

  it('turns the fist far enough both ways to move through time', () => {
    const rolls = [1, 3].map((t) => demoFrame('twist', t)[0]!.params.roll);
    expect(twistRate(rolls[0]!)).not.toBe(0);
    expect(Math.sign(twistRate(rolls[0]!))).toBe(-Math.sign(twistRate(rolls[1]!)));
    for (const r of rolls)
      expect(gestureOf({ curl: [1, 1, 1, 1, 1], spread: 0, pinch: 0, roll: r })).toBe('fist');
  });

  it('animates: the open demo starts closed and opens', () => {
    expect(gestureOf(demoFrame('open', 0)[0]!.params)).toBe('fist');
    expect(gestureOf(demoFrame('open', 2.1)[0]!.params)).toBe('open');
  });

  it('turns the hand onto its side both ways, as the real tilt gesture does', () => {
    const rolls = [1.25, 3.75].map((t) => demoFrame('tilt', t)[0]!.params.roll);
    expect(rolls[0]).toBeGreaterThan(1.3);
    expect(rolls[1]).toBeLessThan(-1.3);
    // Still an open hand to the classifier, so it rotates the model rather than doing anything else.
    expect(gestureOf({ ...OPEN, roll: 1.4 })).toBe('open');
  });

  it('draws two hands moving apart for zoom', () => {
    const gap = (t: number) => {
      const [l, r] = demoFrame('two-hands', t);
      return r!.dx - l!.dx;
    };
    expect(gap(1.5)).toBeGreaterThan(gap(0));
  });

  it('shows the app cursor: a ring when pointing, a dot on a closed pinch', () => {
    expect(demoPaths('point', 0).cursor?.kind).toBe('ring');
    expect(demoPaths('pinch', 0).cursor).toBeNull();
    expect(demoPaths('pinch', DEMO_STILL.pinch).cursor?.kind).toBe('dot');
    expect(demoPaths('open', 0).cursor).toBeNull();
  });

  it('builds SVG paths for every bone and joint', () => {
    const { bones, joints } = demoPaths('pinch', 1);
    expect(bones.match(/M/g)).toHaveLength(21);
    expect(joints.match(/h0/g)).toHaveLength(21);
    expect(bones).not.toContain('NaN');
  });
});
