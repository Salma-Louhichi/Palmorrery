// Fetches reference Moon positions from NASA JPL Horizons and saves them as test fixtures.
// Run once with `npm run fixtures -w @palmorrery/orbital`; the tests then run offline.
//
// Positions are geocentric (centre of the Earth), geometric, in the J2000 ecliptic frame, km.
import { writeFileSync } from 'node:fs';

// One every ~7 years from 1900 to 2050, at different times of day and phases.
const DATES = Array.from({ length: 24 }, (_, i) => {
  const ms = Date.UTC(1900, 0, 1) + i * 6.5 * 365.25 * 86_400_000 + i * 37_000_000;
  return new Date(ms).toISOString().slice(0, 16);
});

const jd = (iso) => Date.parse(`${iso}Z`) / 86_400_000 + 2440587.5;

const params = new URLSearchParams({
  format: 'json',
  COMMAND: "'301'",
  EPHEM_TYPE: 'VECTORS',
  CENTER: "'500@399'",
  REF_PLANE: 'ECLIPTIC',
  REF_SYSTEM: 'ICRF',
  VEC_TABLE: '1',
  OUT_UNITS: 'KM-S',
  CSV_FORMAT: 'YES',
  TIME_TYPE: 'UT',
  TLIST: DATES.map((d) => `'${jd(d)}'`).join(' '),
});
const res = await fetch(`https://ssd.jpl.nasa.gov/api/horizons.api?${params}`);
if (!res.ok) throw new Error(`Horizons ${res.status}`);
const { result } = await res.json();
const block = result.split('$$SOE')[1]?.split('$$EOE')[0];
if (!block) throw new Error(`No ephemeris:\n${result}`);
const rows = block
  .trim()
  .split('\n')
  .map((line) =>
    line
      .split(',')
      .map((s) => s.trim())
      .slice(2, 5)
      .map(Number),
  );
if (rows.length !== DATES.length) throw new Error(`Expected ${DATES.length} rows`);

const out = {
  source: 'NASA JPL Horizons API (https://ssd.jpl.nasa.gov/horizons/)',
  frame: 'Geocentric (500@399), ecliptic and mean equinox of J2000, km, UT',
  fetched: new Date().toISOString().slice(0, 10),
  positions: rows.map(([x, y, z], i) => ({ date: DATES[i], x, y, z })),
};
const file = new URL('../test/fixtures/horizons-moon.json', import.meta.url);
writeFileSync(file, `${JSON.stringify(out, null, 2)}\n`);
console.log(`Saved ${out.positions.length} Moon positions to ${file.pathname}`);
