import { describe, expect, it } from 'vitest';
import { AdaptiveQuality } from '../src/perf/Quality';

/** Runs readings through a device whose frame rate depends on the resolution scale. */
function run(fpsAt: (scale: number) => number, readings = 60) {
  const applied: number[] = [];
  const q = new AdaptiveQuality((s) => applied.push(s));
  for (let i = 0; i < readings; i++) q.sample(fpsAt(q.scale));
  return { q, applied };
}

describe('AdaptiveQuality', () => {
  it('leaves a fast device alone', () => {
    expect(run(() => 60).applied).toEqual([]);
  });

  it('steps down until the scene is smooth, and stays there', () => {
    const { q, applied } = run((s) => (s === 1 ? 28 : 55));
    expect(applied).toEqual([0.75]);
    expect(q.scale).toBe(0.75);
  });

  it('goes to the lowest level on a very slow device', () => {
    expect(run((s) => 12 / s).applied).toEqual([0.75, 0.55]);
  });

  it('undoes a step that does not help (30 fps low-power mode)', () => {
    const { q, applied } = run(() => 30);
    expect(applied).toEqual([0.75, 1]);
    expect(q.scale).toBe(1);
  });

  it('ignores a short stutter', () => {
    const applied: number[] = [];
    const q = new AdaptiveQuality((s) => applied.push(s));
    for (const fps of [60, 20, 20, 60, 20, 20, 60]) q.sample(fps);
    expect(applied).toEqual([]);
  });

  it('forgets slow readings after a pause', () => {
    const applied: number[] = [];
    const q = new AdaptiveQuality((s) => applied.push(s));
    for (let i = 0; i < 3; i++) q.sample(10);
    q.pause(1);
    for (let i = 0; i < 4; i++) q.sample(10); // one skipped, three slow
    expect(applied).toEqual([]);
  });
});
