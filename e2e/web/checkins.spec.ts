import { expect, test, type Page } from '@playwright/test';
import { signInAsNewUser } from '../support';

async function createBinaryMission(page: Page, title: string) {
  await page.goto('/missions/new');
  await page.getByLabel('미션 이름').fill(title);
  await page.getByRole('button', { name: '미션 만들기' }).click();
  await expect(page).toHaveURL('/');
}

test('record done and not-today, with server time shown', async ({ page }) => {
  await signInAsNewUser(page);
  await createBinaryMission(page, '저녁 굶기');
  await createBinaryMission(page, '야식 안 먹기');

  const fasting = page.getByRole('listitem').filter({ hasText: '저녁 굶기' });
  await expect(fasting).toContainText('아직 기록 없음');
  await fasting.getByRole('button', { name: '저녁 굶기 했다' }).click();
  await expect(fasting).toContainText(/등록됨 · 서버 시각 \d{2}:\d{2}:\d{2}/);
  await expect(fasting).toContainText('완료');

  // "오늘은 안 함" is attendance (미달), not absence.
  const snack = page.getByRole('listitem').filter({ hasText: '야식 안 먹기' });
  await snack.getByRole('button', { name: '야식 안 먹기 오늘은 안 함' }).click();
  await expect(snack).toContainText('미달');
});
