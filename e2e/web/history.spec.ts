import { expect, test } from '@playwright/test';
import { signInAsNewUser } from '../support';

function kstDayOfMonth(): number {
  return Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', day: 'numeric' }).format(new Date()),
  );
}

test('streak and calendar after recording today', async ({ page }) => {
  await signInAsNewUser(page);
  await page.goto('/missions/new');
  await page.getByLabel('미션 이름').fill('명상');
  await page.getByRole('button', { name: '미션 만들기' }).click();
  await expect(page).toHaveURL('/');

  const item = page.getByRole('listitem').filter({ hasText: '명상' });
  await expect(item).toContainText('연속 0일');
  await item.getByRole('button', { name: '명상 했다' }).click();
  await expect(item).toContainText('연속 1일');

  await item.getByRole('link', { name: '명상', exact: true }).click();
  await expect(page.getByRole('heading', { name: '명상' })).toBeVisible();
  await expect(page.getByText('연속 1일')).toBeVisible();
  const today = kstDayOfMonth();
  await expect(page.getByRole('cell', { name: `${today}일 완료` })).toBeVisible();

  await page.getByRole('link', { name: '이전 달' }).click();
  await expect(page.getByRole('cell', { name: '1일 계획 없음' })).toBeVisible();
});
