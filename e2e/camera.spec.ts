import { expect, test } from '@playwright/test';

/** Switching between mouse and hand, on Chrome's fake camera. */
test.use({
  launchOptions: {
    args: [
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
  },
});

test('opens the help for the way you steer, and switches at any time', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./');
  await page.getByRole('button', { name: 'Use mouse and keyboard' }).click();
  const gestures = page.locator('#help-gestures');
  const pointer = page.locator('#help-pointer');
  const toggle = page.locator('#camera-toggle');
  await expect(pointer).toHaveAttribute('open', '');
  await expect(gestures).not.toHaveAttribute('open', '');

  // On and off twice: the second start must work with the same video element.
  for (let i = 0; i < 2; i++) {
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true', { timeout: 40_000 });
    await expect(gestures).toHaveAttribute('open', '');
    await expect(pointer).not.toHaveAttribute('open', '');
    await expect(page.locator('#perf')).toContainText('tracking', { timeout: 20_000 });

    await page.getByRole('button', { name: 'Turn off the camera' }).click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(pointer).toHaveAttribute('open', '');
    await expect(page.locator('#video')).toBeHidden();
    // Really off, not just hidden: the light goes out.
    expect(await page.evaluate(() => document.querySelector('video')!.srcObject)).toBeNull();
  }
});

test('says why when the camera can’t start, wherever it was started from', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException('no', 'NotAllowedError'));
  });
  await page.goto('./?mode=mouse');
  await page.locator('#camera-toggle').click();
  await expect(page.locator('#notice')).toContainText('Camera access was blocked');
  await expect(page.getByRole('button', { name: 'Use the camera' })).toBeEnabled();

  await page.goto('./');
  await page.getByRole('button', { name: 'Start camera' }).click();
  await expect(page.locator('#intro-error')).toContainText('Camera access was blocked');
  await expect(page.getByRole('button', { name: 'Try again' })).toBeEnabled();
});

test('remembers deleted gestures when the trainer is reopened', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./?mode=mouse');
  const trainer = page.locator('.trainer');
  await page.locator('#help-gestures summary').click();
  await page.locator('#teach').click();
  await page.locator('.trainer-files input[type=file]').setInputFiles('e2e/fixtures/gestures.json');
  await trainer.getByRole('button', { name: 'Save' }).click({ timeout: 90_000 });
  await expect(page.locator('.tg-gesture')).toHaveCount(2);

  // Saved while the page is open: still there after closing and opening again.
  await trainer.getByRole('button', { name: 'Close' }).click();
  await page.locator('#teach').click();
  await expect(page.locator('.tg-gesture')).toHaveCount(2);
  await trainer.getByRole('button', { name: 'Delete pinch' }).click();
  await expect(page.locator('.tg-gesture')).toHaveCount(1);
  await trainer.getByRole('button', { name: 'Close' }).click();
  await page.locator('#teach').click();
  await expect(page.locator('.tg-gesture')).toHaveCount(1);
});

test('explains itself in a browser without WebGL', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('./');
  await expect(page.locator('#unsupported')).toBeVisible();
  await expect(page.locator('#start-camera')).toBeHidden();
});

test('has a privacy page and a link preview', async ({ page, request }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'What happens to my video?' }).click();
  await expect(page.locator('#privacy')).toContainText('never leaves this device');
  await page.keyboard.press('Escape');
  await expect(page.locator('#privacy')).toBeHidden();

  const image = await page.locator('meta[property="og:image"]').getAttribute('content');
  const res = await request.get(`./${image!.split('/').pop()}`);
  expect(res.headers()['content-type']).toBe('image/jpeg');
});
