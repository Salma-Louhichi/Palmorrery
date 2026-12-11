import type { Message } from './fr';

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

/** A link's `?lang=` wins, then the visitor's earlier choice, then the browser's languages. */
export function pickLanguage(
  search: string,
  stored: string | null,
  browser: readonly string[],
): UiLang {
  const asked = new URLSearchParams(search).get('lang')?.toLowerCase();
  if (isUiLang(asked)) return asked;
  if (isUiLang(stored)) return stored;
  return browser.map((tag) => tag.toLowerCase().split('-')[0]).find(isUiLang) ?? 'en';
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
export async function startLanguage(): Promise<void> {
  const wanted = pickLanguage(location.search, readStore(), navigator.languages);
  try {
    if (wanted === 'ar') await import('./arabic-fonts');
    await loadLanguage(wanted);
  } catch (err) {
    console.warn('This language could not be loaded', err);
  }
  document.documentElement.lang = lang;
  document.documentElement.dir = isRtl() ? 'rtl' : 'ltr';
  if (dictionary) translatePage(document.body, dictionary);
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
  try {
    localStorage.setItem(STORE, next);
  } catch {
    // Storage is off: carry the choice in the address instead.
    url.searchParams.set('lang', next);
  }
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
