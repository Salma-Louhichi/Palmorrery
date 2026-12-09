import { moonAt, type MoonPosition } from './moon';
import { heliocentricAt, length, eclipticAngles } from './position';
import { DAYS_PER_CENTURY, J2000_JD, dateFromJulian, julianDate } from './time';

/**
 * Eclipses, found from the positions alone: at each new and full moon, how close do the Sun
 * and the Moon (or the Moon and Earth's shadow) come, compared with their sizes?
 * Checked in the tests against NASA's eclipse catalogue (Espenak and Meeus).
 */

export type EclipseKind = 'solar' | 'lunar';
/** Solar: total, annular or partial. Lunar: total, partial or penumbral. */
export type EclipseType = 'total' | 'annular' | 'partial' | 'penumbral';

export interface Eclipse {
  kind: EclipseKind;
  type: EclipseType;
  /** Greatest eclipse: when the centres pass closest (UT). */
  date: Date;
  /**
   * Solar: distance of the Moon's shadow axis from Earth's centre, in Earth radii (NASA's
   * "gamma"; under 1 means the axis touches Earth). Lunar: the Moon's centre from the shadow's
   * centre, in degrees.
   */
  gamma: number;
}

const rad = Math.PI / 180;
const EARTH_RADIUS_KM = 6378.14;
const MOON_RADIUS_KM = 1737.4;
const SUN_RADIUS_KM = 696_000;
const KM_PER_AU = 149_597_870.7;
/** Earth's mass over the Moon's. */
const EARTH_MOON_RATIO = 81.3005;
const SYNODIC_MONTH = 29.530588861;
/** A new moon (Meeus, lunation 0): 6 Jan 2000, 18:14 UT. */
const NEW_MOON_0 = 2451550.09766;
/** The Sun appears this far behind its true place because of the light's travel (aberration). */
const ABERRATION_DEG = 20.4898 / 3600;

interface Sky {
  sun: { longitude: number; latitude: number; distanceKm: number };
  moon: MoonPosition;
}

/** Geocentric, apparent Sun and Moon at a Julian date (UT). */
function skyAt(jd: number): Sky {
  const T = (jd - J2000_JD) / DAYS_PER_CENTURY;
  const moon = moonAt(T);
  // Standish's "earth" is the Earth–Moon barycentre; Earth's centre is 1/82 of the way to
  // the Moon from it, which moves the Sun by a few arcseconds.
  const emb = heliocentricAt('earth', T);
  const lm = moon.longitude * rad;
  const bm = moon.latitude * rad;
  const k = moon.distanceKm / KM_PER_AU / (EARTH_MOON_RATIO + 1);
  const earth = {
    x: emb.x - k * Math.cos(bm) * Math.cos(lm),
    y: emb.y - k * Math.cos(bm) * Math.sin(lm),
    z: emb.z - k * Math.sin(bm),
  };
  const sun = { x: -earth.x, y: -earth.y, z: -earth.z };
  const { longitude, latitude } = eclipticAngles(sun);
  return {
    sun: {
      longitude: longitude - ABERRATION_DEG,
      latitude,
      distanceKm: length(sun) * KM_PER_AU,
    },
    moon,
  };
}

/** Angle between two ecliptic directions, degrees. */
function separation(l1: number, b1: number, l2: number, b2: number): number {
  const c =
    Math.sin(b1 * rad) * Math.sin(b2 * rad) +
    Math.cos(b1 * rad) * Math.cos(b2 * rad) * Math.cos((l1 - l2) * rad);
  return Math.acos(Math.min(1, Math.max(-1, c))) / rad;
}

const wrap180 = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

/** Moon's longitude minus the Sun's, −180…180°: 0 at new moon, ±180 at full moon. */
const elongation = (jd: number) => {
  const { sun, moon } = skyAt(jd);
  return wrap180(moon.longitude - sun.longitude);
};

/** Moment the elongation reaches `target` (0 or 180) near `jd`, by Newton's method. */
function syzygy(jd: number, target: number): number {
  let t = jd;
  for (let i = 0; i < 8; i++) {
    const f = wrap180(elongation(t) - target);
    const df = (wrap180(elongation(t + 0.01) - target) - f) / 0.01;
    const step = f / df;
    t -= step;
    if (Math.abs(step) < 1e-6) break;
  }
  return t;
}

/** Minimises `f` on [a, b] by golden-section search. */
function minimise(f: (x: number) => number, a: number, b: number, tol = 1e-5): number {
  const g = (Math.sqrt(5) - 1) / 2;
  let c = b - g * (b - a);
  let d = a + g * (b - a);
  let fc = f(c);
  let fd = f(d);
  while (b - a > tol) {
    if (fc < fd) {
      b = d;
      d = c;
      fd = fc;
      c = b - g * (b - a);
      fc = f(c);
    } else {
      a = c;
      c = d;
      fc = fd;
      d = a + g * (b - a);
      fd = f(d);
    }
  }
  return (a + b) / 2;
}

const asinDeg = (x: number) => Math.asin(x) / rad;

/** Sun–Moon geometry at one moment. */
function solarGeometry(jd: number) {
  const { sun, moon } = skyAt(jd);
  const sep = separation(moon.longitude, moon.latitude, sun.longitude, sun.latitude);
  return {
    sep,
    gamma: (moon.distanceKm * Math.sin(sep * rad)) / EARTH_RADIUS_KM,
    moonParallax: asinDeg(EARTH_RADIUS_KM / moon.distanceKm),
    sunParallax: asinDeg(EARTH_RADIUS_KM / sun.distanceKm),
    moonRadius: asinDeg(MOON_RADIUS_KM / moon.distanceKm),
    sunRadius: asinDeg(SUN_RADIUS_KM / sun.distanceKm),
    moonDistanceKm: moon.distanceKm,
  };
}

function lunarGeometry(jd: number) {
  const { sun, moon } = skyAt(jd);
  const moonParallax = asinDeg(EARTH_RADIUS_KM / moon.distanceKm);
  const sunParallax = asinDeg(EARTH_RADIUS_KM / sun.distanceKm);
  const sunRadius = asinDeg(SUN_RADIUS_KM / sun.distanceKm);
  return {
    // Distance of the Moon from the centre of Earth's shadow (the point opposite the Sun).
    sep: separation(moon.longitude, moon.latitude, sun.longitude + 180, -sun.latitude),
    moonRadius: asinDeg(MOON_RADIUS_KM / moon.distanceKm),
    // Shadow radii as seen from Earth, enlarged 2% for the atmosphere (Chauvenet's rule).
    umbra: 1.02 * (moonParallax + sunParallax - sunRadius),
    penumbra: 1.02 * (moonParallax + sunParallax + sunRadius),
  };
}

function solarEclipse(newMoon: number): Eclipse | null {
  const jd = minimise((t) => solarGeometry(t).sep, newMoon - 0.25, newMoon + 0.25);
  const g = solarGeometry(jd);
  // Some part of Earth sees the Moon touch the Sun.
  if (g.sep > g.moonParallax - g.sunParallax + g.moonRadius + g.sunRadius) return null;
  let type: EclipseType = 'partial';
  if (g.gamma < 1) {
    // The shadow axis hits Earth: total if the Moon looks bigger than the Sun from the
    // point under it, which is up to one Earth radius closer to the Moon than Earth's centre.
    const closest = g.moonDistanceKm - EARTH_RADIUS_KM * Math.sqrt(1 - g.gamma * g.gamma);
    type = asinDeg(MOON_RADIUS_KM / closest) > g.sunRadius ? 'total' : 'annular';
  }
  return { kind: 'solar', type, date: dateFromJulian(jd), gamma: g.gamma };
}

function lunarEclipse(fullMoon: number): Eclipse | null {
  const jd = minimise((t) => lunarGeometry(t).sep, fullMoon - 0.25, fullMoon + 0.25);
  const g = lunarGeometry(jd);
  if (g.sep > g.penumbra + g.moonRadius) return null;
  const type: EclipseType =
    g.sep < g.umbra - g.moonRadius
      ? 'total'
      : g.sep < g.umbra + g.moonRadius
        ? 'partial'
        : 'penumbral';
  return { kind: 'lunar', type, date: dateFromJulian(jd), gamma: g.sep };
}

/** Every solar and lunar eclipse between two dates, in order. */
export function eclipsesBetween(from: Date, to: Date): Eclipse[] {
  const start = julianDate(from);
  const end = julianDate(to);
  const found: Eclipse[] = [];
  let k = Math.floor((start - NEW_MOON_0) / SYNODIC_MONTH) - 1;
  for (; ; k++) {
    const approx = NEW_MOON_0 + k * SYNODIC_MONTH;
    if (approx > end + SYNODIC_MONTH) break;
    for (const [offset, target, find] of [
      [0, 0, solarEclipse],
      [0.5, 180, lunarEclipse],
    ] as const) {
      // Eclipses only happen near the Moon's nodes: skip moons far from the ecliptic quickly.
      const guess = approx + offset * SYNODIC_MONTH;
      if (Math.abs(skyAt(guess).moon.latitude) > 3) continue;
      const e = find(syzygy(guess, target));
      const t = e && julianDate(e.date);
      if (e && t !== null && t >= start && t < end) found.push(e);
    }
  }
  return found.sort((a, b) => a.date.getTime() - b.date.getTime());
}

/** The first eclipse after a date (of one kind, if given). Looks up to five years ahead. */
export function nextEclipse(after: Date, kind?: EclipseKind): Eclipse | null {
  const to = new Date(after.getTime() + 5 * 365.25 * 86_400_000);
  return eclipsesBetween(after, to).find((e) => !kind || e.kind === kind) ?? null;
}
