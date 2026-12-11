import AxeBuilder from '@axe-core/playwright';
import { expect as baseExpect, test, type Page } from '@playwright/test';
import { ar } from '../apps/web/src/i18n/ar';
import { fr } from '../apps/web/src/i18n/fr';

// Changing the language loads the page again, which is slow on CI's software graphics.
const expect = baseExpect.configure({ timeout: 20_000 });

/** Visible text that is still the English one, though this language has its own. */
const leftInEnglish = (page: Page, words: Readonly<Record<string, string>>) =>
  page.evaluate((dictionary) => {
    const left: string[] = [];
    const nodes = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (nodes.nextNode()) {
      const text = (nodes.currentNode.textContent ?? '').replace(/\s+/g, ' ').trim();
      const translated = dictionary[text];
      if (translated !== undefined && translated !== text) left.push(text);
    }
    return left;
  }, words);

const offScreen = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, select, input, .readout, .dock')]
      .filter((el) => el.offsetParent !== null && !el.closest('#labels, .model-tabs'))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1);
      })
      .map((el) => el.id || el.className || el.tagName),
  );

const violations = async (page: Page) => {
  await page.waitForFunction(
    () =>
      document.body.classList.contains('ready') &&
      document.getAnimations().every((a) => !(a instanceof CSSTransition)),
  );
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
};

test.describe('a French browser', () => {
  test.use({ locale: 'fr-FR' });

  test('opens in French, and a French keyboard’s 1–4 change the model', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: 'Utiliser la souris et le clavier' }).click();
    await expect(page.locator('#title')).toHaveText('Système solaire');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    expect(await leftInEnglish(page, fr)).toEqual([]);
    // What the key marked 2 sends on an AZERTY keyboard.
    await page.evaluate(() =>
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'é', code: 'Digit2', bubbles: true, cancelable: true }),
      ),
    );
    await expect(page.locator('#title')).toHaveText('Voie lactée');
    expect(await violations(page)).toEqual([]);
  });
});

test('the picker changes the language, keeps the model, and is remembered', async ({ page }) => {
  test.slow(); // It loads the page four times.
  await page.goto('./');
  await page.locator('.intro').getByRole('button', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  // Still on the intro: only the language changed.
  await page.getByRole('button', { name: ar['Use mouse and keyboard'] }).click();
  await page.keyboard.press('3');
  await expect(page.locator('#title')).toHaveText(ar['Earth Interior']);

  await page.locator('.readout').getByRole('button', { name: 'Français' }).click();
  await expect(page.locator('#title')).toHaveText(fr['Earth Interior']);
  await expect(page.locator('#intro')).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');

  await page.goto('./');
  await expect(page.getByRole('button', { name: fr['Start camera'] })).toBeVisible();
});

test('Arabic mirrors the page and leaves nothing in English', async ({ page }) => {
  await page.goto('./?lang=ar&mode=mouse');
  await expect(page.locator('#perf')).toHaveText(/fps/);
  const title = await page.locator('.masthead').boundingBox();
  const readout = await page.locator('.readout').boundingBox();
  expect(title?.x ?? 0).toBeGreaterThan(readout?.x ?? Infinity);
  expect(await offScreen(page)).toEqual([]);
  expect(await leftInEnglish(page, ar)).toEqual([]);
  expect(await violations(page)).toEqual([]);

  await page.locator('#help-gestures summary').click();
  await page.locator('#teach').click();
  await expect(page.locator('.trainer')).toBeVisible();
  expect(await leftInEnglish(page, ar)).toEqual([]);
  // A change of language would lose a gesture being taught: it says so and stays.
  await page.evaluate(() =>
    document.querySelector<HTMLElement>('.readout .languages [lang="en"]')?.click(),
  );
  await expect(page.locator('#notice')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
});

test.describe('an English browser in Tunis', () => {
  test.use({ timezoneId: 'Africa/Tunis' });
  test.slow(); // Each opens the page several times.

  test('opens in French, says why, and goes back to English for good', async ({ page }) => {
    await page.goto('./');
    const notice = page.locator('.language-notice');
    await expect(notice).toContainText('Tunisie');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    expect(await violations(page)).toEqual([]);
    await notice.getByRole('button', { name: 'Switch to English' }).click();
    await expect(page.getByRole('button', { name: 'Start camera' })).toBeVisible();
    await page.goto('./');
    await expect(page.getByRole('button', { name: 'Start camera' })).toBeVisible();
    await expect(notice).toHaveCount(0);
    // The captions follow the language picked, not the country.
    await expect(page.locator('#cc-lang')).toHaveValue('en');
  });

  test('going on keeps French, and the notice doesn’t come back', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('.language-notice')).toBeVisible();
    await page.locator('#start-mouse').click();
    await page.goto('./');
    await expect(page.locator('#start-camera')).toHaveText(fr['Start camera']);
    await expect(page.locator('.language-notice')).toHaveCount(0);
  });
});

test('a link can show what another country gets, even past the welcome card', async ({ page }) => {
  await page.goto('./?country=SA&mode=mouse');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  const notice = page.locator('.language-notice.floating');
  await expect(notice).toBeVisible();
  await notice.getByRole('button', { name: 'Switch to English' }).click();
  await expect(page.locator('#title')).toHaveText('Solar System');
  expect(page.url()).not.toContain('country');
});
