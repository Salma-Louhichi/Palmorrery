import type { Vec3 } from './types';

export const vec = (x = 0, y = 0, z = 0): Vec3 => ({ x, y, z });
export const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const scale = (a: Vec3, s: number): Vec3 => ({ x: a.x * s, y: a.y * s, z: a.z * s });
export const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const length = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);
export const distance = (a: Vec3, b: Vec3): number => length(sub(a, b));
export const distance2D = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.y - b.y);

export function normalize(a: Vec3): Vec3 {
  const len = length(a);
  return len < 1e-9 ? vec() : scale(a, 1 / len);
}

export function mean(points: readonly Vec3[]): Vec3 {
  if (points.length === 0) return vec();
  const sum = points.reduce(add, vec());
  return scale(sum, 1 / points.length);
}

export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Linearly maps v from [lo, hi] to [0, 1], clamped. */
export const remap01 = (v: number, lo: number, hi: number): number => clamp01((v - lo) / (hi - lo));

export const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
