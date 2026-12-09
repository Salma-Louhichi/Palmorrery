import { expect, test, type Page } from '@playwright/test';

/**
 * Everything that loads code runs under the site's Content Security Policy (a <meta> tag in
 * the built page, exactly as deployed): the scene, hand tracking in its worker (on Chrome's
 * fake camera), and TensorFlow.js training. Any violation fails the test.
 */
test.use({
  launchOptions: {
    args: [
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
  },
  permissions: ['camera'],
});

async function watchViolations(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { cspViolations: string[] }).cspViolations = seen;
    document.addEventListener('securitypolicyviolation', (e) =>
      seen.push(`${e.violatedDirective} ${e.blockedURI}`),
    );
  });
  return () =>
    page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations);
}

test('sets a Content Security Policy for the page', async ({ page }) => {
  await page.goto('./');
  const csp = await page
    .locator('meta[http-equiv="Content-Security-Policy"]')
    .getAttribute('content');
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("script-src 'self' 'wasm-unsafe-eval'");
  expect(csp).not.toMatch(/'unsafe-eval'/);
});

test('hand tracking starts in its worker without breaking the policy', async ({ page }) => {
  const violations = await watchViolations(page);
  await page.goto('./');
  await page.getByRole('button', { name: 'Start camera' }).click();
  await expect(page.locator('#perf')).toContainText('in a worker', { timeout: 30_000 });
  expect(await violations()).toEqual([]);
});

test('trains both gesture models without breaking the policy', async ({ page }) => {
  test.setTimeout(120_000);
  const violations = await watchViolations(page);
  await page.goto('./?mode=mouse&train');
  const trainer = page.locator('.trainer');
  await expect(trainer.getByRole('button', { name: /Teach your first gesture/ })).toBeVisible();

  // Recorded examples without a model: loading them goes straight to learning, then Try it.
  await page.locator('.trainer-files input[type=file]').setInputFiles('e2e/fixtures/gestures.json');
  await expect(page.locator('.tg-score summary')).toContainText('out of', { timeout: 90_000 });
  await expect(page.locator('.tg-meters li')).toHaveCount(2);
  await expect(page.locator('.trainer-results tbody tr')).toHaveCount(2);
  // The fixture's "peace" is the app's own peace sign: the trainer says so.
  await expect(trainer).toContainText('looks like the app’s own peace sign');

  // Saved gestures become cards; one can be deleted on its own.
  await trainer.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('.tg-gesture')).toHaveCount(2);
  await trainer.getByRole('button', { name: 'Delete pinch' }).click();
  await expect(page.locator('.tg-gesture')).toHaveCount(1);
  await expect(page.locator('.tg-gesture')).toContainText('peace');
  await expect(page.locator('.tg-toast')).toContainText('was deleted');

  // The guided steps: pick an action, then the camera stage asks for the camera.
  await trainer.getByRole('button', { name: /Teach a new gesture/ }).click();
  await trainer.getByRole('button', { name: /Previous model/ }).click();
  await expect(trainer.getByRole('button', { name: 'Turn on the camera' })).toBeVisible();
  expect(await violations()).toEqual([]);
});
