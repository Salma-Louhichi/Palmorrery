import { expect, test } from '@playwright/test';

test('is installable: a manifest with icons', async ({ request }) => {
  const res = await request.get('./manifest.webmanifest');
  expect(res.ok()).toBe(true);
  const m = await res.json();
  expect(m.display).toBe('standalone');
  expect(new URL(m.start_url, 'http://x').pathname).toBe(process.env.BASE_PATH ?? '/');
  for (const icon of m.icons) {
    expect((await request.get(new URL(icon.src, res.url()).href)).ok(), icon.src).toBe(true);
  }
  expect(m.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true);
});

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('./?mode=mouse');
  // Wait until the service worker controls the page (it claims clients when it activates).
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#title')).toHaveText('Solar System');
  await expect(page.locator('#perf')).toHaveText(/^[1-9]\d* fps/, { timeout: 15_000 });
  await context.setOffline(false);
});
