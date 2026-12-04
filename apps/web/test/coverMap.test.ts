import { describe, expect, it } from 'vitest';
import { coverMap } from '../src/tracking/coverMap';

describe('coverMap', () => {
  it('maps the video centre to the screen centre', () => {
    const map = coverMap({ width: 640, height: 480 }, { width: 1920, height: 1080 });
    expect(map({ x: 0.5, y: 0.5 })).toEqual({ x: 960, y: 540 });
  });

  it('mirrors horizontally like a selfie view', () => {
    const map = coverMap({ width: 640, height: 480 }, { width: 640, height: 480 });
    expect(map({ x: 0, y: 0 })).toEqual({ x: 640, y: 0 });
    expect(map({ x: 1, y: 1 })).toEqual({ x: 0, y: 480 });
  });

  it('crops like object-fit: cover on a wide screen', () => {
    // 4:3 video on a 16:9 screen: scaled to full width, top and bottom cropped.
    const map = coverMap({ width: 640, height: 480 }, { width: 1600, height: 900 }, false);
    const top = map({ x: 0, y: 0 });
    expect(top.x).toBe(0);
    expect(top.y).toBeCloseTo((900 - 1200) / 2, 6);
  });

  it('crops like object-fit: cover on a tall screen', () => {
    const map = coverMap({ width: 640, height: 480 }, { width: 400, height: 800 }, false);
    const left = map({ x: 0, y: 0 });
    expect(left.y).toBe(0);
    expect(left.x).toBeCloseTo((400 - (640 * 800) / 480) / 2, 6);
  });
});
