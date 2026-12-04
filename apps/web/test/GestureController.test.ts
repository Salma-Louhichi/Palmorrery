import { describe, expect, it, vi } from 'vitest';
import type { Gesture, GestureState, HandState } from '@palmorrery/gesture-engine';
import { GestureController, type SceneActions } from '../src/controller/GestureController';

const VIEWPORT = { width: 1000, height: 800 };

function fakeScene(overrides: Partial<SceneActions> = {}) {
  const scene = {
    setExplodeTarget: vi.fn(),
    rotateBy: vi.fn(),
    cameraDistance: 100,
    setCameraDistance: vi.fn(),
    nearestOnScreen: vi.fn(() => 'mars'),
    select: vi.fn(),
    togglePlay: vi.fn(),
    ...overrides,
  };
  return scene;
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
    expect(c.update(state(null), 0.016, VIEWPORT).visible).toBe(false);
    expect(scene.setExplodeTarget).not.toHaveBeenCalled();
  });

  it('maps openness to orbit spread', () => {
    const scene = fakeScene();
    const c = new GestureController(scene);
    c.update(state(hand('open', { openness: 0.9 })), 0.016, VIEWPORT);
    expect(scene.setExplodeTarget).toHaveBeenLastCalledWith(1);
    c.update(state(hand('none', { openness: 0.6 })), 0.016, VIEWPORT);
    expect(scene.setExplodeTarget).toHaveBeenLastCalledWith(expect.closeTo(0.5, 5));
  });

  it('assembles the system on a fist', () => {
    const scene = fakeScene();
    new GestureController(scene).update(state(hand('fist')), 0.016, VIEWPORT);
    expect(scene.setExplodeTarget).toHaveBeenLastCalledWith(0);
  });

  it('spins only when the open hand is tilted past the deadzone', () => {
    const scene = fakeScene();
    const c = new GestureController(scene);
    c.update(state(hand('open', { roll: 0.1 })), 0.1, VIEWPORT);
    expect(scene.rotateBy).not.toHaveBeenCalled();
    c.update(state(hand('open', { roll: 0.8 })), 0.1, VIEWPORT);
    expect(scene.rotateBy).toHaveBeenCalledWith(expect.closeTo(0.5 * 1.6 * 0.1, 6), 0);
  });

  it('rotates by dragging while pinching (mirrored x)', () => {
    const scene = fakeScene();
    const c = new GestureController(scene);
    c.update(state(hand('pinch', { palmCenter: { x: 0.5, y: 0.5, z: 0 } })), 0.016, VIEWPORT);
    expect(scene.rotateBy).not.toHaveBeenCalled();
    // Moving left in camera space = moving right for the user.
    c.update(state(hand('pinch', { palmCenter: { x: 0.4, y: 0.6, z: 0 } })), 0.016, VIEWPORT);
    const [dYaw, dTilt] = vi.mocked(scene.rotateBy).mock.calls[0] ?? [];
    expect(dYaw).toBeCloseTo(0.1 * 5, 6);
    expect(dTilt).toBeCloseTo(0.1 * 3, 6);
  });

  it('selects the body nearest the fingertip when pointing', () => {
    const scene = fakeScene();
    const cursor = new GestureController(scene).update(
      state(hand('point', { indexTip: { x: 0.25, y: 0.5, z: 0 } })),
      0.016,
      VIEWPORT,
    );
    // x = mirrored 0.75, then gain 1.5 around centre = 0.875
    expect(cursor.x).toBeCloseTo(875, 6);
    expect(cursor.y).toBeCloseTo(400, 6);
    expect(scene.nearestOnScreen).toHaveBeenCalledWith(cursor.x, cursor.y, 90);
    expect(scene.select).toHaveBeenCalledWith('mars');
  });

  it('toggles play once per peace sign', () => {
    const scene = fakeScene();
    const c = new GestureController(scene);
    c.update(state(hand('peace')), 0.016, VIEWPORT);
    c.update(state(hand('peace')), 0.016, VIEWPORT);
    expect(scene.togglePlay).toHaveBeenCalledTimes(1);
    c.update(state(hand('open')), 0.016, VIEWPORT);
    c.update(state(hand('peace')), 0.016, VIEWPORT);
    expect(scene.togglePlay).toHaveBeenCalledTimes(2);
  });

  it('zooms relative to the distance between two hands', () => {
    const scene = fakeScene();
    const c = new GestureController(scene);
    c.update(state(hand('open'), 0.4), 0.016, VIEWPORT);
    c.update(state(hand('open'), 0.8), 0.016, VIEWPORT);
    expect(scene.setCameraDistance).toHaveBeenLastCalledWith(50);
    expect(scene.setExplodeTarget).not.toHaveBeenCalled();
  });
});
