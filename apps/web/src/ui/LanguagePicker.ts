import { t, uiLang, UI_LANGUAGES, type UiLang } from '../i18n';

/**
 * Fills every `.languages` place on the page (the intro card and the readout) with one button
 * per language. Each is written in its own language, so people find theirs whatever is showing.
 */
export function addLanguagePickers(onPick: (lang: UiLang) => void): void {
  for (const place of document.querySelectorAll<HTMLElement>('.languages')) {
    place.setAttribute('role', 'group');
    place.setAttribute('aria-label', t('Language'));
    place.append(
      ...Object.entries(UI_LANGUAGES).map(([code, { label }]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.lang = code;
        b.textContent = label;
        b.setAttribute('aria-pressed', String(code === uiLang()));
        b.addEventListener('click', () => {
          if (code !== uiLang()) onPick(code as UiLang);
        });
        return b;
      }),
    );
  }
}
