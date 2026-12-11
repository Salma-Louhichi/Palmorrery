/**
 * Picks the caption language for Quran translations from where the visitor is.
 *
 * Order: a `?country=XX` test override, then a country lookup service if the deploy has one
 * (VITE_GEO_URL; GitHub Pages has none), then the browser's time zone, then the region in
 * the browser language. A language the visitor picked themselves always wins over detection.
 * Only the country is ever used, never a city or an IP address.
 */

export type CaptionLang = 'ar' | 'en' | 'fr' | 'de' | 'es' | 'tr' | 'ur' | 'id';

export interface CaptionLanguage {
  /** Name of the language, written in that language. */
  label: string;
  /** alquran.cloud translation edition, or null for Arabic only. */
  edition: string | null;
  dir: 'ltr' | 'rtl';
}

export const CAPTION_LANGUAGES: Record<CaptionLang, CaptionLanguage> = {
  ar: { label: 'العربية', edition: null, dir: 'rtl' },
  en: { label: 'English', edition: 'en.sahih', dir: 'ltr' },
  fr: { label: 'Français', edition: 'fr.hamidullah', dir: 'ltr' },
  de: { label: 'Deutsch', edition: 'de.aburida', dir: 'ltr' },
  es: { label: 'Español', edition: 'es.cortes', dir: 'ltr' },
  tr: { label: 'Türkçe', edition: 'tr.diyanet', dir: 'ltr' },
  ur: { label: 'اردو', edition: 'ur.jalandhry', dir: 'rtl' },
  id: { label: 'Bahasa Indonesia', edition: 'id.indonesian', dir: 'ltr' },
};

export const isCaptionLang = (v: unknown): v is CaptionLang =>
  typeof v === 'string' && v in CAPTION_LANGUAGES;

const groups: Array<[CaptionLang, string]> = [
  // The Maghreb reads French captions: it is the usual second language there.
  ['fr', 'FR BE LU MC CH SN CI ML BF NE TD CF CM GA CG CD MG RW BI DJ BJ TG GN HT TN MA DZ MR KM'],
  ['ar', 'SA EG LY IQ JO KW OM QA YE BH LB SY SD AE PS'],
  ['de', 'DE AT LI'],
  ['es', 'ES MX AR CO CL PE VE EC GT CU BO DO HN PY SV NI CR PA UY GQ'],
  ['tr', 'TR CY'],
  ['ur', 'PK'],
  ['id', 'ID MY BN'],
];

export const COUNTRY_LANG: Readonly<Record<string, CaptionLang>> = Object.fromEntries(
  groups.flatMap(([lang, codes]) => codes.split(' ').map((c) => [c, lang])),
);

/** Caption language for an ISO 3166 country code. English everywhere else. */
export function langForCountry(code: string | null | undefined): CaptionLang {
  return (code && COUNTRY_LANG[code.toUpperCase()]) || 'en';
}

/**
 * Time zones by country, to guess the country without a lookup service: all of them for the
 * countries whose language the interface speaks (French, Arabic), the main ones elsewhere.
 */
const ZONES: Readonly<Record<string, string>> = {
  // French
  FR: 'Europe/Paris',
  BE: 'Europe/Brussels',
  LU: 'Europe/Luxembourg',
  MC: 'Europe/Monaco',
  CH: 'Europe/Zurich',
  TN: 'Africa/Tunis',
  DZ: 'Africa/Algiers',
  MA: 'Africa/Casablanca',
  MR: 'Africa/Nouakchott',
  SN: 'Africa/Dakar',
  CI: 'Africa/Abidjan',
  ML: 'Africa/Bamako',
  BF: 'Africa/Ouagadougou',
  NE: 'Africa/Niamey',
  TD: 'Africa/Ndjamena',
  CF: 'Africa/Bangui',
  CM: 'Africa/Douala',
  GA: 'Africa/Libreville',
  CG: 'Africa/Brazzaville',
  CD: 'Africa/Kinshasa Africa/Lubumbashi',
  RW: 'Africa/Kigali',
  BI: 'Africa/Bujumbura',
  DJ: 'Africa/Djibouti',
  BJ: 'Africa/Porto-Novo',
  TG: 'Africa/Lome',
  GN: 'Africa/Conakry',
  MG: 'Indian/Antananarivo',
  KM: 'Indian/Comoro',
  HT: 'America/Port-au-Prince',
  // Arabic
  SA: 'Asia/Riyadh',
  EG: 'Africa/Cairo',
  LY: 'Africa/Tripoli',
  IQ: 'Asia/Baghdad',
  JO: 'Asia/Amman',
  KW: 'Asia/Kuwait',
  OM: 'Asia/Muscat',
  QA: 'Asia/Qatar',
  YE: 'Asia/Aden',
  BH: 'Asia/Bahrain',
  LB: 'Asia/Beirut',
  SY: 'Asia/Damascus',
  SD: 'Africa/Khartoum',
  AE: 'Asia/Dubai',
  PS: 'Asia/Gaza Asia/Hebron',
  // The other caption languages, and English
  PK: 'Asia/Karachi',
  ID: 'Asia/Jakarta',
  MY: 'Asia/Kuala_Lumpur',
  DE: 'Europe/Berlin',
  AT: 'Europe/Vienna',
  ES: 'Europe/Madrid',
  TR: 'Europe/Istanbul',
  MX: 'America/Mexico_City',
  GB: 'Europe/London',
  US: 'America/New_York America/Chicago America/Denver America/Los_Angeles',
};

const TIME_ZONES: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(ZONES).flatMap(([code, zones]) => zones.split(' ').map((z) => [z, code])),
);

export const countryForTimeZone = (tz: string | undefined): string | null =>
  (tz && TIME_ZONES[tz]) || null;

/** Region subtag of a BCP 47 tag: `fr-TN` → `TN`. */
export function countryForLanguageTag(tag: string | undefined): string | null {
  const region = tag?.split('-').find((part, i) => i > 0 && /^[A-Za-z]{2}$/.test(part));
  return region ? region.toUpperCase() : null;
}

const isCountryCode = (v: unknown): v is string => typeof v === 'string' && /^[A-Z]{2}$/.test(v);

export type CountrySource = 'override' | 'network' | 'timezone' | 'browser';

/** `?country=TN` in the address, to see the page as a visitor from there would. */
export function countryInLink(search: string): string | null {
  const code = new URLSearchParams(search).get('country')?.toUpperCase();
  return isCountryCode(code) ? code : null;
}

/** The country from the browser's own hints, at once and without any network. */
export function guessCountry(
  timeZone: string | undefined,
  languages: readonly string[],
): { code: string; source: CountrySource } | null {
  const tz = countryForTimeZone(timeZone);
  if (tz) return { code: tz, source: 'timezone' };
  for (const tag of languages) {
    const code = countryForLanguageTag(tag);
    if (code) return { code, source: 'browser' };
  }
  return null;
}

export interface DetectOptions {
  search: string;
  fetchGeo: () => Promise<unknown>;
  timeZone: string | undefined;
  languages: readonly string[];
}

/** Finds the visitor's country. Never throws; returns null when nothing works. */
export async function detectCountry(
  o: DetectOptions,
): Promise<{ code: string; source: CountrySource } | null> {
  const override = countryInLink(o.search);
  if (override) return { code: override, source: 'override' };

  try {
    const geo = (await o.fetchGeo()) as { country?: unknown } | null;
    const code = typeof geo?.country === 'string' ? geo.country.toUpperCase() : null;
    if (isCountryCode(code)) return { code, source: 'network' };
  } catch {
    // No lookup service, or offline: fall through to the browser's hints.
  }

  return guessCountry(o.timeZone, o.languages);
}

/** Country name in the given language, using the browser's own data (no network). */
export function countryName(code: string, lang: CaptionLang): string {
  try {
    return new Intl.DisplayNames([lang], { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** One-line notice, in the caption language, shown the first time captions are turned on. */
export function detectedNotice(lang: CaptionLang, country: string): string {
  const c = countryName(country, lang);
  switch (lang) {
    case 'ar':
      return `البلد المكتشف: ${c}. تظهر الآيات بالعربية.`;
    case 'fr':
      return `Pays détecté : ${c}. Les sous-titres sont en français.`;
    case 'de':
      return `Erkanntes Land: ${c}. Die Untertitel sind auf Deutsch.`;
    case 'es':
      return `País detectado: ${c}. Los subtítulos están en español.`;
    case 'tr':
      return `Algılanan ülke: ${c}. Altyazılar Türkçe.`;
    case 'ur':
      return `معلوم شدہ ملک: ${c}۔ ترجمہ اردو میں ہے۔`;
    case 'id':
      return `Negara terdeteksi: ${c}. Terjemahan dalam Bahasa Indonesia.`;
    case 'en':
      return `Detected country: ${c}. Captions are in English.`;
  }
}
