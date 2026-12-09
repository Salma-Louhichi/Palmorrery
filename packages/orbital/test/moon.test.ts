import { describe, expect, it } from 'vitest';
import fixtures from './fixtures/horizons-moon.json';
import { deltaT, eclipticAngles, length, moon, moonDirection } from '../src';

const positions = fixtures.positions;

function errors(p: (typeof positions)[number]) {
  const m = moon(new Date(`${p.date}Z`));
  const ref = eclipticAngles(p);
  const dLon = Math.abs(m.longitude - ref.longitude);
  return {
    lon: Math.min(dLon, 360 - dLon) * 3600,
    lat: Math.abs(m.latitude - ref.latitude) * 3600,
    km: Math.abs(m.distanceKm - length(p)),
  };
}

describe('Moon against NASA JPL Horizons', () => {
  it('has 24 positions over 1900–2050', () => {
    expect(positions.length).toBe(24);
    expect(positions[0]?.date.startsWith('1900')).toBe(true);
    expect(positions.at(-1)?.date.startsWith('2049')).toBe(true);
  });

  // The 52 main terms kept here measure 25″ in longitude, 36″ in latitude and 18 km at worst:
  // limits a little above that, all under a 40th of the Moon's width (1,870″).
  it.each(positions)('$date', (p) => {
    const e = errors(p);
    expect(e.lon).toBeLessThan(35);
    expect(e.lat).toBeLessThan(45);
    expect(e.km).toBeLessThan(25);
  });
});

describe('moonDirection', () => {
  it('is a unit vector pointing at the longitude and latitude', () => {
    const d = moonDirection({ longitude: 90, latitude: 30, distanceKm: 384_400 });
    expect(length(d)).toBeCloseTo(1, 12);
    expect(d.x).toBeCloseTo(0, 12);
    expect(d.y).toBeCloseTo(Math.cos(Math.PI / 6), 12);
    expect(d.z).toBeCloseTo(0.5, 12);
  });
});

describe('deltaT', () => {
  // Measured values (IERS) and NASA's tabulated ones, seconds.
  it.each([
    [1900, -2.8, 1],
    [1925, 23.6, 1],
    [1950, 29.1, 1],
    [1969.5, 40.0, 1.5],
    [1990, 56.9, 1],
    [2000, 63.8, 1],
    [2020, 69.4, 2.5],
    [1820, -20 + 0, 13],
    [2100, 202, 15],
  ])('%s is about %s s', (year, expected, tolerance) => {
    expect(Math.abs(deltaT(year) - expected)).toBeLessThan(tolerance);
  });

  it('is continuous across the joins between polynomials', () => {
    // (Before 1900 the long-term parabola takes over, 3 s off: 3 s of lunar motion is 1.6″.)
    for (const year of [1920, 1941, 1961, 1986, 2005, 2050, 2150]) {
      expect(Math.abs(deltaT(year - 1e-6) - deltaT(year))).toBeLessThan(0.1);
    }
  });
});
