import { rememberLanguage, t, uiLang, type UiLang } from '../i18n';
import { countryName } from '../i18n/locale';

/**
 * Says that the language came from the visitor's country, with a way back to English.
 *
 * It sits in the welcome card, or floats over the scene for links that skip the card. Closing
 * it, or going on past the card, keeps the language, so it never comes back.
 */
export function showLanguageNotice(country: string, onPick: (lang: UiLang) => void): void {
  const intro = document.getElementById('intro');
  const card = intro?.hidden ? null : intro?.querySelector('.intro-card .languages');

  const root = document.createElement('div');
  root.className = 'language-notice';
  root.setAttribute('role', 'status');
  const text = document.createElement('p');
  text.textContent = t('Country detected: {country}. The app is in the language used there.', {
    country: countryName(country, uiLang()),
  });

  // In English on purpose: it is for people who can't read the rest of the notice.
  const english = document.createElement('button');
  english.type = 'button';
  english.lang = 'en';
  english.textContent = 'Switch to English';
  english.addEventListener('click', () => onPick('en'));

  const ok = document.createElement('button');
  ok.type = 'button';
  ok.className = 'ok';
  ok.textContent = t('OK');
  const accept = () => {
    rememberLanguage(uiLang());
    root.remove();
  };
  ok.addEventListener('click', accept);
  for (const id of ['start-camera', 'start-mouse'])
    document.getElementById(id)?.addEventListener('click', accept, { once: true });

  root.append(text, english, ok);
  if (card) card.after(root);
  else {
    root.classList.add('floating');
    document.body.append(root);
  }
}
