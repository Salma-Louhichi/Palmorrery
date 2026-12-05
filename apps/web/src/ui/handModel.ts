import type { Vec3 } from '@palmorrery/gesture-engine';

/**
 * A small posable hand that produces the same 21 landmarks as MediaPipe (wrist at the
 * origin, y pointing down, palm facing the camera). The animated gesture demos draw it,
 * and the tests feed it to the real gesture classifier, so every demo is guaranteed to
 * show a hand the app actually recognises.
 */
export interface HandParams {
  /** Curl per finger, 0 = straight to 1 = fully curled: thumb, index, middle, ring, pinky. */
  curl: readonly [number, number, number, number, number];
  /** 0 = fingers together, 1 = spread apart. */
  spread: number;
  /** 0–1: brings the thumb tip onto the index tip. */
  pinch: number;
  /** Rotation around the palm centre in the image plane, radians (positive = clockwise). */
  roll: number;
}

export const OPEN: HandParams = { curl: [0, 0, 0, 0, 0], spread: 0.7, pinch: 0, roll: 0 };

const deg = Math.PI / 180;

/** Knuckle (MCP) positions and segment lengths for index, middle, ring, pinky. */
const FINGERS = [
  { mcp: [-0.32, -0.92], bones: [0.42, 0.26, 0.22], angle: -90, splay: -12 },
  { mcp: [-0.06, -1.0], bones: [0.47, 0.29, 0.24], angle: -90, splay: -2 },
  { mcp: [0.18, -0.95], bones: [0.44, 0.27, 0.22], angle: -90, splay: 8 },
  { mcp: [0.38, -0.8], bones: [0.34, 0.21, 0.19], angle: -90, splay: 18 },
] as const;

/** How far each joint (MCP, PIP, DIP) bends at full curl, in degrees. */
const FINGER_BEND = [80, 105, 70] as const;

const THUMB_CMC: Vec3 = { x: -0.28, y: -0.22, z: 0 };
const THUMB_BONES = [0.38, 0.32, 0.28] as const;
const THUMB_ANGLE = -128;
/** In-plane and towards-the-palm bend of the thumb joints at full curl, degrees. */
const THUMB_SWING = [40, 60, 55] as const;
const THUMB_FOLD = [15, 35, 35] as const;

/** The hand rolls around the middle of the palm, so it stays in place while tilting. */
const PALM_CENTRE_Y = -0.75;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  z: lerp(a.z, b.z, t),
});

/** Walks a chain of bones: each joint bends the finger towards the camera (out of the image). */
function chain(
  start: Vec3,
  angle: number,
  bones: readonly number[],
  swing: readonly number[],
  fold: readonly number[],
): Vec3[] {
  const points: Vec3[] = [];
  let p = start;
  let a = angle;
  let theta = 0;
  bones.forEach((len, i) => {
    a += swing[i] ?? 0;
    theta += fold[i] ?? 0;
    p = {
      x: p.x + len * Math.cos(a) * Math.cos(theta),
      y: p.y + len * Math.sin(a) * Math.cos(theta),
      z: p.z - len * Math.sin(theta),
    };
    points.push(p);
  });
  return points;
}

/** The 21 landmarks for a pose. */
export function handLandmarks(p: HandParams): Vec3[] {
  const [thumbCurl, ...fingerCurls] = p.curl;
  const wrist: Vec3 = { x: 0, y: 0, z: 0 };

  const fingers = FINGERS.map((f, i) => {
    const c = fingerCurls[i] ?? 0;
    const mcp: Vec3 = { x: f.mcp[0], y: f.mcp[1], z: 0 };
    const angle = (f.angle + f.splay * p.spread) * deg;
    const bend = FINGER_BEND.map((b) => b * c * deg);
    return [mcp, ...chain(mcp, angle, f.bones, [0, 0, 0], bend)];
  });

  const thumb = chain(
    THUMB_CMC,
    THUMB_ANGLE * deg,
    THUMB_BONES,
    THUMB_SWING.map((s) => s * thumbCurl * deg),
    THUMB_FOLD.map((f) => f * thumbCurl * deg),
  );

  // Pinch: the thumb tip meets the index tip, and the thumb's middle joint follows part way.
  const indexTip = fingers[0]?.[3];
  if (p.pinch > 0 && indexTip && thumb[2] && thumb[1] && thumb[0]) {
    const meet: Vec3 = { x: indexTip.x - 0.02, y: indexTip.y + 0.04, z: indexTip.z };
    thumb[2] = mix(thumb[2], meet, p.pinch);
    thumb[1] = mix(thumb[1], mix(thumb[0], meet, 0.55), p.pinch * 0.8);
  }

  const points = [wrist, THUMB_CMC, ...thumb, ...fingers.flat()];
  const cos = Math.cos(p.roll);
  const sin = Math.sin(p.roll);
  const cy = PALM_CENTRE_Y;
  return points.map((q) => ({
    x: q.x * cos - (q.y - cy) * sin,
    y: q.x * sin + (q.y - cy) * cos + cy,
    z: q.z,
  }));
}

// ---- Animated demos --------------------------------------------------------

export type DemoName =
  'open' | 'fist' | 'tilt' | 'twist' | 'point' | 'pinch' | 'peace' | 'two-hands';

/** One hand to draw: its pose, plus where it sits in the icon. */
export interface DemoHand {
  params: HandParams;
  dx: number;
  dy: number;
  scale: number;
  /** Draw mirrored (a left hand). */
  mirror: boolean;
}

/** 0 → 1 → 0 over `period` seconds, easing in and out, holding briefly at both ends. */
function wave(t: number, period: number): number {
  const s = 0.5 - 0.5 * Math.cos(((t % period) / period) * Math.PI * 2);
  return Math.min(1, Math.max(0, (s - 0.12) / 0.76));
}

const hand = (params: HandParams, extra: Partial<DemoHand> = {}): DemoHand => ({
  params,
  dx: 0,
  dy: 0,
  scale: 1,
  mirror: false,
  ...extra,
});

/** The pose of a demo at time `t` (seconds). */
export function demoFrame(name: DemoName, t: number): DemoHand[] {
  switch (name) {
    case 'open': {
      // Slowly opens from a fist.
      const c = 1 - wave(t, 4.2);
      return [hand({ ...OPEN, curl: [c, c, c, c, c], spread: 0.7 * (1 - c) })];
    }
    case 'fist': {
      // Closes into a fist and holds it.
      const c = wave(t, 2.6);
      return [hand({ ...OPEN, curl: [c, c, c, c, c], spread: 0.7 * (1 - c) })];
    }
    case 'tilt': {
      // The whole hand turns onto its side, about 80° one way, holds, then the other way.
      const s = Math.sin((t / 5) * Math.PI * 2);
      const roll = 1.4 * Math.sign(s) * Math.min(1, Math.abs(s) * 1.4);
      return [hand({ ...OPEN, roll }, { scale: 0.82, dy: -0.2 })];
    }
    case 'twist': {
      // A fist turned like a dial: clockwise runs time forward, anticlockwise back.
      const roll = 0.9 * Math.sin((t / 4) * Math.PI * 2);
      return [hand({ curl: [1, 1, 1, 1, 1], spread: 0, pinch: 0, roll }, { dy: -0.1 })];
    }
    case 'point': {
      // Index finger up, tapping towards a part.
      const tap = wave(t, 1.6);
      return [
        hand(
          { curl: [0.85, 0, 1, 1, 1], spread: 0.2, pinch: 0, roll: -0.08 },
          { dx: tap * 0.12, dy: -tap * 0.1 },
        ),
      ];
    }
    case 'pinch': {
      // Thumb and index close together, then drag the "part" out to the side.
      const close = wave(t, 2.8);
      const drag = Math.max(0, close - 0.6) / 0.4;
      return [
        hand(
          { curl: [0.25, 0.4, 0.15, 0.2, 0.25], spread: 0.5, pinch: close, roll: -0.25 },
          { dx: drag * 0.2, dy: -drag * 0.1 },
        ),
      ];
    }
    case 'peace': {
      const wag = Math.sin((t / 1.4) * Math.PI * 2);
      return [hand({ curl: [0.85, 0, 0, 1, 1], spread: 1.2, pinch: 0, roll: 0.12 * wag })];
    }
    case 'two-hands': {
      // Two open hands moving apart: zoom in.
      const apart = 0.2 + 0.25 * wave(t, 3);
      const params: HandParams = { ...OPEN, spread: 0.4 };
      return [
        hand(params, { dx: -0.4 - apart, scale: 0.5, mirror: true }),
        hand(params, { dx: 0.4 + apart, scale: 0.5 }),
      ];
    }
  }
}

/** A frame that shows the gesture clearly, for reduced-motion users. */
export const DEMO_STILL: Record<DemoName, number> = {
  open: 2.1,
  fist: 1.3,
  tilt: 1.25,
  twist: 1,
  point: 0,
  pinch: 1.4,
  peace: 0,
  'two-hands': 1.5,
};
