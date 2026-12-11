import { devices, expect, test, type Page } from '@playwright/test';

/** The phone layout: nothing off screen, the scene clear, details in a sheet. */
// Everything about an iPhone SE but its browser engine: the tests run in Chromium.
const phone = { ...devices['iPhone SE'], defaultBrowserType: undefined };
test.use(phone);

/** Every visible control lies inside the screen (the model tabs swipe sideways). */
async function offScreen(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, select, input, .readout, .dock')]
      .filter((el) => el.offsetParent !== null && !el.closest('#labels, .model-tabs'))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1);
      })
      .map((el) => el.id || el.className || el.tagName),
  );
}

test('fits the screen and offers touch wording', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('button', { name: 'Explore by touch' })).toBeVisible();
  expect(await offScreen(page)).toEqual([]);
  await page.getByRole('button', { name: 'Explore by touch' }).click();
  await expect(page.locator('#perf')).toHaveText(/fps/);
  expect(await offScreen(page)).toEqual([]);
  // The zoom buttons give way to pinching; the time controls are all on screen.
  await expect(page.locator('#zoom-in')).toBeHidden();
  for (const id of ['#play', '#date', '#now', '#events'])
    await expect(page.locator(id)).toBeVisible();
});

test('keeps details in a sheet that opens only when asked', async ({ page }) => {
  await page.goto('./?mode=mouse');
  const sheet = page.locator('#panel');
  const toggle = page.locator('#sheet-toggle');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  const closed = (await sheet.boundingBox())?.height ?? 0;
  expect(closed).toBeLessThan(60);

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.info')).toBeVisible();
  await toggle.click();
  await expect(page.locator('.info')).toBeHidden();

  // Choosing a part names it on the closed sheet; its details wait for a tap.
  // (Time paused first, so the planet holds still to be tapped.)
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.locator('.label', { hasText: 'Jupiter' }).click();
  await expect(page.locator('#sheet-title')).toHaveText('Jupiter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.info .stats')).toBeHidden();
  await toggle.click();
  await expect(page.locator('.info .stats')).toBeVisible();
});

test('never lets two planet labels overlap', async ({ page }) => {
  await page.goto('./?mode=mouse');
  await expect(page.locator('#perf')).toHaveText(/fps/);
  const boxes = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('#labels .label')]
      .filter((l) => getComputedStyle(l).visibility === 'visible')
      .map((l) => l.getBoundingClientRect()),
  );
  expect(boxes.length).toBeGreaterThan(2);
  for (const [i, a] of boxes.entries()) {
    for (const b of boxes.slice(i + 1)) {
      const overlap = a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      expect(overlap).toBe(false);
    }
  }
});

for (const lang of ['fr', 'ar']) {
  test(`fits the screen in ${lang}`, async ({ page }) => {
    await page.goto(`./?lang=${lang}`);
    await expect(page.locator('#start-mouse')).toBeVisible();
    expect(await offScreen(page)).toEqual([]);
    await page.locator('#start-mouse').click();
    await expect(page.locator('#perf')).toHaveText(/fps/);
    expect(await offScreen(page)).toEqual([]);
    for (const id of ['#play', '#date', '#now', '#events'])
      await expect(page.locator(id)).toBeVisible();
  });
}

test('the notice about the language leaves both start buttons on screen', async ({ page }) => {
  for (const country of ['TN', 'SA']) {
    await page.goto(`./?country=${country}`);
    await expect(page.locator('.language-notice')).toBeVisible();
    await expect(page.locator('#start-camera')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('#start-mouse')).toBeInViewport({ ratio: 1 });
  }
  // Whatever doesn't fit can be scrolled to.
  const video = page.locator('.intro [data-privacy]');
  await video.scrollIntoViewIfNeeded();
  await expect(video).toBeInViewport({ ratio: 1 });
});
