import { expect, test, type Page } from '@playwright/test';

/**
 * Everything that loads code runs under the site's Content Security Policy (vite preview
 * serves the same headers as Netlify): the scene, hand tracking in its worker (on Chrome's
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

test('sends the security headers', async ({ request }) => {
  const res = await request.get('/');
  const h = res.headers();
  expect(h['content-security-policy']).toContain("default-src 'self'");
  expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(h['permissions-policy']).toContain('camera=(self)');
  expect(h['x-content-type-options']).toBe('nosniff');
});

test('hand tracking starts in its worker without breaking the policy', async ({ page }) => {
  const violations = await watchViolations(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Start camera' }).click();
  await expect(page.locator('#perf')).toContainText('in a worker', { timeout: 30_000 });
  expect(await violations()).toEqual([]);
});

test('trains both gesture models without breaking the policy', async ({ page }) => {
  const violations = await watchViolations(page);
  await page.goto('/?mode=mouse&train');
  await page.locator('.trainer-files input[type=file]').setInputFiles('e2e/fixtures/gestures.json');
  await expect(page.locator('.trainer-status')).toContainText('Imported 2 gestures');
  await page.getByRole('button', { name: 'Train' }).click();
  await expect(page.locator('.trainer-status')).toContainText('never saw', { timeout: 60_000 });
  await expect(page.locator('.trainer-results tbody tr')).toHaveCount(2);
  expect(await violations()).toEqual([]);
});
