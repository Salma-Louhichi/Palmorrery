import { eclipsesBetween, nextEclipse, type Eclipse } from '@palmorrery/orbital';
import { languageTag, t } from '../i18n';

/**
 * Dates worth visiting, and the eclipses near any date. Pure: no DOM, so it is tested alone.
 */

/** The JPL elements the planets use are fitted to 1800–2050. */
export const FIRST_DATE = new Date(Date.UTC(1800, 0, 1));
export const LAST_DATE = new Date(Date.UTC(2050, 11, 31, 23, 59));

export interface TimeEvent {
  id: string;
  /** Short name for the menu. */
  label: string;
  /** Shown on screen while the date is near. */
  caption: string;
  date: Date;
  /** Part to select when jumping there. */
  focus: string | null;
}

const ECLIPSE_NAMES = {
  solar: {
    total: 'Total solar eclipse',
    annular: 'Annular solar eclipse',
    partial: 'Partial solar eclipse',
    penumbral: 'Solar eclipse',
  },
  lunar: {
    total: 'Total lunar eclipse',
    partial: 'Partial lunar eclipse',
    penumbral: 'Penumbral lunar eclipse',
    annular: 'Lunar eclipse',
  },
} as const;

/** "Total solar eclipse". */
export const eclipseName = (e: Eclipse): string => t(ECLIPSE_NAMES[e.kind][e.type]);

let dayFormat: Intl.DateTimeFormat | null = null;
/** "6 Feb 2027", in the visitor's language (chosen before any date is shown). */
const day = (date: Date): string => {
  dayFormat ??= new Intl.DateTimeFormat(languageTag(), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return dayFormat.format(date);
};

/** Fixed historical moments, UT. */
const history = (): TimeEvent[] => [
  {
    id: 'apollo-11',
    label: t('Apollo 11 lands on the Moon'),
    caption: t('Apollo 11 lands on the Moon · 20 Jul 1969, 20:17 UT'),
    date: new Date('1969-07-20T20:17:40Z'),
    focus: 'moon',
  },
  {
    id: 'voyager-1',
    label: t('Voyager 1 launches'),
    caption: t('Voyager 1 launches for Jupiter and Saturn · 5 Sep 1977'),
    date: new Date('1977-09-05T12:56:00Z'),
    focus: 'jupiter',
  },
  {
    id: 'mars-2003',
    label: t('Mars at its closest in 60,000 years'),
    caption: t('Mars at its closest to Earth in 60,000 years · 27 Aug 2003'),
    date: new Date('2003-08-27T09:51:00Z'),
    focus: 'mars',
  },
  {
    id: 'great-conjunction',
    label: t('Jupiter and Saturn line up'),
    caption: t('Great conjunction: Jupiter and Saturn line up · 21 Dec 2020'),
    date: new Date('2020-12-21T18:20:00Z'),
    focus: 'saturn',
  },
];

function fromEclipse(id: string, label: string, e: Eclipse): TimeEvent {
  return {
    id,
    label,
    caption: `${eclipseName(e)} · ${day(e.date)}`,
    date: e.date,
    focus: e.kind === 'solar' ? 'moon' : 'earth',
  };
}

/** The menu: history, then the next solar and lunar eclipses after `now`. */
export function presetEvents(now: Date): TimeEvent[] {
  const events = history();
  const solar = nextEclipse(now, 'solar');
  const lunar = nextEclipse(now, 'lunar');
  if (solar)
    events.push(
      fromEclipse('next-solar', t('Next solar eclipse, {date}', { date: day(solar.date) }), solar),
    );
  if (lunar)
    events.push(
      fromEclipse('next-lunar', t('Next lunar eclipse, {date}', { date: day(lunar.date) }), lunar),
    );
  return events;
}

const DAY_MS = 86_400_000;

/**
 * Says what is happening near a date: a preset event or an eclipse within `windowDays`.
 * Eclipses are worked out one year at a time and kept, so scrubbing through time stays cheap.
 */
export class EventWatcher {
  private readonly years = new Map<number, Eclipse[]>();

  constructor(
    private readonly events: readonly TimeEvent[] = history(),
    private readonly windowDays = 1,
  ) {}

  eclipsesIn(year: number): Eclipse[] {
    let list = this.years.get(year);
    if (!list) {
      list = eclipsesBetween(new Date(Date.UTC(year, 0, 1)), new Date(Date.UTC(year + 1, 0, 1)));
      this.years.set(year, list);
    }
    return list;
  }

  /** Caption for the event or eclipse nearest `date` within the window, or null. */
  captionAt(date: Date): string | null {
    const t = date.getTime();
    const near = (d: Date) => Math.abs(d.getTime() - t) <= this.windowDays * DAY_MS;
    const event = this.events.find((e) => near(e.date));
    if (event) return event.caption;
    const year = date.getUTCFullYear();
    if (year < FIRST_DATE.getUTCFullYear() || year > LAST_DATE.getUTCFullYear()) return null;
    for (const y of [year - 1, year, year + 1]) {
      const e = this.eclipsesIn(y).find((x) => near(x.date));
      if (e) return `${eclipseName(e)} · ${day(e.date)}`;
    }
    return null;
  }
}

/** Keeps a date inside the range the orbital elements are valid for. */
export const clampDate = (date: Date): Date =>
  new Date(Math.min(LAST_DATE.getTime(), Math.max(FIRST_DATE.getTime(), date.getTime())));
