import { describe, expect, it } from 'vitest';
import {
  clampDate,
  eclipseName,
  EventWatcher,
  FIRST_DATE,
  LAST_DATE,
  presetEvents,
} from '../src/scene/timeline';

describe('presetEvents', () => {
  const events = presetEvents(new Date('2026-12-09T00:00Z'));

  it('lists the history, then the next eclipses after today', () => {
    expect(events.map((e) => e.id)).toEqual([
      'apollo-11',
      'voyager-1',
      'mars-2003',
      'great-conjunction',
      'next-solar',
      'next-lunar',
    ]);
  });

  it('computes the next eclipses', () => {
    const solar = events.find((e) => e.id === 'next-solar');
    const lunar = events.find((e) => e.id === 'next-lunar');
    expect(solar?.date.toISOString().slice(0, 10)).toBe('2027-02-06');
    expect(solar?.label).toBe('Next solar eclipse, 6 Feb 2027');
    expect(solar?.caption).toBe('Annular solar eclipse · 6 Feb 2027');
    expect(lunar?.date.toISOString().slice(0, 10)).toBe('2027-02-20');
    expect(lunar?.focus).toBe('earth');
  });

  it('keeps every event inside the supported range', () => {
    for (const e of events) {
      expect(e.date >= FIRST_DATE && e.date <= LAST_DATE).toBe(true);
    }
  });

  it('puts the Moon right in front of the Sun at the next solar eclipse', async () => {
    const { moon, heliocentric, eclipticAngles } = await import('@palmorrery/orbital');
    const e = events.find((x) => x.id === 'next-solar');
    if (!e) throw new Error('no eclipse');
    const earth = heliocentric('earth', e.date);
    const sun = eclipticAngles({ x: -earth.x, y: -earth.y, z: -earth.z });
    const m = moon(e.date);
    expect(Math.abs(m.longitude - sun.longitude)).toBeLessThan(0.5);
    expect(Math.abs(m.latitude - sun.latitude)).toBeLessThan(1);
  });
});

describe('EventWatcher', () => {
  const watcher = new EventWatcher();

  it('names a famous moment within a day of it', () => {
    expect(watcher.captionAt(new Date('1969-07-21T06:00Z'))).toMatch(/^Apollo 11/);
  });

  it('names an eclipse within a day of it', () => {
    expect(watcher.captionAt(new Date('2027-08-02T00:00Z'))).toBe(
      'Total solar eclipse · 2 Aug 2027',
    );
    expect(watcher.captionAt(new Date('2025-09-07T23:00Z'))).toBe(
      'Total lunar eclipse · 7 Sept 2025',
    );
  });

  it('finds an eclipse across New Year', () => {
    expect(watcher.captionAt(new Date('2029-01-01T06:00Z'))).toBe(
      'Total lunar eclipse · 31 Dec 2028',
    );
  });

  it('says nothing on an ordinary day, or outside the range', () => {
    expect(watcher.captionAt(new Date('2026-12-09T00:00Z'))).toBeNull();
    expect(watcher.captionAt(new Date('1700-01-01T00:00Z'))).toBeNull();
  });

  it('works each year out once', () => {
    const a = watcher.eclipsesIn(2030);
    expect(watcher.eclipsesIn(2030)).toBe(a);
    expect(a.length).toBeGreaterThanOrEqual(4);
  });
});

describe('eclipseName and clampDate', () => {
  it('names every kind', () => {
    const date = new Date();
    expect(eclipseName({ kind: 'solar', type: 'annular', date, gamma: 0 })).toBe(
      'Annular solar eclipse',
    );
    expect(eclipseName({ kind: 'lunar', type: 'penumbral', date, gamma: 0 })).toBe(
      'Penumbral lunar eclipse',
    );
  });

  it('keeps dates inside 1800–2050', () => {
    expect(clampDate(new Date('1600-01-01Z'))).toEqual(FIRST_DATE);
    expect(clampDate(new Date('2300-01-01Z'))).toEqual(LAST_DATE);
    const d = new Date('1990-05-05Z');
    expect(clampDate(d)).toEqual(d);
  });
});
