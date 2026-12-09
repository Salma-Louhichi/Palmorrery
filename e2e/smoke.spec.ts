import { expect, test } from '@playwright/test';

const deployed = Boolean(process.env.SMOKE_URL);

test('serves the build stamp', async ({ request }) => {
  const res = await request.get('/version.json');
  expect(res.status()).toBe(200);
  const { commit } = await res.json();
  expect(commit).toMatch(/^[0-9a-f]{7,40}$|^unknown$/);
});

test('opens, renders the solar system and keeps time', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await expect(page).toHaveTitle(/Palmorrery/);
  await page.getByRole('button', { name: 'Use mouse and keyboard' }).click();
  await expect(page.locator('#intro')).toBeHidden();

  // The frame loop is running: the readout shows a real frame rate.
  await expect(page.locator('#perf')).toHaveText(/^[1-9]\d* fps/, { timeout: 15_000 });
  await expect(page.locator('#title')).toHaveText('Solar System');

  // Time runs (about 20 days a second by default)…
  const date = page.locator('#date');
  const before = await date.inputValue();
  await expect.poll(() => date.inputValue()).not.toBe(before);

  // …and Now comes back to today (UT), once paused.
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Now' }).click();
  const today = new Date().toISOString().slice(0, 10);
  await expect(date).toHaveValue(today);

  expect(errors).toEqual([]);
});

test('jumps to a famous date and names it', async ({ page }) => {
  await page.goto('/?mode=mouse');
  await page.locator('#events').selectOption({ label: 'Apollo 11 lands on the Moon' });
  await expect(page.locator('#date')).toHaveValue('1969-07-20');
  await expect(page.locator('#event-caption')).toContainText('Apollo 11');
  await expect(page.locator('#play')).toHaveText('Play');

  await page.getByRole('button', { name: 'Now' }).click();
  await expect(page.locator('#event-caption')).toBeHidden();
});

test('switches models from the keyboard', async ({ page }) => {
  await page.goto('/?mode=mouse');
  await page.keyboard.press('2');
  await expect(page.locator('#title')).toHaveText('Milky Way');
  await expect(page.locator('#time-controls')).toBeHidden();
});

test('answers the location API with JSON', async ({ request }) => {
  test.skip(!deployed, 'The edge function only runs on Netlify.');
  const res = await request.get('/api/geo');
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('json');
  expect(await res.json()).toHaveProperty('country');
});
