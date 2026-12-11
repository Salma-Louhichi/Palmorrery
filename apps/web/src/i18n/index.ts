import type { Message } from './fr';
import { countryInLink, guessCountry, langForCountry } from './locale';

/**
 * The language of the interface: English, French or Arabic.
 *
 * Text is written in English where it is used, as `t('Start camera')`; the English is the key
 * into the other languages, which are separate files loaded only when needed. `t` accepts only
 * text that has a translation (see `Message`), so nothing can be forgotten.
 *
 * Captions for the recitation have their own, longer list of languages: see locale.ts.
 */

export type { Message };
export type UiLang = 'en' | 'fr' | 'ar';

/** Each language's own name, and the tag for its numbers and dates. */
export const UI_LANGUAGES: Record<UiLang, { label: string; tag: string }> = {
  en: { label: 'English', tag: 'en-GB' },
  fr: { label: 'Français', tag: 'fr-FR' },
  // Western digits, like the rest of the page (dates, dials, class codes).
  ar: { label: 'العربية', tag: 'ar-u-nu-latn' },
};

const STORE = 'palmorrery.lang';

type Dictionary = Readonly<Record<Message, string>>;

let lang: UiLang = 'en';
let dictionary: Dictionary | null = null;

export const uiLang = (): UiLang => lang;
export const isRtl = (): boolean => lang === 'ar';
export const languageTag = (): string => UI_LANGUAGES[lang].tag;

const isUiLang = (v: unknown): v is UiLang =>
  typeof v === 'string' && Object.hasOwn(UI_LANGUAGES, v);

/** The text in the visitor's language, with any `{name}` filled in. */
export function t(message: Message, values?: Readonly<Record<string, string | number>>): string {
  const text = dictionary?.[message] ?? message;
  if (!values) return text;
  return text.replace(/\{(\w+)\}/g, (whole, key: string) => String(values[key] ?? whole));
}

export interface LanguageHints {
  /** The address's query: `?lang=fr`, or `?country=TN` to see what a visitor there gets. */
  search: string;
  stored: string | null;
  /** The browser's languages, best first. */
  browser: readonly string[];
  timeZone: string | undefined;
}

export interface LanguagePick {
  lang: UiLang;
  /** The visitor asked for it, in a link or with the buttons. */
  chosen: boolean;
  /** The country that decided, when neither the visitor nor the browser did. */
  country: string | null;
}

/** French or Arabic where that is the usual language, else null. */
function languageOfCountry(code: string | null | undefined): UiLang | null {
  // Switzerland's captions are in French, but most people there read German.
  if (code === 'CH') return null;
  const found = langForCountry(code);
  return found === 'fr' || found === 'ar' ? found : null;
}

/**
 * The visitor's own choice wins, then a browser set to French or Arabic, then the country's
 * language. So a browser left in English in Tunis opens in French, with a notice that offers
 * English (see LanguageNotice.ts).
 */
export function pickLanguage(o: LanguageHints): LanguagePick {
  const asked = new URLSearchParams(o.search).get('lang')?.toLowerCase();
  if (isUiLang(asked)) return { lang: asked, chosen: true, country: null };

  const pretend = countryInLink(o.search);
  if (!pretend) {
    if (isUiLang(o.stored)) return { lang: o.stored, chosen: true, country: null };
    const first = o.browser.map((tag) => tag.toLowerCase().split('-')[0]).find(isUiLang);
    if (first && first !== 'en') return { lang: first, chosen: false, country: null };
  }
  const country = pretend ?? guessCountry(o.timeZone, o.browser)?.code ?? null;
  const local = languageOfCountry(country);
  return local
    ? { lang: local, chosen: false, country }
    : { lang: 'en', chosen: false, country: null };
}

/** Switches `t` to a language. Anything already on screen stays as it was. */
export async function loadLanguage(next: UiLang): Promise<void> {
  if (next === 'fr') dictionary = (await import('./fr')).fr;
  else if (next === 'ar') dictionary = (await import('./ar')).ar;
  else dictionary = null;
  lang = next;
}

const readStore = (): string | null => {
  try {
    return localStorage.getItem(STORE);
  } catch {
    return null;
  }
};

/** Picks and loads the language, then translates the page. Falls back to English. */
export async function startLanguage(): Promise<LanguagePick> {
  const pick = pickLanguage({
    search: location.search,
    stored: readStore(),
    browser: navigator.languages,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  try {
    if (pick.lang === 'ar') await import('./arabic-fonts');
    await loadLanguage(pick.lang);
  } catch (err) {
    console.warn('This language could not be loaded', err);
  }
  document.documentElement.lang = lang;
  document.documentElement.dir = isRtl() ? 'rtl' : 'ltr';
  if (dictionary) translatePage(document.body, dictionary);
  // `lang` is still English if the file could not be loaded: then no country decided anything.
  return lang === pick.lang ? pick : { lang, chosen: false, country: null };
}

/** Keeps a language for the next visits. False if the browser doesn't allow it. */
export function rememberLanguage(next: UiLang): boolean {
  try {
    localStorage.setItem(STORE, next);
    return true;
  } catch {
    return false;
  }
}

/**
 * Remembers a new language and opens the page again in it: every label, panel and model is
 * then built in that language, with nothing left over from the last one.
 */
export function changeLanguage(next: UiLang): void {
  const url = new URL(location.href);
  url.searchParams.delete('lang');
  // Already in that class or not, opening the page again shouldn't join one.
  url.searchParams.delete('join');
  // Pretending to be somewhere would bring that country's language straight back.
  url.searchParams.delete('country');
  // If storage is off, carry the choice in the address instead.
  if (!rememberLanguage(next)) url.searchParams.set('lang', next);
  if (url.href === location.href) location.reload();
  else location.replace(url);
}

const ATTRIBUTES = ['aria-label', 'title', 'placeholder'] as const;

/** Translates the text already in index.html, except inside `translate="no"`. */
function translatePage(root: HTMLElement, words: Readonly<Record<string, string>>): void {
  const skip = (el: Element | null) => Boolean(el?.closest('[translate="no"], script, style'));
  const nodes = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (nodes.nextNode()) {
    const node = nodes.currentNode as Text;
    const text = node.data.replace(/\s+/g, ' ');
    const translated = words[text.trim()];
    if (translated === undefined || skip(node.parentElement)) continue;
    // Keep the spaces around it: they separate it from bold text next to it.
    node.data = text.replace(text.trim(), () => translated);
  }
  for (const el of root.querySelectorAll('[aria-label], [title], [placeholder]')) {
    if (skip(el)) continue;
    for (const name of ATTRIBUTES) {
      const translated = words[el.getAttribute(name) ?? ''];
      if (translated !== undefined) el.setAttribute(name, translated);
    }
  }
}
