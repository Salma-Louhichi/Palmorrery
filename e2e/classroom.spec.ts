import { expect, test } from '@playwright/test';

/**
 * Two real browsers, through the real PeerJS signalling server: needs the internet, so it
 * runs only when CLASSROOM_E2E=1 (CI sets it).
 */
test.skip(
  !process.env.CLASSROOM_E2E,
  'Set CLASSROOM_E2E=1 to run (uses the public PeerJS server).',
);

test('a student follows the teacher’s view live', async ({ browser }) => {
  const teacher = await (await browser.newContext()).newPage();
  const student = await (await browser.newContext()).newPage();

  await teacher.goto('/?mode=mouse');
  await teacher.getByRole('button', { name: /Classroom/ }).click();
  await teacher.getByRole('button', { name: 'Start a class' }).click();
  const codeText = await teacher.locator('.classroom-code').textContent({ timeout: 20_000 });
  const code = (codeText ?? '').replace(/^ORB-|-/g, '');
  expect(code).toMatch(/^[A-Z2-9]{6}$/);

  await student.goto(`/?join=${code}`);
  await expect(student.locator('.classroom-status')).toContainText('Following the teacher', {
    timeout: 30_000,
  });
  await expect(teacher.locator('.classroom')).toContainText('1 watching');

  // The teacher switches to the Earth: the student's screen follows.
  await teacher.keyboard.press('3');
  await expect(teacher.locator('#title')).toHaveText(/Earth/);
  await expect(student.locator('#title')).toHaveText(await teacher.locator('#title').innerText());

  // And spreads it apart.
  await teacher.locator('#explode').fill('1');
  await expect(student.locator('#explode-value')).toHaveText('100', { timeout: 10_000 });

  // A raised hand reaches the teacher.
  await student.getByRole('button', { name: /Raise hand/ }).click();
  await expect(teacher.locator('.classroom-hands')).toContainText('Student');

  // Ending the class tells the student.
  await teacher.getByRole('button', { name: 'End class' }).click();
  await expect(student.locator('.classroom-status')).toHaveText('The class has ended');
});
