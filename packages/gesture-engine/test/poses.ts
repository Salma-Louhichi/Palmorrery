/**
 * Synthetic hand poses for tests. Built in a local "palm frame" (units = palm size, y = up,
 * z = towards the camera is negative) and then placed in image space with any rotation/scale/offset.
 */
import type { Landmarks, Vec3 } from '../src';

type P = [number, number, number];

const MCP = {
  index: [-0.3, 0.95, 0] as P,
  middle: [0, 1, 0] as P,
  ring: [0.28, 0.95, 0] as P,
  pinky: [0.52, 0.85, 0] as P,
};

const add = (a: P, b: P): P => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

const extended = (m: P): P[] => [
  m,
  add(m, [0, 0.4, 0]),
  add(m, [0, 0.65, 0]),
  add(m, [0, 0.85, 0]),
];
const curled = (m: P): P[] => [
  m,
  add(m, [0, 0.35, 0]),
  add(m, [0, 0.25, -0.2]),
  add(m, [0, 0.05, -0.15]),
];

const THUMB_OUT: P[] = [
  [-0.3, 0.25, 0],
  [-0.55, 0.45, 0],
  [-0.8, 0.6, 0],
  [-1.0, 0.75, 0],
];
const THUMB_TUCKED: P[] = [
  [-0.3, 0.25, 0],
  [-0.55, 0.45, 0],
  [-0.3, 0.55, -0.1],
  [-0.05, 0.6, -0.15],
];

type FingerShape = 'ext' | 'cur';

function build(
  thumb: P[],
  shapes: [FingerShape, FingerShape, FingerShape, FingerShape],
  indexOverride?: P[],
): P[] {
  const bases = [MCP.index, MCP.middle, MCP.ring, MCP.pinky];
  const fingers = shapes.flatMap((s, i) => {
    if (i === 0 && indexOverride) return indexOverride;
    const m = bases[i] as P;
    return s === 'ext' ? extended(m) : curled(m);
  });
  return [[0, 0, 0], ...thumb, ...fingers];
}

// Index half-bent so its tip meets the thumb tip.
const PINCH_INDEX: P[] = [MCP.index, [-0.35, 1.3, -0.05], [-0.42, 1.4, -0.15], [-0.5, 1.3, -0.25]];
const PINCH_THUMB: P[] = [
  [-0.3, 0.25, 0],
  [-0.55, 0.45, 0],
  [-0.6, 0.85, -0.1],
  [-0.52, 1.27, -0.24],
];

export const POSES = {
  open: build(THUMB_OUT, ['ext', 'ext', 'ext', 'ext']),
  fist: build(THUMB_TUCKED, ['cur', 'cur', 'cur', 'cur']),
  point: build(THUMB_TUCKED, ['ext', 'cur', 'cur', 'cur']),
  peace: build(THUMB_TUCKED, ['ext', 'ext', 'cur', 'cur']),
  pinch: build(PINCH_THUMB, ['ext', 'ext', 'ext', 'ext'], PINCH_INDEX),
  pinchRelaxed: build(PINCH_THUMB, ['ext', 'cur', 'cur', 'cur'], PINCH_INDEX),
  /** A fist whose thumb tip happens to touch the curled index tip: must stay a fist. */
  fistThumbOnIndex: build(
    [...THUMB_TUCKED.slice(0, 3), [-0.28, 1.0, -0.13]],
    ['cur', 'cur', 'cur', 'cur'],
  ),
  /** Thumb and index tips apart by `gap` palm sizes; used for hysteresis tests. */
  pinchGap: (gap: number) =>
    build(
      [...PINCH_THUMB.slice(0, 3), add(PINCH_INDEX[3] as P, [-gap, 0, 0])],
      ['ext', 'ext', 'ext', 'ext'],
      PINCH_INDEX,
    ),
};

export interface Placement {
  /** In-plane rotation, radians, counter-clockwise in the local frame. */
  roll?: number;
  /** Rotation about the vertical axis (hand turning left/right), radians. */
  yaw?: number;
  /** Palm size in image units. */
  size?: number;
  center?: { x: number; y: number };
}

/** Places a local pose into MediaPipe image space (x right, y down, [0,1]). */
export function place(
  points: P[],
  { roll = 0, yaw = 0, size = 0.15, center = { x: 0.5, y: 0.6 } }: Placement = {},
): Landmarks {
  return points.map(([x0, y0, z0]): Vec3 => {
    const x1 = x0 * Math.cos(yaw) + z0 * Math.sin(yaw);
    const z1 = -x0 * Math.sin(yaw) + z0 * Math.cos(yaw);
    const x2 = x1 * Math.cos(roll) - y0 * Math.sin(roll);
    const y2 = x1 * Math.sin(roll) + y0 * Math.cos(roll);
    return { x: center.x + size * x2, y: center.y - size * y2, z: size * z1 };
  });
}
