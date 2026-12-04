import { describe, expect, it } from 'vitest';
import { GestureEngine, type HandFrame, type Landmarks } from '../src';
import { place, POSES } from './poses';

const right = (landmarks: Landmarks): HandFrame => ({ landmarks, handedness: 'Right' });
const left = (landmarks: Landmarks): HandFrame => ({ landmarks, handedness: 'Left' });
const FRAME_MS = 1000 / 30;

describe('GestureEngine', () => {
  it('reports no hands when nothing is detected', () => {
    const s = new GestureEngine().update([], 0);
    expect(s.hands).toEqual([]);
    expect(s.primary).toBeNull();
    expect(s.twoHandDistance).toBeNull();
  });

  it('reports a stable gesture after the hold time', () => {
    const engine = new GestureEngine({ holdMs: 100 });
    const open = place(POSES.open);
    let state = engine.update([right(open)], 0);
    expect(state.primary?.rawGesture).toBe('open');
    expect(state.primary?.gesture).toBe('none');
    for (let i = 1; i <= 4; i++) state = engine.update([right(open)], i * FRAME_MS);
    expect(state.primary?.gesture).toBe('open');
    expect(state.primary?.openness).toBeGreaterThan(0.9);
  });

  it('smooths openness when the hand closes', () => {
    const engine = new GestureEngine();
    engine.update([right(place(POSES.open))], 0);
    const s = engine.update([right(place(POSES.fist))], FRAME_MS);
    const o = s.primary?.openness ?? NaN;
    expect(o).toBeLessThan(0.95);
    expect(o).toBeGreaterThan(0.1);
  });

  it('keeps pinch state across frames (hysteresis)', () => {
    const engine = new GestureEngine();
    engine.update([right(place(POSES.pinch))], 0);
    const s = engine.update([right(place(POSES.pinchGap(0.33)))], FRAME_MS);
    expect(s.primary?.pinching).toBe(true);
  });

  it('keeps the primary hand sticky and measures two-hand distance', () => {
    const engine = new GestureEngine();
    const l = place(POSES.open, { center: { x: 0.25, y: 0.6 } });
    const r = place(POSES.open, { center: { x: 0.75, y: 0.6 } });
    let s = engine.update([right(r)], 0);
    expect(s.primary?.handedness).toBe('Right');
    s = engine.update([left(l), right(r)], FRAME_MS);
    expect(s.primary?.handedness).toBe('Right');
    expect(s.hands).toHaveLength(2);
    expect(s.twoHandDistance).toBeCloseTo(0.5, 2);
    s = engine.update([left(l)], 2 * FRAME_MS);
    expect(s.primary?.handedness).toBe('Left');
    expect(s.twoHandDistance).toBeNull();
  });

  it('ignores duplicate detections of the same hand', () => {
    const s = new GestureEngine().update([right(place(POSES.open)), right(place(POSES.fist))], 0);
    expect(s.hands).toHaveLength(1);
    expect(s.hands[0]?.rawGesture).toBe('open');
  });

  it('forgets a hand after it has been lost, restarting its filters', () => {
    const engine = new GestureEngine({ lostTimeoutMs: 200, holdMs: 0 });
    engine.update([right(place(POSES.open))], 0);
    engine.update([], 500);
    const s = engine.update([right(place(POSES.fist))], 533);
    // fresh filters: no smoothing carried over from the open hand
    expect(s.primary?.openness).toBeLessThan(0.15);
  });

  it('can be reset', () => {
    const engine = new GestureEngine({ holdMs: 0 });
    engine.update([right(place(POSES.open))], 0);
    engine.reset();
    const s = engine.update([right(place(POSES.fist))], 10);
    expect(s.primary?.openness).toBeLessThan(0.15);
  });
});
