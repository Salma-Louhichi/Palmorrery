/**
 * Keplerian elements of the planets and their rates of change, from E. M. Standish,
 * "Keplerian Elements for Approximate Positions of the Major Planets" (JPL), Table 1.
 * Valid from 1800 AD to 2050 AD; https://ssd.jpl.nasa.gov/planets/approx_pos.html
 *
 * Reference frame: mean ecliptic and equinox of J2000. Angles in degrees, distances in AU,
 * rates per Julian century.
 */
export interface KeplerianElements {
  /** Semi-major axis, AU. */
  a: number;
  /** Eccentricity. */
  e: number;
  /** Inclination, degrees. */
  I: number;
  /** Mean longitude, degrees. */
  L: number;
  /** Longitude of perihelion, degrees. */
  varpi: number;
  /** Longitude of the ascending node, degrees. */
  Omega: number;
}

export interface PlanetElements {
  /** Elements at J2000. */
  at: KeplerianElements;
  /** Change per Julian century. */
  rate: KeplerianElements;
}

export type PlanetId =
  'mercury' | 'venus' | 'earth' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune';

const el = (a: number, e: number, I: number, L: number, varpi: number, Omega: number) => ({
  a,
  e,
  I,
  L,
  varpi,
  Omega,
});

/** Table 1. "earth" is the Earth–Moon barycentre, as in the source. */
export const PLANET_ELEMENTS: Readonly<Record<PlanetId, PlanetElements>> = {
  mercury: {
    at: el(0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593),
    rate: el(0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081),
  },
  venus: {
    at: el(0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255),
    rate: el(0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418),
  },
  earth: {
    at: el(1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0),
    rate: el(0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0),
  },
  mars: {
    at: el(1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891),
    rate: el(0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343),
  },
  jupiter: {
    at: el(5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909),
    rate: el(-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106),
  },
  saturn: {
    at: el(9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448),
    rate: el(-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794),
  },
  uranus: {
    at: el(19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503),
    rate: el(-0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589),
  },
  neptune: {
    at: el(30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574),
    rate: el(0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664),
  },
};

export const PLANET_IDS = Object.keys(PLANET_ELEMENTS) as PlanetId[];

/** The range Table 1 is valid for, as years. */
export const VALID_YEARS = { from: 1800, to: 2050 } as const;

/** Elements at `T` Julian centuries past J2000. */
export function elementsAt(planet: PlanetElements, T: number): KeplerianElements {
  const { at, rate } = planet;
  return {
    a: at.a + rate.a * T,
    e: at.e + rate.e * T,
    I: at.I + rate.I * T,
    L: at.L + rate.L * T,
    varpi: at.varpi + rate.varpi * T,
    Omega: at.Omega + rate.Omega * T,
  };
}
