import { describe, expect, it } from 'vitest';
import {
  angleBetween,
  centuriesSinceJ2000,
  dateFromJulian,
  daysSinceJ2000,
  eclipticAngles,
  elementsAt,
  heliocentric,
  heliocentricAt,
  J2000_JD,
  julianDate,
  length,
  orbitPath,
  PLANET_ELEMENTS,
  PLANET_IDS,
  positionFromElements,
} from '../src';

describe('time', () => {
  it('puts J2000 at Julian date 2451545.0', () => {
    const j2000 = new Date(Date.UTC(2000, 0, 1, 12));
    expect(julianDate(j2000)).toBe(J2000_JD);
    expect(daysSinceJ2000(j2000)).toBe(0);
    expect(centuriesSinceJ2000(new Date(Date.UTC(2100, 0, 1, 12)))).toBeCloseTo(1, 4);
  });

  it('round-trips dates', () => {
    const d = new Date('2026-12-05T18:30:00Z');
    expect(dateFromJulian(julianDate(d)).getTime()).toBe(d.getTime());
  });
});

describe('elements', () => {
  it('apply their rates per century', () => {
    const k = elementsAt(PLANET_ELEMENTS.earth, 1);
    expect(k.L).toBeCloseTo(100.46457166 + 35999.37244981, 6);
    expect(elementsAt(PLANET_ELEMENTS.earth, 0)).toEqual(PLANET_ELEMENTS.earth.at);
  });
});

describe('positions', () => {
  it('put a circular, flat orbit on the x axis at mean longitude 0', () => {
    const p = positionFromElements({ a: 2, e: 0, I: 0, L: 0, varpi: 0, Omega: 0 });
    expect(p.x).toBeCloseTo(2);
    expect(p.y).toBeCloseTo(0);
    expect(p.z).toBeCloseTo(0);
  });

  it('are at perihelion distance when the mean anomaly is 0', () => {
    const p = positionFromElements({ a: 1, e: 0.5, I: 0, L: 30, varpi: 30, Omega: 0 });
    expect(length(p)).toBeCloseTo(0.5);
    expect(eclipticAngles(p).longitude).toBeCloseTo(30);
  });

  it('tilt out of the ecliptic by the inclination', () => {
    // A quarter orbit past the ascending node, the planet is at its highest.
    const p = positionFromElements({ a: 1, e: 0, I: 10, L: 90, varpi: 0, Omega: 0 });
    expect(eclipticAngles(p).latitude).toBeCloseTo(10);
  });

  it('keep every planet within its perihelion and aphelion', () => {
    for (const id of PLANET_IDS) {
      const { a, e } = PLANET_ELEMENTS[id].at;
      for (let year = 1800; year <= 2050; year += 7) {
        const r = length(heliocentric(id, new Date(Date.UTC(year, 2, 1))));
        expect(r).toBeGreaterThan(a * (1 - e) * 0.999);
        expect(r).toBeLessThan(a * (1 + e) * 1.001);
      }
    }
  });

  it('bring Earth back to the same place after one year', () => {
    const year = 365.25636 / 36525;
    expect(
      angleBetween(heliocentricAt('earth', 0.2), heliocentricAt('earth', 0.2 + year)),
    ).toBeLessThan(0.05);
  });
});

describe('orbitPath', () => {
  it('traces the whole ellipse through the planet', () => {
    const T = 0.27;
    const path = orbitPath('mercury', T, 512);
    expect(path).toHaveLength(512);
    const { a, e } = elementsAt(PLANET_ELEMENTS.mercury, T);
    const radii = path.map(length);
    expect(Math.min(...radii)).toBeCloseTo(a * (1 - e), 6);
    expect(Math.max(...radii)).toBeCloseTo(a * (1 + e), 4);
    const planet = heliocentricAt('mercury', T);
    const nearest = Math.min(
      ...path.map((p) => Math.hypot(p.x - planet.x, p.y - planet.y, p.z - planet.z)),
    );
    expect(nearest).toBeLessThan(0.01);
  });
});

describe('angles', () => {
  it('measure longitude from the x axis and latitude from the ecliptic', () => {
    expect(eclipticAngles({ x: 0, y: -1, z: 0 }).longitude).toBeCloseTo(270);
    expect(eclipticAngles({ x: 1, y: 0, z: 1 }).latitude).toBeCloseTo(45);
    expect(angleBetween({ x: 1, y: 0, z: 0 }, { x: 0, y: 2, z: 0 })).toBeCloseTo(90);
    expect(angleBetween({ x: 1, y: 0, z: 0 }, { x: 1, y: 0, z: 0 })).toBe(0);
  });
});
