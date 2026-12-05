const TWO_PI = Math.PI * 2;

/** Wraps an angle in radians to (−π, π]. */
export function wrapPi(angle: number): number {
  const a = angle % TWO_PI;
  if (a > Math.PI) return a - TWO_PI;
  if (a <= -Math.PI) return a + TWO_PI;
  return a;
}

export interface KeplerSolution {
  /** Eccentric anomaly, radians. */
  E: number;
  iterations: number;
}

/**
 * Solves Kepler's equation M = E − e·sin E for the eccentric anomaly E with Newton–Raphson.
 * Works for any elliptical orbit (0 ≤ e < 1), including very eccentric ones.
 *
 * @param M mean anomaly, radians
 * @param e eccentricity
 * @param tolerance stop when the step is smaller than this, radians
 */
export function solveKepler(M: number, e: number, tolerance = 1e-8): KeplerSolution {
  if (!(e >= 0 && e < 1)) throw new RangeError(`Eccentricity must be in [0, 1), got ${e}`);
  const m = wrapPi(M);
  // Starting at π for very eccentric orbits keeps Newton from overshooting near perihelion.
  let E = e < 0.8 ? m + e * Math.sin(m) : Math.PI * Math.sign(m || 1);
  for (let i = 1; i <= 50; i++) {
    const step = (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E));
    E -= step;
    if (Math.abs(step) < tolerance) return { E: E + (M - m), iterations: i };
  }
  throw new Error(`Kepler's equation did not converge (M=${M}, e=${e})`);
}

/** True anomaly (radians) from the eccentric anomaly. */
export const trueAnomaly = (E: number, e: number): number =>
  2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2));
