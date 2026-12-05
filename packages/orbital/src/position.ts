import { elementsAt, PLANET_ELEMENTS, type KeplerianElements, type PlanetId } from './elements';
import { solveKepler, wrapPi } from './kepler';
import { centuriesSinceJ2000 } from './time';

/** Heliocentric position in the J2000 ecliptic frame, AU. z points to the ecliptic north pole. */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

const rad = Math.PI / 180;

/** Rotates a point from the orbital plane (x towards perihelion) into the ecliptic frame. */
function toEcliptic(k: KeplerianElements, xp: number, yp: number): Vec3 {
  const w = (k.varpi - k.Omega) * rad;
  const O = k.Omega * rad;
  const I = k.I * rad;
  const [cw, sw, cO, sO, cI, sI] = [
    Math.cos(w),
    Math.sin(w),
    Math.cos(O),
    Math.sin(O),
    Math.cos(I),
    Math.sin(I),
  ];
  return {
    x: (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp,
    y: (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp,
    z: sw * sI * xp + cw * sI * yp,
  };
}

/** Position on an orbit, given the elements, AU. */
export function positionFromElements(k: KeplerianElements): Vec3 {
  const M = wrapPi((k.L - k.varpi) * rad);
  const { E } = solveKepler(M, k.e);
  const xp = k.a * (Math.cos(E) - k.e);
  const yp = k.a * Math.sqrt(1 - k.e * k.e) * Math.sin(E);
  return toEcliptic(k, xp, yp);
}

/** Heliocentric ecliptic position of a planet at `T` Julian centuries since J2000, AU. */
export function heliocentricAt(planet: PlanetId, T: number): Vec3 {
  return positionFromElements(elementsAt(PLANET_ELEMENTS[planet], T));
}

/** Heliocentric ecliptic position of a planet on a date, AU. */
export const heliocentric = (planet: PlanetId, date: Date): Vec3 =>
  heliocentricAt(planet, centuriesSinceJ2000(date));

/**
 * `segments` points evenly spaced in eccentric anomaly around the whole orbit (AU), for
 * drawing its path. Denser near perihelion and aphelion, which is where the ellipse curves most.
 */
export function orbitPath(planet: PlanetId, T: number, segments = 256): Vec3[] {
  const k = elementsAt(PLANET_ELEMENTS[planet], T);
  const b = k.a * Math.sqrt(1 - k.e * k.e);
  return Array.from({ length: segments }, (_, i) => {
    const E = (i / segments) * Math.PI * 2;
    return toEcliptic(k, k.a * (Math.cos(E) - k.e), b * Math.sin(E));
  });
}

export const length = (v: Vec3): number => Math.hypot(v.x, v.y, v.z);

/** Angle between two directions, degrees. */
export function angleBetween(a: Vec3, b: Vec3): number {
  const dot = (a.x * b.x + a.y * b.y + a.z * b.z) / (length(a) * length(b));
  return Math.acos(Math.min(1, Math.max(-1, dot))) / rad;
}

/** Ecliptic longitude (0–360°) and latitude (degrees) of a position. */
export function eclipticAngles(v: Vec3): { longitude: number; latitude: number } {
  const longitude = (((Math.atan2(v.y, v.x) / rad) % 360) + 360) % 360;
  const latitude = Math.asin(v.z / length(v)) / rad;
  return { longitude, latitude };
}
