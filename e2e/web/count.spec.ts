import { expect, test } from '@playwright/test';
import { signInAsNewUser } from '../support';

test('count mission: +1 three times then a typed amount reaches the goal', async ({ page }) => {
  await signInAsNewUser(page);

  await page.goto('/missions/new');
  await page.getByLabel('미션 이름').fill('물 마시기');
  await page.getByLabel('숫자 채우기').check();
  await page.getByLabel('하루 목표').fill('8');
  await page.getByLabel('단위 (선택)').fill('잔');
  await page.getByRole('button', { name: '미션 만들기' }).click();
  await expect(page).toHaveURL('/');

  const water = page.getByRole('listitem').filter({ hasText: '물 마시기' });
  await expect(water).toContainText('0/8잔');

  for (const expected of ['1/8잔', '2/8잔', '3/8잔']) {
    await water.getByRole('button', { name: '물 마시기 1잔 더하기' }).click();
    await expect(water).toContainText(expected);
  }
  await expect(water).toContainText('미달');

  await water.getByLabel('물 마시기 직접 입력').fill('5');
  await water.getByRole('button', { name: '물 마시기 입력한 만큼 더하기' }).click();
  await expect(water).toContainText('8/8잔');
  await expect(water).toContainText('완료');
});

test('count mission needs a valid target', async ({ page }) => {
  await signInAsNewUser(page);
  await page.goto('/missions/new');
  await page.getByLabel('미션 이름').fill('호흡');
  await page.getByLabel('숫자 채우기').check();
  await page.getByLabel('하루 목표').fill('1.5');
  await page.getByRole('button', { name: '미션 만들기' }).click();
  // The browser's own number validation stops a fractional target before it is sent.
  await expect(page).toHaveURL('/missions/new');
});
