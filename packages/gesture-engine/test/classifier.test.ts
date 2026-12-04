import { describe, expect, it } from 'vitest';
import { classify, extractFeatures, type Gesture } from '../src';
import { place, POSES } from './poses';

const gestureOf = (pose: keyof typeof POSES, placement = {}): Gesture => {
  const p = POSES[pose];
  if (typeof p === 'function') throw new Error('not a static pose');
  return classify(extractFeatures(place(p, placement))).gesture;
};

describe('classify', () => {
  const cases: Array<[keyof typeof POSES, Gesture]> = [
    ['open', 'open'],
    ['fist', 'fist'],
    ['point', 'point'],
    ['peace', 'peace'],
    ['pinch', 'pinch'],
    ['pinchRelaxed', 'pinch'],
    ['fistThumbOnIndex', 'fist'],
  ];

  it.each(cases)('classifies %s as %s', (pose, expected) => {
    expect(gestureOf(pose)).toBe(expected);
  });

  it.each(cases)('classifies %s as %s when rotated and scaled', (pose, expected) => {
    expect(gestureOf(pose, { roll: 0.9, yaw: 0.6, size: 0.07 })).toBe(expected);
  });

  it('applies pinch hysteresis', () => {
    // gap of 0.3 palm sizes on top of the base pinch distance puts it between enter and exit thresholds
    const between = extractFeatures(place(POSES.pinchGap(0.33)));
    expect(between.pinchDistance).toBeGreaterThan(0.3);
    expect(between.pinchDistance).toBeLessThan(0.45);
    expect(classify(between, false).pinching).toBe(false);
    expect(classify(between, true).pinching).toBe(true);

    const far = extractFeatures(place(POSES.pinchGap(0.6)));
    expect(classify(far, true).pinching).toBe(false);
  });
});
