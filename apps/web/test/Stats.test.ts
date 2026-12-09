import { describe, expect, it } from 'vitest';
import { RollingStats } from '../src/perf/Stats';

describe('RollingStats', () => {
  it('gives nearest-rank percentiles', () => {
    const s = new RollingStats(100);
    for (let i = 1; i <= 100; i++) s.add(i);
    expect(s.percentile(50)).toBe(50);
    expect(s.percentile(95)).toBe(95);
    expect(s.percentile(100)).toBe(100);
    expect(s.percentile(0)).toBe(1);
    expect(s.summary()).toEqual({ p50: 50, p95: 95, n: 100 });
  });

  it('keeps only the latest samples', () => {
    const s = new RollingStats(4);
    for (const v of [100, 100, 100, 100, 1, 2, 3, 4]) s.add(v);
    expect(s.length).toBe(4);
    expect(s.percentile(100)).toBe(4);
  });

  it('sorts numbers as numbers', () => {
    const s = new RollingStats(3);
    [9, 10, 100].forEach((v) => s.add(v));
    expect(s.percentile(50)).toBe(10);
  });

  it('ignores non-finite samples and is NaN when empty', () => {
    const s = new RollingStats(3);
    expect(s.percentile(50)).toBeNaN();
    s.add(NaN);
    s.add(Infinity);
    expect(s.length).toBe(0);
    s.add(5);
    s.clear();
    expect(s.length).toBe(0);
  });
});
