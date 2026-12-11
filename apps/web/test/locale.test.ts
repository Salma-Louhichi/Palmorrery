import { describe, expect, it, vi } from 'vitest';
import {
  CAPTION_LANGUAGES,
  COUNTRY_LANG,
  countryForLanguageTag,
  countryForTimeZone,
  countryName,
  detectCountry,
  detectedNotice,
  guessCountry,
  isCaptionLang,
  langForCountry,
} from '../src/i18n/locale';

const base = { search: '', fetchGeo: async () => null, timeZone: undefined, languages: [] };

describe('langForCountry', () => {
  it('maps countries to caption languages, English by default', () => {
    expect(langForCountry('TN')).toBe('fr');
    expect(langForCountry('ma')).toBe('fr');
    expect(langForCountry('SA')).toBe('ar');
    expect(langForCountry('DE')).toBe('de');
    expect(langForCountry('MX')).toBe('es');
    expect(langForCountry('TR')).toBe('tr');
    expect(langForCountry('PK')).toBe('ur');
    expect(langForCountry('ID')).toBe('id');
    expect(langForCountry('US')).toBe('en');
    expect(langForCountry(null)).toBe('en');
  });

  it('only offers languages that have a translation edition or are Arabic', () => {
    for (const [code, lang] of Object.entries(CAPTION_LANGUAGES)) {
      if (code === 'ar') expect(lang.edition).toBeNull();
      else expect(lang.edition?.startsWith(`${code}.`)).toBe(true);
      expect(isCaptionLang(code)).toBe(true);
    }
    expect(isCaptionLang('xx')).toBe(false);
  });
});

describe('browser hints', () => {
  it('reads the country from a time zone', () => {
    expect(countryForTimeZone('Africa/Tunis')).toBe('TN');
    expect(countryForTimeZone('Mars/Olympus')).toBeNull();
    expect(countryForTimeZone(undefined)).toBeNull();
  });

  it('reads the region from a language tag', () => {
    expect(countryForLanguageTag('fr-TN')).toBe('TN');
    expect(countryForLanguageTag('zh-Hant-tw')).toBe('TW');
    expect(countryForLanguageTag('en')).toBeNull();
  });
});

describe('detectCountry', () => {
  it('prefers the ?country= override', async () => {
    const fetchGeo = vi.fn(async () => ({ country: 'DE' }));
    await expect(detectCountry({ ...base, search: '?country=sa', fetchGeo })).resolves.toEqual({
      code: 'SA',
      source: 'override',
    });
    expect(fetchGeo).not.toHaveBeenCalled();
  });

  it('ignores a malformed override and uses the edge function', async () => {
    const found = await detectCountry({
      ...base,
      search: '?country=France',
      fetchGeo: async () => ({ country: 'fr' }),
    });
    expect(found).toEqual({ code: 'FR', source: 'network' });
  });

  it('falls back to the time zone, then the browser language', async () => {
    const failing = async () => {
      throw new Error('offline');
    };
    await expect(
      detectCountry({ ...base, fetchGeo: failing, timeZone: 'Asia/Karachi' }),
    ).resolves.toEqual({ code: 'PK', source: 'timezone' });
    await expect(
      detectCountry({
        ...base,
        fetchGeo: async () => ({ country: null }),
        languages: ['en', 'de-AT'],
      }),
    ).resolves.toEqual({ code: 'AT', source: 'browser' });
    await expect(detectCountry(base)).resolves.toBeNull();
  });
});

describe('notices', () => {
  it('names the country in the caption language', () => {
    expect(countryName('TN', 'fr')).toBe('Tunisie');
    expect(detectedNotice('fr', 'TN')).toContain('Tunisie');
    expect(detectedNotice('en', 'GB')).toContain('United Kingdom');
    for (const lang of Object.keys(CAPTION_LANGUAGES)) {
      expect(detectedNotice(lang as never, 'TN').length).toBeGreaterThan(10);
    }
  });
});

it('knows a time zone for every French- and Arabic-speaking country on the list', () => {
  const zones = Intl.supportedValuesOf('timeZone');
  const reached = new Set(zones.map((z) => guessCountry(z, [])?.code));
  const wanted = Object.keys(COUNTRY_LANG).filter((c) => /fr|ar/.test(COUNTRY_LANG[c] ?? ''));
  expect(wanted.filter((c) => !reached.has(c))).toEqual([]);
});
