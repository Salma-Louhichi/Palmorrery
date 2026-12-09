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
  const violations = await watchViolations(page);
  await page.goto('./?mode=mouse&train');
  await page.locator('.trainer-files input[type=file]').setInputFiles('e2e/fixtures/gestures.json');
  await expect(page.locator('.trainer-status')).toContainText('Imported 2 gestures');
  await page.getByRole('button', { name: 'Train' }).click();
  await expect(page.locator('.trainer-status')).toContainText('never saw', { timeout: 60_000 });
  await expect(page.locator('.trainer-results tbody tr')).toHaveCount(2);
  expect(await violations()).toEqual([]);
});
