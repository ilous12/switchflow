import { expect, test } from '@playwright/test';
import { signInAsNewUser } from '../support';

test('without a session the today page waits for native', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('로그인 정보를 확인하고 있어요')).toBeVisible();
});

test('create a daily mission and see it on today', async ({ page }) => {
  await signInAsNewUser(page);

  await page.goto('/');
  await expect(page.getByRole('heading', { name: '오늘' })).toBeVisible();
  await expect(page.getByText('오늘 할 미션이 없어요')).toBeVisible();

  await page.getByRole('link', { name: '+ 미션 만들기' }).click();
  await page.getByLabel('미션 이름').fill('저녁 굶기');
  await page.getByRole('button', { name: '미션 만들기' }).click();

  await expect(page).toHaveURL('/');
  await expect(page.getByRole('listitem').filter({ hasText: '저녁 굶기' })).toBeVisible();
});
