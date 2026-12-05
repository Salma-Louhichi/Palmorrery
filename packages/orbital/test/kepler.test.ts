import { describe, expect, it } from 'vitest';
import { solveKepler, trueAnomaly, wrapPi } from '../src';

const residual = (E: number, e: number, M: number) => E - e * Math.sin(E) - M;

describe('wrapPi', () => {
  it('wraps angles into (−π, π]', () => {
    expect(wrapPi(0)).toBe(0);
    expect(wrapPi(Math.PI)).toBeCloseTo(Math.PI);
    expect(wrapPi(-Math.PI)).toBeCloseTo(Math.PI);
    expect(wrapPi(3 * Math.PI + 0.5)).toBeCloseTo(-Math.PI + 0.5);
    expect(wrapPi(-7)).toBeCloseTo(-7 + 2 * Math.PI);
  });
});

describe('solveKepler', () => {
  it('returns the mean anomaly for a circle', () => {
    expect(solveKepler(1.234, 0).E).toBeCloseTo(1.234, 12);
  });

  it.each([0.0167, 0.2056, 0.5, 0.8, 0.95, 0.99, 0.999])(
    'solves the equation to 1e-8 for e = %s',
    (e) => {
      for (let M = -Math.PI; M <= Math.PI; M += 0.05) {
        const { E, iterations } = solveKepler(M, e);
        expect(Math.abs(residual(E, e, M))).toBeLessThan(1e-8);
        expect(iterations).toBeLessThan(50);
      }
    },
  );

  it('keeps the number of turns of the mean anomaly', () => {
    const M = 10 * Math.PI + 0.3;
    const { E } = solveKepler(M, 0.3);
    expect(Math.abs(residual(E, 0.3, M))).toBeLessThan(1e-8);
  });

  it('converges in a few steps for planets', () => {
    expect(solveKepler(2, 0.2056).iterations).toBeLessThanOrEqual(5);
  });

  it('rejects orbits that are not ellipses', () => {
    expect(() => solveKepler(1, 1)).toThrow(RangeError);
    expect(() => solveKepler(1, -0.1)).toThrow(RangeError);
    expect(() => solveKepler(1, Number.NaN)).toThrow(RangeError);
  });
});

describe('trueAnomaly', () => {
  it('matches the eccentric anomaly at perihelion, aphelion and on a circle', () => {
    expect(trueAnomaly(0, 0.5)).toBeCloseTo(0);
    expect(Math.abs(trueAnomaly(Math.PI, 0.5))).toBeCloseTo(Math.PI);
    expect(trueAnomaly(1, 0)).toBeCloseTo(1);
  });

  it('runs ahead of the eccentric anomaly on the way out from perihelion', () => {
    expect(trueAnomaly(1, 0.5)).toBeGreaterThan(1);
  });
});
