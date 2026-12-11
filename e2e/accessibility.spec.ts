import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * WCAG 2.1 A and AA rules, checked by axe-core on each screen, once the page has finished
 * fading in (mid-fade, every colour is measured against a half-transparent page).
 */
async function scan(page: Page) {
  await page.waitForFunction(
    () =>
      document.body.classList.contains('ready') &&
      document.getAnimations().every((a) => !(a instanceof CSSTransition)),
  );
  return new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
}

const summary = (r: Awaited<ReturnType<typeof scan>>) =>
  r.violations.map(
    (v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );

test('the intro screen', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('button', { name: 'Start camera' })).toBeVisible();
  expect(summary(await scan(page))).toEqual([]);
});

test('the main view, with every panel open', async ({ page }) => {
  await page.goto('./?mode=mouse');
  await expect(page.locator('#perf')).toHaveText(/fps/);
  await page.locator('details.help').nth(1).locator('summary').click();
  expect(summary(await scan(page))).toEqual([]);
});

test('the trainer and the classroom panels', async ({ page }) => {
  await page.goto('./?mode=mouse&train');
  await expect(page.locator('.trainer')).toBeVisible();
  expect(summary(await scan(page))).toEqual([]);
  // The trainer covers the header; close it to reach the Classroom button.
  await page.locator('.trainer header').getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: /Classroom/ }).click();
  await expect(page.locator('.classroom')).toBeVisible();
  expect(summary(await scan(page))).toEqual([]);
});

test('each file button in the trainer explains itself', async ({ page }) => {
  await page.goto('./?mode=mouse&train');
  const load = page.getByRole('button', { name: 'Load from a file' });
  const tip = page.locator('#tip-load');
  await expect(tip).toBeHidden();
  await load.hover();
  await expect(tip).toBeVisible();
  await expect(tip).toContainText('palmorrery-gestures.json');
  // Moving to the next one swaps the explanation.
  await page.getByRole('button', { name: 'Delete all' }).hover();
  await expect(tip).toBeHidden();
  await expect(page.locator('#tip-delete')).toBeVisible();
  // Read out by screen readers too.
  await expect(load).toHaveAccessibleDescription(/replaces the gestures you have now/);
});
