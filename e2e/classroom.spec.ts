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
  // Many steps over the real network: allow more than the default 45 s.
  test.setTimeout(120_000);
  const teacher = await (await browser.newContext()).newPage();
  const student = await (await browser.newContext()).newPage();

  await teacher.goto('./?mode=mouse');
  await teacher.getByRole('button', { name: /Classroom/ }).click();
  await teacher.getByRole('button', { name: 'Start a class' }).click();
  const codeText = await teacher.locator('.classroom-code').textContent({ timeout: 20_000 });
  const code = (codeText ?? '').replace(/^ORB-|-/g, '');
  expect(code).toMatch(/^[A-Z2-9]{6}$/);

  await student.goto(`./?join=${code}`);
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

  // The class code comes with a QR code of the link.
  await expect(teacher.locator('.classroom-qr svg')).toBeVisible();

  // The student's pointer shows on the teacher's screen.
  await student.mouse.move(300, 300);
  await student.mouse.move(320, 310);
  await expect(teacher.locator('.pointer', { hasText: 'Student' })).toBeVisible();

  // The teacher hides the panel; the class goes on in a small bar.
  await teacher.getByRole('button', { name: /Hide this panel/ }).click();
  await expect(teacher.locator('.classroom')).toBeHidden();
  await expect(teacher.locator('.classroom-pill')).toContainText('1 watching');

  // A raised hand shows on the bar; tapping it brings the panel back.
  await student.getByRole('button', { name: /Raise hand/ }).click();
  await expect(teacher.locator('.classroom-pill')).toContainText('✋ Student');
  await teacher.getByRole('button', { name: 'Open the class panel' }).click();
  await expect(teacher.locator('.classroom')).toBeVisible();
  await expect(teacher.locator('.classroom-pill')).toBeHidden();

  // The hand is listed in the panel, where the teacher can hand over control.
  await expect(teacher.locator('.classroom-hands')).toContainText('Student');
  await teacher.getByRole('button', { name: 'Give control' }).click();
  await expect(student.locator('.classroom-status')).toContainText('You are driving');
  await expect(teacher.locator('.classroom-driver')).toContainText('Student is driving');

  // Now the student drives: the teacher's screen follows the student's.
  await student.keyboard.press('4');
  await expect(student.locator('#title')).toHaveText(/Sun/);
  await expect(teacher.locator('#title')).toHaveText(/Sun/, { timeout: 10_000 });

  // The teacher takes it back.
  await teacher.getByRole('button', { name: 'Take back' }).click();
  await expect(student.locator('.classroom-status')).toContainText('Following the teacher');
  await teacher.keyboard.press('1');
  await expect(student.locator('#title')).toHaveText(/Solar/, { timeout: 10_000 });

  // Ending the class from the bar tells the student.
  await teacher.getByRole('button', { name: /Hide this panel/ }).click();
  await teacher.locator('.classroom-pill').getByRole('button', { name: 'End class' }).click();
  await expect(student.locator('.classroom-status')).toHaveText('The class has ended');
});
