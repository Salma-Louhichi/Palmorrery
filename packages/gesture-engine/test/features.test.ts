import { describe, expect, it } from 'vitest';
import { extractFeatures, palmSize } from '../src';
import { place, POSES } from './poses';

describe('extractFeatures', () => {
  it('reports all fingers extended for an open hand', () => {
    const f = extractFeatures(place(POSES.open));
    for (const v of f.fingers) expect(v).toBeGreaterThan(0.9);
    expect(f.thumb).toBeGreaterThan(0.7);
    expect(f.openness).toBeGreaterThan(0.9);
  });

  it('reports all fingers curled for a fist', () => {
    const f = extractFeatures(place(POSES.fist));
    for (const v of f.fingers) expect(v).toBeLessThan(0.1);
    expect(f.openness).toBeLessThan(0.15);
  });

  it('measures palm size in image units', () => {
    expect(palmSize(place(POSES.open, { size: 0.2 }))).toBeCloseTo(0.2, 6);
  });

  it('is invariant to position, scale and 3D rotation', () => {
    const base = extractFeatures(place(POSES.peace));
    const placements = [
      { size: 0.05, center: { x: 0.1, y: 0.9 } },
      { size: 0.3, roll: 1.2 },
      { roll: -2.5, yaw: 0.8 },
      { yaw: -1.1, size: 0.08 },
    ];
    for (const p of placements) {
      const f = extractFeatures(place(POSES.peace, p));
      f.fingers.forEach((v, i) => expect(v).toBeCloseTo(base.fingers[i] ?? NaN, 6));
      expect(f.pinchDistance).toBeCloseTo(base.pinchDistance, 6);
      expect(f.openness).toBeCloseTo(base.openness, 6);
    }
  });

  it('measures roll: 0 when upright, matching in-plane rotation otherwise', () => {
    expect(extractFeatures(place(POSES.open)).roll).toBeCloseTo(0, 6);
    expect(extractFeatures(place(POSES.open, { roll: 0.5 })).roll).toBeCloseTo(-0.5, 6);
    expect(extractFeatures(place(POSES.open, { roll: -0.7 })).roll).toBeCloseTo(0.7, 6);
  });

  it('puts the palm centre near the knuckles and the wrist', () => {
    const f = extractFeatures(place(POSES.open, { center: { x: 0.5, y: 0.5 }, size: 0.1 }));
    expect(f.palmCenter.x).toBeGreaterThan(0.48);
    expect(f.palmCenter.x).toBeLessThan(0.52);
    expect(f.palmCenter.y).toBeLessThan(0.5); // above the wrist (y points down)
  });

  it('puts the pinch point halfway between thumb tip and index tip', () => {
    const lm = place(POSES.pinch);
    const f = extractFeatures(lm);
    const thumb = lm[4];
    const index = lm[8];
    expect(f.pinchPoint.x).toBeCloseTo(((thumb?.x ?? 0) + (index?.x ?? 0)) / 2, 9);
    expect(f.pinchPoint.y).toBeCloseTo(((thumb?.y ?? 0) + (index?.y ?? 0)) / 2, 9);
  });

  it('rejects incomplete landmark arrays', () => {
    expect(() => extractFeatures(place(POSES.open).slice(0, 10))).toThrow(RangeError);
  });
});
