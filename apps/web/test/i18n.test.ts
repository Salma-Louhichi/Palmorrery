import { afterEach, describe, expect, it } from 'vitest';
import html from '../index.html?raw';
import { loadLanguage, pickLanguage, t } from '../src/i18n';
import { ar } from '../src/i18n/ar';
import { fr, type Message } from '../src/i18n/fr';
import { eclipseName, EventWatcher, presetEvents } from '../src/scene/timeline';
import { formatRate } from '../src/ui/Hud';

const languages = { fr, ar } as const;
const messages = Object.keys(fr) as Message[];
const blanks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

afterEach(() => loadLanguage('en'));

describe('pickLanguage', () => {
  it('takes the link, then the earlier choice, then the browser', () => {
    expect(pickLanguage('?lang=ar', 'fr', ['en-US'])).toBe('ar');
    expect(pickLanguage('', 'fr', ['ar-TN'])).toBe('fr');
    expect(pickLanguage('', null, ['de-DE', 'ar-TN', 'fr'])).toBe('ar');
    expect(pickLanguage('', null, ['FR-ca'])).toBe('fr');
  });

  it('falls back to English for anything else', () => {
    expect(pickLanguage('?lang=xx', 'constructor', ['de'])).toBe('en');
    expect(pickLanguage('', null, [])).toBe('en');
  });
});

describe('t', () => {
  it('gives the text in the loaded language, with its values', async () => {
    expect(t('Stop tour · {step} of {total}', { step: 2, total: 9 })).toBe('Stop tour · 2 of 9');
    await loadLanguage('fr');
    expect(t('Start camera')).toBe('Activer la caméra');
    expect(t('Stop tour · {step} of {total}', { step: 2, total: 9 })).toBe(
      'Arrêter la visite · 2 sur 9',
    );
    await loadLanguage('ar');
    expect(t('Saturn')).toBe('زحل');
  });

  it('leaves what a person typed alone, even if it looks like a pattern', async () => {
    await loadLanguage('fr');
    expect(t('Delete {name}', { name: '$& {name}' })).toBe('Supprimer $& {name}');
  });

  it('reaches eclipses, events and time speeds', async () => {
    await loadLanguage('fr');
    expect(eclipseName({ kind: 'solar', type: 'total', date: new Date(), gamma: 0 })).toBe(
      'Éclipse totale de Soleil',
    );
    expect(new EventWatcher().captionAt(new Date('1969-07-21T06:00Z'))).toMatch(/^Apollo 11 se/);
    expect(formatRate(900)).toBe('▶▶ 2,5 ans/s');
    await loadLanguage('ar');
    expect(presetEvents(new Date('2026-12-09')).every((e) => /[؀-ۿ]/.test(e.label))).toBe(true);
  });
});

describe.each(Object.entries(languages))('%s', (_, words) => {
  it('fills in the same values as the English', () => {
    for (const m of messages) expect(blanks(words[m]), m).toEqual(blanks(m));
  });

  it('has no empty or untrimmed text', () => {
    for (const m of messages) expect(words[m] && words[m].trim(), m).toBe(words[m]);
  });

  it('keeps the numbers of the English, so no fact changes in translation', () => {
    // Arabic spells out "3D" and "two million", so those are left out.
    const asWords = new Set([
      'over 1 million °C',
      '7 to 2 million °C',
      '2 million °C to 5,700 °C',
      'More than twice as massive as all other planets combined. The Great Red Spot is a storm wider than Earth.',
    ]);
    const digits = (s: string) => (s.match(/\d/g) ?? []).sort().join('');
    for (const m of messages)
      if (!asWords.has(m) && !m.includes('3D')) expect(digits(words[m]), m).toBe(digits(m));
  });
});

describe('index.html', () => {
  const body = html
    .slice(html.indexOf('<body>'))
    .replace(/<!--[\s\S]*?-->/g, '')
    // Not translated on purpose: the name of the site, and the technical readout.
    .replace(/<(\w+)[^>]*translate="no"[\s\S]*?<\/\1>/g, '');
  /** Symbols, keys and numbers read the same in every language. */
  const universal = /^([\d\s+−–—/]+|[TN]|CC|— fps)$/;
  const missing = (texts: string[]) =>
    texts
      .map((s) => s.replace(/\s+/g, ' ').trim())
      .filter((s) => s && !universal.test(s) && !Object.hasOwn(fr, s));

  it('has every text in the dictionaries', () => {
    expect(missing(body.split(/<[^>]*>/))).toEqual([]);
  });

  it('has every hidden label and tooltip in the dictionaries', () => {
    const found = [...body.matchAll(/(?:aria-label|title|placeholder)="([^"]*)"/g)];
    expect(found.length).toBeGreaterThan(10);
    expect(missing(found.map((m) => m[1] ?? ''))).toEqual([]);
  });
});
