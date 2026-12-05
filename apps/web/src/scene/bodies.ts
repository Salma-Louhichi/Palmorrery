/**
 * Body data. Physical values from NASA's planetary fact sheets.
 * Planet positions come from @palmorrery/orbital (JPL Keplerian elements); `orbit` here is
 * only the size of each path in the scene. The Moon still uses a simple circular orbit.
 */
export type Surface = 'sun' | 'rocky' | 'banded' | 'earth' | 'icy';

export interface Body {
  id: string;
  name: string;
  /** Visual radius in scene units (not to scale). */
  radius: number;
  /** Fully spread orbit radius in scene units (0 for the Sun). */
  orbit: number;
  /** Orbital period in days. */
  periodDays: number;
  /** Mean longitude at J2000, degrees. */
  longitudeJ2000: number;
  palette: readonly string[];
  surface: Surface;
  ring?: { inner: number; outer: number; tilt: number };
  facts: {
    summary: string;
    diameterKm: number;
    distance: string;
    year: string;
    day: string;
  };
}

export const BODIES: readonly Body[] = [
  {
    id: 'sun',
    name: 'Sun',
    radius: 6,
    orbit: 0,
    periodDays: 0,
    longitudeJ2000: 0,
    palette: ['#fff1c4', '#ffc65c', '#ff9a3c', '#ff6b2b'],
    surface: 'sun',
    facts: {
      summary:
        'Holds 99.86% of the mass of the Solar System. Its light takes about 8 minutes 20 seconds to reach Earth.',
      diameterKm: 1_392_700,
      distance: 'centre',
      year: '230 million years around the galaxy',
      day: '25 days at the equator',
    },
  },
  {
    id: 'mercury',
    name: 'Mercury',
    radius: 0.9,
    orbit: 12,
    periodDays: 87.969,
    longitudeJ2000: 252.25,
    palette: ['#b9b2a8', '#8d877f', '#d8d2c8'],
    surface: 'rocky',
    facts: {
      summary:
        'The smallest planet and the closest to the Sun. One full day-and-night cycle lasts 176 Earth days.',
      diameterKm: 4_879,
      distance: '57.9 million km',
      year: '88 days',
      day: '1,408 hours',
    },
  },
  {
    id: 'venus',
    name: 'Venus',
    radius: 1.4,
    orbit: 17,
    periodDays: 224.701,
    longitudeJ2000: 181.98,
    palette: ['#f3dfb0', '#d9b77a', '#fff2d4'],
    surface: 'rocky',
    facts: {
      summary:
        'The hottest planet, about 465 °C at the surface, because its thick CO₂ atmosphere traps heat. It spins backwards.',
      diameterKm: 12_104,
      distance: '108.2 million km',
      year: '225 days',
      day: '2,802 hours',
    },
  },
  {
    id: 'earth',
    name: 'Earth',
    radius: 1.5,
    orbit: 23,
    periodDays: 365.256,
    longitudeJ2000: 100.46,
    palette: ['#2f6fd6', '#3fa34d', '#c9b27c', '#ffffff'],
    surface: 'earth',
    facts: {
      summary: 'The only world known to host life. About 71% of its surface is covered by ocean.',
      diameterKm: 12_742,
      distance: '149.6 million km',
      year: '365.25 days',
      day: '24 hours',
    },
  },
  {
    id: 'mars',
    name: 'Mars',
    radius: 1.1,
    orbit: 29,
    periodDays: 686.98,
    longitudeJ2000: 355.45,
    palette: ['#c1440e', '#e27b58', '#8f3a1c', '#f4e9e1'],
    surface: 'rocky',
    facts: {
      summary:
        'Its red colour comes from iron oxide dust. Olympus Mons, about 22 km high, is the tallest volcano known.',
      diameterKm: 6_779,
      distance: '227.9 million km',
      year: '687 days',
      day: '24.7 hours',
    },
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    radius: 3.6,
    orbit: 40,
    periodDays: 4332.59,
    longitudeJ2000: 34.4,
    palette: ['#d8c3a5', '#b07f4f', '#f1e4cf', '#c98f62'],
    surface: 'banded',
    facts: {
      summary:
        'More than twice as massive as all other planets combined. The Great Red Spot is a storm wider than Earth.',
      diameterKm: 139_820,
      distance: '778.5 million km',
      year: '11.9 years',
      day: '9.9 hours',
    },
  },
  {
    id: 'saturn',
    name: 'Saturn',
    radius: 3.1,
    orbit: 52,
    periodDays: 10759.22,
    longitudeJ2000: 49.94,
    palette: ['#e8d6a8', '#c9ad73', '#f6ead0'],
    surface: 'banded',
    ring: { inner: 4.2, outer: 7.2, tilt: 0.47 },
    facts: {
      summary:
        'Its rings are mostly water ice. They stretch about 280,000 km across but are often only about 10 m thick.',
      diameterKm: 116_460,
      distance: '1.43 billion km',
      year: '29.5 years',
      day: '10.7 hours',
    },
  },
  {
    id: 'uranus',
    name: 'Uranus',
    radius: 2.2,
    orbit: 63,
    periodDays: 30688.5,
    longitudeJ2000: 313.23,
    palette: ['#9fe3e8', '#c8f1f3', '#7fc8d0'],
    surface: 'icy',
    facts: {
      summary:
        'An ice giant that rolls around the Sun on its side, with an axial tilt of about 98°.',
      diameterKm: 50_724,
      distance: '2.87 billion km',
      year: '84 years',
      day: '17.2 hours',
    },
  },
  {
    id: 'neptune',
    name: 'Neptune',
    radius: 2.1,
    orbit: 73,
    periodDays: 60182,
    longitudeJ2000: 304.88,
    palette: ['#3d5ef0', '#5b8cff', '#2a3fb0'],
    surface: 'icy',
    facts: {
      summary:
        'The windiest planet. Its winds reach over 2,000 km/h, the fastest measured in the Solar System.',
      diameterKm: 49_244,
      distance: '4.5 billion km',
      year: '164.8 years',
      day: '16.1 hours',
    },
  },
];

const J2000_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
const DAY_MS = 86_400_000;

/** Days since the J2000 epoch (2000-01-01 12:00 UTC). */
export const daysSinceJ2000 = (date: Date): number => (date.getTime() - J2000_MS) / DAY_MS;

/** Approximate mean longitude (radians) on a circular orbit for the given date. */
export function meanLongitude(body: Body, days: number): number {
  if (body.periodDays === 0) return 0;
  const deg = body.longitudeJ2000 + (360 * days) / body.periodDays;
  return (((deg % 360) + 360) % 360) * (Math.PI / 180);
}

/** Earth's Moon. Its orbit is around Earth, in scene units. */
export const MOON: Body = {
  id: 'moon',
  name: 'Moon',
  radius: 0.5,
  orbit: 2.9,
  periodDays: 27.3217,
  longitudeJ2000: 218.32,
  palette: ['#d9d6cf', '#b7b2a8', '#efece6', '#9a958c'],
  surface: 'rocky',
  facts: {
    summary:
      'Earth’s only natural satellite. It always shows us the same face, and its pull drives the ocean tides.',
    diameterKm: 3_474,
    distance: '384,400 km from Earth',
    year: '27.3 days around Earth',
    day: '27.3 days (locked to its orbit)',
  },
};
