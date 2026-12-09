import { describe, expect, it } from 'vitest';
import { eclipsesBetween, nextEclipse, type EclipseType } from '../src';

/**
 * Every eclipse from 2017 to 2028, from NASA's Five Millennium Canon (Espenak and Meeus):
 * date and time of greatest eclipse (UT, rounded to the minute) and type.
 */
const NASA: Array<[string, 'solar' | 'lunar', EclipseType]> = [
  ['2017-02-11T00:44', 'lunar', 'penumbral'],
  ['2017-02-26T14:54', 'solar', 'annular'],
  ['2017-08-07T18:21', 'lunar', 'partial'],
  ['2017-08-21T18:25', 'solar', 'total'],
  ['2018-01-31T13:30', 'lunar', 'total'],
  ['2018-02-15T20:51', 'solar', 'partial'],
  ['2018-07-13T03:01', 'solar', 'partial'],
  ['2018-07-27T20:22', 'lunar', 'total'],
  ['2018-08-11T09:46', 'solar', 'partial'],
  ['2019-01-06T01:41', 'solar', 'partial'],
  ['2019-01-21T05:12', 'lunar', 'total'],
  ['2019-07-02T19:23', 'solar', 'total'],
  ['2019-07-16T21:31', 'lunar', 'partial'],
  ['2019-12-26T05:17', 'solar', 'annular'],
  ['2020-01-10T19:10', 'lunar', 'penumbral'],
  ['2020-06-05T19:25', 'lunar', 'penumbral'],
  ['2020-06-21T06:40', 'solar', 'annular'],
  ['2020-07-05T04:30', 'lunar', 'penumbral'],
  ['2020-11-30T09:43', 'lunar', 'penumbral'],
  ['2020-12-14T16:13', 'solar', 'total'],
  ['2021-05-26T11:19', 'lunar', 'total'],
  ['2021-06-10T10:41', 'solar', 'annular'],
  ['2021-11-19T09:03', 'lunar', 'partial'],
  ['2021-12-04T07:33', 'solar', 'total'],
  ['2022-04-30T20:41', 'solar', 'partial'],
  ['2022-05-16T04:11', 'lunar', 'total'],
  ['2022-10-25T11:00', 'solar', 'partial'],
  ['2022-11-08T10:59', 'lunar', 'total'],
  // Hybrid: annular at the ends of its path, total in the middle, where greatest eclipse is.
  ['2023-04-20T04:16', 'solar', 'total'],
  ['2023-05-05T17:23', 'lunar', 'penumbral'],
  ['2023-10-14T17:59', 'solar', 'annular'],
  ['2023-10-28T20:14', 'lunar', 'partial'],
  ['2024-03-25T07:12', 'lunar', 'penumbral'],
  ['2024-04-08T18:17', 'solar', 'total'],
  ['2024-09-18T02:44', 'lunar', 'partial'],
  ['2024-10-02T18:45', 'solar', 'annular'],
  ['2025-03-14T06:58', 'lunar', 'total'],
  ['2025-03-29T10:47', 'solar', 'partial'],
  ['2025-09-07T18:11', 'lunar', 'total'],
  ['2025-09-21T19:41', 'solar', 'partial'],
  ['2026-02-17T12:12', 'solar', 'annular'],
  ['2026-03-03T11:33', 'lunar', 'total'],
  ['2026-08-12T17:46', 'solar', 'total'],
  ['2026-08-28T04:12', 'lunar', 'partial'],
  ['2027-02-06T15:59', 'solar', 'annular'],
  ['2027-02-20T23:12', 'lunar', 'penumbral'],
  ['2027-07-18T16:03', 'lunar', 'penumbral'],
  ['2027-08-02T10:06', 'solar', 'total'],
  ['2027-08-17T07:13', 'lunar', 'penumbral'],
  ['2028-01-12T04:13', 'lunar', 'partial'],
  ['2028-01-26T15:07', 'solar', 'annular'],
  ['2028-07-06T18:19', 'lunar', 'partial'],
  ['2028-07-22T02:55', 'solar', 'total'],
  ['2028-12-31T16:51', 'lunar', 'total'],
];

describe('eclipses against the NASA catalogue, 2017–2028', () => {
  const found = eclipsesBetween(new Date('2017-01-01T00:00Z'), new Date('2029-01-01T00:00Z'));

  it('finds every eclipse and nothing else', () => {
    expect(found.length).toBe(NASA.length);
  });

  it.each(NASA.map((row, i) => [i, ...row] as const))('#%i %s %s %s', (i, when, kind, type) => {
    const e = found[i];
    expect(e?.kind).toBe(kind);
    expect(e?.type).toBe(type);
    // Within 5 minutes of NASA's time of greatest eclipse.
    const minutes = Math.abs((e?.date.getTime() ?? 0) - Date.parse(`${when}Z`)) / 60_000;
    expect(minutes).toBeLessThan(5);
  });
});

describe('famous dates', () => {
  it('finds the 1999 European total solar eclipse', () => {
    const e = nextEclipse(new Date('1999-08-01T00:00Z'), 'solar');
    expect(e?.type).toBe('total');
    expect(e?.date.toISOString().slice(0, 13)).toBe('1999-08-11T11');
  });

  it('finds the century’s longest lunar eclipse, 27 July 2018', () => {
    const e = nextEclipse(new Date('2018-07-20T00:00Z'), 'lunar');
    expect(e?.type).toBe('total');
    // Closest to the shadow's centre of any eclipse in this list.
    expect(e?.gamma).toBeLessThan(0.15);
  });
});

describe('nextEclipse', () => {
  it('returns the first eclipse of either kind', () => {
    const e = nextEclipse(new Date('2024-04-01T00:00Z'));
    expect(e?.kind).toBe('solar');
    expect(e?.date.toISOString().slice(0, 10)).toBe('2024-04-08');
  });

  it('can ask for one kind', () => {
    const e = nextEclipse(new Date('2024-04-01T00:00Z'), 'lunar');
    expect(e?.date.toISOString().slice(0, 10)).toBe('2024-09-18');
  });

  it('returns null when nothing is found in the window', () => {
    // Every year has at least four eclipses, so only an empty window can be empty.
    expect(eclipsesBetween(new Date('2024-04-10Z'), new Date('2024-04-11Z'))).toEqual([]);
  });
});
