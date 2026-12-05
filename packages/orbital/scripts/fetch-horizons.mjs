// Fetches reference planet positions from NASA JPL Horizons and saves them as test fixtures.
// Run once with `npm run fixtures -w @palmorrery/orbital`; the tests then run offline.
//
// Positions are heliocentric (centre of the Sun), in the J2000 ecliptic frame, in AU, for
// the planet-system barycentres (Horizons ids 1–8; 3 is the Earth–Moon barycentre), which is
// what Standish's elements describe.
import { writeFileSync } from 'node:fs';

const BODIES = {
  mercury: '1',
  venus: '2',
  earth: '3',
  mars: '4',
  jupiter: '5',
  saturn: '6',
  uranus: '7',
  neptune: '8',
};

// Spread over the 1800–2050 range the elements are valid for.
const DATES = [
  '1810-06-01',
  '1850-01-01',
  '1899-07-15',
  '1950-01-01',
  '1977-09-05',
  '2000-01-01',
  '2012-08-06',
  '2026-12-05',
  '2040-03-20',
  '2049-11-30',
];

const jd = (iso) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000 + 2440587.5;

async function vectors(id) {
  const params = new URLSearchParams({
    format: 'json',
    COMMAND: `'${id}'`,
    EPHEM_TYPE: 'VECTORS',
    CENTER: "'500@10'",
    REF_PLANE: 'ECLIPTIC',
    REF_SYSTEM: 'ICRF',
    VEC_TABLE: '1',
    OUT_UNITS: 'AU-D',
    CSV_FORMAT: 'YES',
    TIME_TYPE: 'UT',
    TLIST: DATES.map((d) => `'${jd(d)}'`).join(' '),
  });
  const res = await fetch(`https://ssd.jpl.nasa.gov/api/horizons.api?${params}`);
  if (!res.ok) throw new Error(`Horizons ${res.status} for body ${id}`);
  const { result } = await res.json();
  const block = result.split('$$SOE')[1]?.split('$$EOE')[0];
  if (!block) throw new Error(`No ephemeris for body ${id}:\n${result}`);
  return block
    .trim()
    .split('\n')
    .map((line) => {
      const [, , x, y, z] = line.split(',').map((s) => s.trim());
      return [x, y, z].map(Number);
    });
}

const out = {
  source: 'NASA JPL Horizons API (https://ssd.jpl.nasa.gov/horizons/)',
  frame: 'Heliocentric (500@10), ecliptic and mean equinox of J2000, AU, UT dates at 00:00',
  fetched: new Date().toISOString().slice(0, 10),
  positions: [],
};

for (const [planet, id] of Object.entries(BODIES)) {
  const rows = await vectors(id);
  if (rows.length !== DATES.length) throw new Error(`Expected ${DATES.length} rows for ${planet}`);
  rows.forEach(([x, y, z], i) => out.positions.push({ planet, date: DATES[i], x, y, z }));
  console.log(`${planet}: ${rows.length} positions`);
}

const file = new URL('../test/fixtures/horizons.json', import.meta.url);
writeFileSync(file, `${JSON.stringify(out, null, 2)}\n`);
console.log(`Saved ${out.positions.length} positions to ${file.pathname}`);
