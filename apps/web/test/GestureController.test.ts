import { describe, expect, it, vi } from 'vitest';
import type { Gesture, GestureState, HandState, Vec3 } from '@palmorrery/gesture-engine';
import {
  DEFAULT_TUNING,
  GestureController,
  twistRate,
  type SceneActions,
} from '../src/controller/GestureController';

/** Identity-ish screen mapping: normalized → 1000×1000 px. */
const toScreen = (p: Vec3) => ({ x: p.x * 1000, y: p.y * 1000 });

function fakeScene(overrides: Partial<SceneActions> = {}) {
  return {
    setExplodeTarget: vi.fn(),
    rotateBy: vi.fn(),
    cameraDistance: 100,
    setCameraDistance: vi.fn(),
    partAt: vi.fn((): string | null => 'mars'),
    select: vi.fn(),
    pullOut: vi.fn(),
    release: vi.fn(),
    nextModel: vi.fn(),
    scrubTime: vi.fn(),
    ...overrides,
  };
}

function hand(gesture: Gesture, extra: Partial<HandState> = {}): HandState {
  return {
    handedness: 'Right',
    gesture,
    rawGesture: gesture,
    openness: 0.6,
    roll: 0,
    pinchDistance: 1,
    pinching: gesture === 'pinch',
    palmCenter: { x: 0.5, y: 0.5, z: 0 },
    indexTip: { x: 0.5, y: 0.4, z: 0 },
    pinchPoint: { x: 0.3, y: 0.6, z: 0 },
    features: {} as HandState['features'],
    ...extra,
  };
}

function state(h: HandState | null, twoHandDistance: number | null = null): GestureState {
  return { timestamp: 0, hands: h ? [h] : [], primary: h, twoHandDistance };
}

describe('GestureController', () => {
  it('hides the cursor and does nothing without a hand', () => {
    const scene = fakeScene();
    const c = new GestureController(scene);
    expect(c.update(state(null), 0.016, toScreen).mode).toBe('hidden');
    expect(scene.setExplodeTarget).not.toHaveBeenCalled();
  });

  it('maps openness to the exploded view', () => {
    const scene = fakeScene();
    const c = new GestureController(scene);
    c.update(state(hand('open', { openness: 0.9 })), 0.016, toScreen);
    expect(scene.setExplodeTarget).toHaveBeenLastCalledWith(1);
    c.update(state(hand('none', { openness: 0.6 })), 0.016, toScreen);
    expect(scene.setExplodeTarget).toHaveBeenLastCalledWith(expect.closeTo(0.5, 5));
  });

  it('assembles on a fist', () => {
    const scene = fakeScene();
    new GestureController(scene).update(state(hand('fist')), 0.016, toScreen);
    expect(scene.setExplodeTarget).toHaveBeenLastCalledWith(0);
  });

  it('spins only when the open hand is tilted past the deadzone', () => {
    const scene = fakeScene();
    const c = new GestureController(scene);
    c.update(state(hand('open', { roll: 0.1 })), 0.1, toScreen);
    expect(scene.rotateBy).not.toHaveBeenCalled();
    c.update(state(hand('open', { roll: 0.8 })), 0.1, toScreen);
    expect(scene.rotateBy).toHaveBeenCalledWith(expect.closeTo(0.5 * 1.6 * 0.1, 6), 0);
  });

  it('selects the part under the fingertip when pointing', () => {
    const scene = fakeScene();
    const cursor = new GestureController(scene).update(state(hand('point')), 0.016, toScreen);
    expect(cursor).toEqual({ mode: 'point', x: 500, y: 400 });
    expect(scene.partAt).toHaveBeenCalledWith(500, 400);
    expect(scene.select).toHaveBeenCalledWith('mars');
  });

  it('grabs the part under the pinch, drags it, and releases it', () => {
    const scene = fakeScene();
    const c = new GestureController(scene);
    c.update(state(hand('pinch')), 0.016, toScreen);
    expect(scene.partAt).toHaveBeenCalledWith(300, 600);
    expect(scene.pullOut).toHaveBeenLastCalledWith('mars', 300, 600);

    // The grabbed part follows the pinch, without picking again.
    const moved = c.update(
      state(hand('pinch', { pinchPoint: { x: 0.7, y: 0.2, z: 0 } })),
      0.016,
      toScreen,
    );
    expect(moved).toEqual({ mode: 'pinch', x: 700, y: 200 });
    expect(scene.partAt).toHaveBeenCalledTimes(1);
    expect(scene.pullOut).toHaveBeenLastCalledWith('mars', 700, 200);

    c.update(state(hand('open')), 0.016, toScreen);
    expect(scene.release).toHaveBeenCalledTimes(1);
  });

  it('ignores a pinch that starts on empty space', () => {
    const scene = fakeScene({ partAt: vi.fn(() => null) });
    const c = new GestureController(scene);
    c.update(state(hand('pinch')), 0.016, toScreen);
    c.update(state(hand('pinch')), 0.016, toScreen);
    expect(scene.pullOut).not.toHaveBeenCalled();
    c.update(state(hand('open')), 0.016, toScreen);
    expect(scene.release).not.toHaveBeenCalled();
  });

  it('releases a grabbed part when the hand is lost', () => {
    const scene = fakeScene();
    const c = new GestureController(scene);
    c.update(state(hand('pinch')), 0.016, toScreen);
    c.update(state(null), 0.016, toScreen);
    expect(scene.release).toHaveBeenCalledTimes(1);
  });

  it('switches model once per peace sign', () => {
    const scene = fakeScene();
    const c = new GestureController(scene);
    c.update(state(hand('peace')), 0.016, toScreen);
    c.update(state(hand('peace')), 0.016, toScreen);
    expect(scene.nextModel).toHaveBeenCalledTimes(1);
    c.update(state(hand('open')), 0.016, toScreen);
    c.update(state(hand('peace')), 0.016, toScreen);
    expect(scene.nextModel).toHaveBeenCalledTimes(2);
  });

  it('zooms relative to the distance between two hands', () => {
    const scene = fakeScene();
    const c = new GestureController(scene);
    c.update(state(hand('open'), 0.4), 0.016, toScreen);
    c.update(state(hand('open'), 0.8), 0.016, toScreen);
    expect(scene.setCameraDistance).toHaveBeenLastCalledWith(50);
    expect(scene.setExplodeTarget).not.toHaveBeenCalled();
  });

  it('keeps a zoom made with the wheel instead of snapping back to the two-hand zoom', () => {
    // A scene whose distance really changes, like the real camera.
    const scene = fakeScene();
    vi.mocked(scene.setCameraDistance).mockImplementation(
      (d: number) => (scene.cameraDistance = d),
    );
    const c = new GestureController(scene);
    c.update(state(hand('open'), 0.4), 0.016, toScreen);
    expect(scene.cameraDistance).toBe(100);

    scene.cameraDistance = 60; // the user zooms in with the wheel, hands still in view
    c.update(state(hand('open'), 0.4), 0.016, toScreen);
    expect(scene.cameraDistance).toBe(60);

    c.update(state(hand('open'), 0.8), 0.016, toScreen); // hands apart: zoom in from there
    expect(scene.cameraDistance).toBe(30);
  });

  describe('fist twist (time)', () => {
    const deg = Math.PI / 180;

    it('ignores the small roll of a still or moving fist', () => {
      expect(twistRate(0)).toBe(0);
      expect(twistRate(19 * deg)).toBe(0);
      expect(twistRate(-24 * deg)).toBe(0);
    });

    it('runs from 1 day/s past the deadzone up to 10 years/s at 90°', () => {
      expect(Math.abs(twistRate(25.01 * deg))).toBeCloseTo(1, 1);
      expect(Math.abs(twistRate(90 * deg))).toBeCloseTo(DEFAULT_TUNING.twistMaxDaysPerSecond, 6);
      expect(Math.abs(twistRate(150 * deg))).toBeCloseTo(DEFAULT_TUNING.twistMaxDaysPerSecond, 6);
      const mid = Math.abs(twistRate(57.5 * deg));
      expect(mid).toBeGreaterThan(30);
      expect(mid).toBeLessThan(100);
    });

    it('goes forward for clockwise on screen (a decreasing roll in the mirrored image)', () => {
      expect(twistRate(-60 * deg)).toBeGreaterThan(0);
      expect(twistRate(60 * deg)).toBeLessThan(0);
    });

    it('measures the turn from where the fist closed, not from upright', () => {
      const scene = fakeScene();
      const c = new GestureController(scene);
      // A fist that starts already tilted by 40° does not move time…
      c.update(state(hand('fist', { roll: 40 * deg })), 0.016, toScreen);
      c.update(state(hand('fist', { roll: 45 * deg })), 0.016, toScreen);
      expect(scene.scrubTime).not.toHaveBeenCalled();
      // …until it turns 25° more from there.
      c.update(state(hand('fist', { roll: 0 })), 0.016, toScreen);
      expect(scene.scrubTime).toHaveBeenLastCalledWith(expect.any(Number));
      expect(vi.mocked(scene.scrubTime).mock.lastCall?.[0]).toBeGreaterThan(0);
      expect(scene.setExplodeTarget).toHaveBeenLastCalledWith(0);
    });

    it('stops time travel when the fist turns back, opens or the hand leaves', () => {
      const scene = fakeScene();
      const c = new GestureController(scene);
      c.update(state(hand('fist', { roll: 0 })), 0.016, toScreen);
      c.update(state(hand('fist', { roll: -1 })), 0.016, toScreen);
      c.update(state(hand('fist', { roll: 0 })), 0.016, toScreen);
      expect(scene.scrubTime).toHaveBeenLastCalledWith(null);

      c.update(state(hand('fist', { roll: -1 })), 0.016, toScreen);
      c.update(state(hand('open')), 0.016, toScreen);
      expect(scene.scrubTime).toHaveBeenLastCalledWith(null);

      c.update(state(hand('fist', { roll: 0 })), 0.016, toScreen);
      c.update(state(hand('fist', { roll: 1 })), 0.016, toScreen);
      expect(vi.mocked(scene.scrubTime).mock.lastCall?.[0]).toBeLessThan(0);
      c.update(state(null), 0.016, toScreen);
      expect(scene.scrubTime).toHaveBeenLastCalledWith(null);
      const calls = vi.mocked(scene.scrubTime).mock.calls.length;
      c.update(state(null), 0.016, toScreen);
      expect(vi.mocked(scene.scrubTime).mock.calls.length).toBe(calls);
    });
  });
});
