import { describe, expect, it } from 'vitest';
import { benchRow, perfLine, type BenchReport } from '../src/perf/report';

const frame = { p50: 16.66, p95: 18.2, n: 100 };
const tracking = {
  mode: 'worker' as const,
  delegate: 'GPU',
  inference: { p50: 9.13, p95: 12.5, n: 50 },
  latency: { p50: 47.6, p95: 61.2, n: 50 },
};

describe('perfLine', () => {
  it('starts with the frame rate, and adds tracking when the camera is on', () => {
    expect(perfLine(59.7, frame, null)).toBe('60 fps · frame 16.7 ms (p95 18.2 ms)');
    expect(perfLine(60, frame, tracking)).toBe(
      '60 fps · frame 16.7 ms (p95 18.2 ms) · tracking 9.1 ms in a worker (GPU) · camera→scene 47.6 ms',
    );
    expect(perfLine(60, frame, { ...tracking, mode: 'main' })).toContain('on the main thread');
  });

  it('shows a dash before there are samples', () => {
    expect(perfLine(0, { p50: NaN, p95: NaN, n: 0 }, null)).toBe('0 fps · frame – (p95 –)');
  });
});

describe('benchRow', () => {
  const report: BenchReport = {
    userAgent: 'test',
    gpu: 'Apple M1',
    devicePixelRatio: 2,
    viewport: '1440×900',
    particles: 182_400,
    seconds: 10,
    fps: 60.1,
    frameMs: frame,
    tracking,
  };

  it('makes a Markdown table row', () => {
    expect(benchRow(report)).toBe(
      '| Apple M1 | 1440×900 @2x | 182,400 | 60 | 16.7 ms / 18.2 ms | worker, GPU | 9.1 ms / 12.5 ms | 47.6 ms / 61.2 ms |',
    );
  });

  it('marks tracking as off without a camera', () => {
    expect(benchRow({ ...report, tracking: null })).toContain('| off | – | – |');
  });
});
