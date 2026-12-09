/** Julian date of the J2000 epoch, 2000-01-01 12:00 TT. */
export const J2000_JD = 2451545.0;
/** Julian date of the Unix epoch, 1970-01-01 00:00 UTC. */
const UNIX_EPOCH_JD = 2440587.5;
const DAY_MS = 86_400_000;
export const DAYS_PER_CENTURY = 36525;

/** Julian date of a moment. (UTC is used for TT: 69 s apart, far below this model's accuracy.) */
export const julianDate = (date: Date): number => date.getTime() / DAY_MS + UNIX_EPOCH_JD;

/** The moment of a Julian date. */
export const dateFromJulian = (jd: number): Date => new Date((jd - UNIX_EPOCH_JD) * DAY_MS);

/** Days since J2000. */
export const daysSinceJ2000 = (date: Date): number => julianDate(date) - J2000_JD;

/** Julian centuries since J2000. */
export const centuriesSinceJ2000 = (date: Date): number => daysSinceJ2000(date) / DAYS_PER_CENTURY;

/**
 * ΔT = TT − UT in seconds for a decimal year: how far Earth's slowing, irregular spin has put
 * clock time behind the uniform time the Moon's motion follows. Polynomials by Espenak and
 * Meeus (NASA eclipse website), for 1900–2150, and their long-term parabola outside that.
 * It matters for the Moon, which moves its own width in about an hour.
 */
export function deltaT(year: number): number {
  if (year >= 2050 && year < 2150) {
    return -20 + 32 * ((year - 1820) / 100) ** 2 - 0.5628 * (2150 - year);
  }
  if (year >= 2005 && year < 2050) {
    const t = year - 2000;
    return 62.92 + 0.32217 * t + 0.005589 * t * t;
  }
  if (year >= 1986 && year < 2005) {
    const t = year - 2000;
    return (
      63.86 +
      0.3345 * t -
      0.060374 * t ** 2 +
      0.0017275 * t ** 3 +
      0.000651814 * t ** 4 +
      0.00002373599 * t ** 5
    );
  }
  if (year >= 1961 && year < 1986) {
    const t = year - 1975;
    return 45.45 + 1.067 * t - (t * t) / 260 - t ** 3 / 718;
  }
  if (year >= 1941 && year < 1961) {
    const t = year - 1950;
    return 29.07 + 0.407 * t - (t * t) / 233 + t ** 3 / 2547;
  }
  if (year >= 1920 && year < 1941) {
    const t = year - 1920;
    return 21.2 + 0.84493 * t - 0.0761 * t * t + 0.0020936 * t ** 3;
  }
  if (year >= 1900 && year < 1920) {
    const t = year - 1900;
    return -2.79 + 1.494119 * t - 0.0598939 * t ** 2 + 0.0061966 * t ** 3 - 0.000197 * t ** 4;
  }
  return -20 + 32 * ((year - 1820) / 100) ** 2;
}

/** Decimal year of a Julian date (close enough for ΔT). */
export const yearOfJulian = (jd: number): number => 2000 + (jd - J2000_JD) / 365.25;
