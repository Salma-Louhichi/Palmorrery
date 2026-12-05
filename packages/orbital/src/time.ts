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
