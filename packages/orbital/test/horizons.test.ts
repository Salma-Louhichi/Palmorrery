import { describe, expect, it } from 'vitest';
import fixtures from './fixtures/horizons.json';
import { eclipticAngles, heliocentric, length, PLANET_IDS, type PlanetId } from '../src';

const KM_PER_AU = 149_597_870.7;

/**
 * Largest error allowed against JPL Horizons, per planet: ecliptic longitude and latitude in
 * arcseconds, distance in thousands of km. JPL publishes the error of these elements over
 * 1800–2050 in the same units; the limits here are that order of magnitude with some margin
 * (the outer planets are the worst because the elements ignore their pull on each other).
 */
const TOLERANCE: Record<PlanetId, { lon: number; lat: number; dist: number }> = {
  mercury: { lon: 30, lat: 5, dist: 3 },
  venus: { lon: 30, lat: 5, dist: 6 },
  earth: { lon: 30, lat: 5, dist: 10 },
  mars: { lon: 75, lat: 5, dist: 40 },
  jupiter: { lon: 600, lat: 15, dist: 900 },
  saturn: { lon: 900, lat: 40, dist: 2700 },
  uranus: { lon: 150, lat: 5, dist: 1800 },
  neptune: { lon: 90, lat: 5, dist: 1300 },
};

const positions = fixtures.positions.map((p) => ({ ...p, planet: p.planet as PlanetId }));

function errors(p: (typeof positions)[number]) {
  const model = heliocentric(p.planet, new Date(`${p.date}T00:00:00Z`));
  const a = eclipticAngles(model);
  const b = eclipticAngles(p);
  const dLon = Math.abs(a.longitude - b.longitude);
  return {
    lon: Math.min(dLon, 360 - dLon) * 3600,
    lat: Math.abs(a.latitude - b.latitude) * 3600,
    dist: (Math.abs(length(model) - length(p)) * KM_PER_AU) / 1000,
  };
}

describe('positions against NASA JPL Horizons', () => {
  it('has fixtures for every planet', () => {
    expect(new Set(positions.map((p) => p.planet))).toEqual(new Set(PLANET_IDS));
    expect(positions.length).toBe(80);
  });

  it.each(positions)('$planet on $date', (p) => {
    const e = errors(p);
    const limit = TOLERANCE[p.planet];
    expect(e.lon).toBeLessThan(limit.lon);
    expect(e.lat).toBeLessThan(limit.lat);
    expect(e.dist).toBeLessThan(limit.dist);
  });

  it('is accurate to a small fraction of a degree everywhere', () => {
    const worst = Math.max(...positions.map((p) => errors(p).lon));
    expect(worst / 3600).toBeLessThan(0.25);
  });
});
