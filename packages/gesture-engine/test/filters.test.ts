import { describe, expect, it } from 'vitest';
import { GestureStabilizer, OneEuroFilter, OneEuroFilterVec3 } from '../src';

/** Deterministic pseudo-random noise in [-1, 1]. */
function noise(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return (s / 4294967296) * 2 - 1;
  };
}

describe('OneEuroFilter', () => {
  it('returns the first value unchanged', () => {
    expect(new OneEuroFilter().filter(5, 0)).toBe(5);
  });

  it('reduces jitter on a still signal', () => {
    const f = new OneEuroFilter({ minCutoff: 1, beta: 0 });
    const rand = noise(42);
    let rawVar = 0;
    let filteredVar = 0;
    for (let i = 0; i < 300; i++) {
      const raw = 0.5 + 0.05 * rand();
      const out = f.filter(raw, i / 30);
      if (i > 30) {
        rawVar += (raw - 0.5) ** 2;
        filteredVar += (out - 0.5) ** 2;
      }
    }
    expect(filteredVar).toBeLessThan(rawVar / 4);
  });

  it('follows fast movement with little lag when beta > 0', () => {
    const slow = new OneEuroFilter({ minCutoff: 1, beta: 0 });
    const fast = new OneEuroFilter({ minCutoff: 1, beta: 5 });
    let a = 0;
    let b = 0;
    for (let i = 0; i <= 15; i++) {
      const v = i / 15; // ramp 0→1 in half a second
      a = slow.filter(v, i / 30);
      b = fast.filter(v, i / 30);
    }
    expect(1 - b).toBeLessThan(1 - a);
  });

  it('ignores duplicate timestamps and can be reset', () => {
    const f = new OneEuroFilter();
    f.filter(1, 0);
    expect(f.filter(100, 0)).toBe(1);
    f.reset();
    expect(f.filter(7, 1)).toBe(7);
  });

  it('filters vectors component-wise', () => {
    const f = new OneEuroFilterVec3();
    expect(f.filter({ x: 1, y: 2, z: 3 }, 0)).toEqual({ x: 1, y: 2, z: 3 });
    const out = f.filter({ x: 2, y: 2, z: 3 }, 1 / 30);
    expect(out.x).toBeGreaterThan(1);
    expect(out.x).toBeLessThan(2);
    expect(out.y).toBe(2);
  });
});

describe('GestureStabilizer', () => {
  it('only switches after the gesture has been held long enough', () => {
    const s = new GestureStabilizer(100);
    expect(s.update('fist', 0)).toBe('none');
    expect(s.update('fist', 50)).toBe('none');
    expect(s.update('fist', 100)).toBe('fist');
    expect(s.current).toBe('fist');
  });

  it('ignores single-frame glitches', () => {
    const s = new GestureStabilizer(100);
    s.update('open', 0);
    s.update('open', 100);
    expect(s.update('fist', 133)).toBe('open');
    expect(s.update('open', 166)).toBe('open');
    expect(s.update('open', 300)).toBe('open');
  });

  it('supports per-gesture hold overrides', () => {
    const s = new GestureStabilizer(100, { peace: 300 });
    s.update('peace', 0);
    expect(s.update('peace', 150)).toBe('none');
    expect(s.update('peace', 300)).toBe('peace');
  });
});
