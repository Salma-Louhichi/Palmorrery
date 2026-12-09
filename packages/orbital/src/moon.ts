import { DAYS_PER_CENTURY, deltaT, yearOfJulian } from './time';
import type { Vec3 } from './position';

/**
 * The Moon's geocentric position, from the main terms of the ELP-2000/82 series as given by
 * Jean Meeus (Astronomical Algorithms, 2nd ed., chapter 47). The 32 longitude, 20 latitude and
 * distance terms kept here are within 25″ in longitude, 36″ in latitude and 18 km of JPL
 * Horizons over 1900–2050 (see the tests): far finer than the half-degree an eclipse needs.
 */

const rad = Math.PI / 180;
const sin = (deg: number) => Math.sin(deg * rad);
const cos = (deg: number) => Math.cos(deg * rad);

/** Multiples of D, M, M′, F; longitude (1e-6°); distance (1e-3 km). */
const LON_DIST: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
  [0, 0, 1, 0, 6288774, -20905355],
  [2, 0, -1, 0, 1274027, -3699111],
  [2, 0, 0, 0, 658314, -2955968],
  [0, 0, 2, 0, 213618, -569925],
  [0, 1, 0, 0, -185116, 48888],
  [0, 0, 0, 2, -114332, -3149],
  [2, 0, -2, 0, 58793, 246158],
  [2, -1, -1, 0, 57066, -152138],
  [2, 0, 1, 0, 53322, -170733],
  [2, -1, 0, 0, 45758, -204586],
  [0, 1, -1, 0, -40923, -129620],
  [1, 0, 0, 0, -34720, 108743],
  [0, 1, 1, 0, -30383, 104755],
  [2, 0, 0, -2, 15327, 10321],
  [0, 0, 1, 2, -12528, 0],
  [0, 0, 1, -2, 10980, 79661],
  [4, 0, -1, 0, 10675, -34782],
  [0, 0, 3, 0, 10034, -23210],
  [4, 0, -2, 0, 8548, -21636],
  [2, 1, -1, 0, -7888, 24208],
  [2, 1, 0, 0, -6766, 30824],
  [1, 0, -1, 0, -5163, -8379],
  [1, 1, 0, 0, 4987, -16675],
  [2, -1, 1, 0, 4036, -12831],
  [2, 0, 2, 0, 3994, -10445],
  [4, 0, 0, 0, 3861, -11650],
  [2, 0, -3, 0, 3665, 14403],
  [0, 1, -2, 0, -2689, -7003],
  [2, 0, -1, 2, -2602, 0],
  [2, -1, -2, 0, 2390, 10056],
  [1, 0, 1, 0, -2348, 6322],
  [2, -2, 0, 0, 2236, -9884],
];

/** Multiples of D, M, M′, F; latitude (1e-6°). */
const LAT: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [0, 0, 0, 1, 5128122],
  [0, 0, 1, 1, 280602],
  [0, 0, 1, -1, 277693],
  [2, 0, 0, -1, 173237],
  [2, 0, -1, 1, 55413],
  [2, 0, -1, -1, 46271],
  [2, 0, 0, 1, 32573],
  [0, 0, 2, 1, 17198],
  [2, 0, 1, -1, 9266],
  [0, 0, 2, -1, 8822],
  [2, -1, 0, -1, 8216],
  [2, 0, -2, -1, 4324],
  [2, 0, 1, 1, 4200],
  [2, 1, 0, -1, -3359],
  [2, -1, -1, 1, 2463],
  [2, -1, 0, 1, 2211],
  [2, -1, -1, -1, 2065],
  [0, 1, -1, -1, -1870],
  [4, 0, -1, -1, 1828],
  [0, 1, 0, 1, -1794],
];

/**
 * Turns ecliptic coordinates referred to the ecliptic and equinox of date into J2000 ones
 * (Meeus chapter 21, run backwards): the equinox slides about 50″ a year along the ecliptic,
 * and the ecliptic itself tilts about 47″ a century.
 */
function toJ2000(lonDeg: number, latDeg: number, t: number): [number, number] {
  const as = rad / 3600;
  const eta = (47.0029 * t - 0.03302 * t * t + 0.00006 * t ** 3) * as;
  const Pi = 174.876384 * rad + (-869.8089 * t + 0.03536 * t * t) * as;
  const p = (5029.0966 * t + 1.11113 * t * t - 0.000006 * t ** 3) * as;
  const u = Pi + p - lonDeg * rad;
  const b = latDeg * rad;
  const x = Math.cos(b) * Math.cos(u);
  const y = Math.cos(b) * Math.sin(u);
  const z = Math.sin(b);
  const y0 = Math.cos(eta) * y + Math.sin(eta) * z;
  const z0 = -Math.sin(eta) * y + Math.cos(eta) * z;
  return [(Pi - Math.atan2(y0, x)) / rad, Math.asin(z0) / rad];
}

export interface MoonPosition {
  /** Ecliptic longitude, degrees 0–360, J2000 ecliptic and equinox. */
  longitude: number;
  /** Ecliptic latitude, degrees. */
  latitude: number;
  /** Centre of Earth to centre of the Moon, km. */
  distanceKm: number;
}

/**
 * Geocentric Moon at `T` Julian centuries since J2000 in UT (the clock time everything else
 * here uses): ΔT is added inside, because the series runs on uniform time.
 */
export function moonAt(T: number): MoonPosition {
  const jd = 2451545 + T * DAYS_PER_CENTURY;
  const t = T + deltaT(yearOfJulian(jd)) / 86400 / DAYS_PER_CENTURY;
  const t2 = t * t;
  const t3 = t2 * t;
  const t4 = t3 * t;

  const Lp = 218.3164477 + 481267.88123421 * t - 0.0015786 * t2 + t3 / 538841 - t4 / 65194000;
  const D = 297.8501921 + 445267.1114034 * t - 0.0018819 * t2 + t3 / 545868 - t4 / 113065000;
  const M = 357.5291092 + 35999.0502909 * t - 0.0001536 * t2 + t3 / 24490000;
  const Mp = 134.9633964 + 477198.8675055 * t + 0.0087414 * t2 + t3 / 69699 - t4 / 14712000;
  const F = 93.272095 + 483202.0175233 * t - 0.0036539 * t2 - t3 / 3526000 + t4 / 863310000;
  // Earth's orbit is slowly getting rounder: terms with the Sun's anomaly shrink with it.
  const E = 1 - 0.002516 * t - 0.0000074 * t2;
  const A1 = 119.75 + 131.849 * t;
  const A2 = 53.09 + 479264.29 * t;
  const A3 = 313.45 + 481266.484 * t;

  let sl = 0;
  let sr = 0;
  for (const [d, m, mp, f, l, r] of LON_DIST) {
    const arg = d * D + m * M + mp * Mp + f * F;
    const e = E ** Math.abs(m);
    sl += l * e * sin(arg);
    sr += r * e * cos(arg);
  }
  let sb = 0;
  for (const [d, m, mp, f, b] of LAT) {
    sb += b * E ** Math.abs(m) * sin(d * D + m * M + mp * Mp + f * F);
  }
  sl += 3958 * sin(A1) + 1962 * sin(Lp - F) + 318 * sin(A2);
  sb +=
    -2235 * sin(Lp) +
    382 * sin(A3) +
    175 * sin(A1 - F) +
    175 * sin(A1 + F) +
    127 * sin(Lp - Mp) -
    115 * sin(Lp + Mp);

  // The series gives the ecliptic and equinox of date: move to the planets' J2000 frame.
  const [lon, lat] = toJ2000(Lp + sl / 1e6, sb / 1e6, t);
  return {
    longitude: ((lon % 360) + 360) % 360,
    latitude: lat,
    distanceKm: 385000.56 + sr / 1000,
  };
}

/** Geocentric Moon on a date. */
export const moon = (date: Date): MoonPosition =>
  moonAt((date.getTime() / 86_400_000 + 2440587.5 - 2451545) / DAYS_PER_CENTURY);

/** Unit vector towards the Moon from Earth's centre, J2000 ecliptic axes (as the planets). */
export function moonDirection(p: MoonPosition): Vec3 {
  const cl = cos(p.latitude);
  return { x: cl * cos(p.longitude), y: cl * sin(p.longitude), z: sin(p.latitude) };
}
