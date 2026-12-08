import { expect, test, type Page } from '@playwright/test';
import { signInAsNewUser } from '../support';

const NAMES = ['월', '화', '수', '목', '금', '토', '일'];

/** Today's weekday index (0=Mon) in KST — the server's calendar, not the test machine's. */
function kstWeekdayIndex(): number {
  const day = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', weekday: 'short' }).format(
    new Date(),
  );
  return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(day);
}

async function createWeekly(page: Page, title: string, days: string[]) {
  await page.goto('/missions/new');
  await page.getByLabel('미션 이름').fill(title);
  await page.getByLabel('요일 선택').check();
  for (const d of days)
    await page.getByRole('group', { name: '수행할 요일' }).getByLabel(d).check();
  await page.getByRole('button', { name: '미션 만들기' }).click();
  await expect(page).toHaveURL('/');
}

test('weekly missions appear only on chosen KST weekdays', async ({ page }) => {
  await signInAsNewUser(page);
  const today = NAMES[kstWeekdayIndex()]!;
  const tomorrow = NAMES[(kstWeekdayIndex() + 1) % 7]!;

  await createWeekly(page, '오늘 요일 미션', [today]);
  await createWeekly(page, '내일 요일 미션', [tomorrow]);

  await expect(page.getByRole('listitem').filter({ hasText: '오늘 요일 미션' })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: '내일 요일 미션' })).toHaveCount(0);
});

test('weekly mission needs at least one weekday', async ({ page }) => {
  await signInAsNewUser(page);
  await createWeekly(page, '요일 없음', []).catch(() => undefined);
  await expect(
    page.getByRole('alert').filter({ hasText: '요일을 하나 이상 골라 주세요' }),
  ).toBeVisible();
});

test('editing schedules applies tomorrow; today keeps the current settings', async ({ page }) => {
  await signInAsNewUser(page);
  await page.goto('/missions/new');
  await page.getByLabel('미션 이름').fill('운동');
  await page.getByRole('button', { name: '미션 만들기' }).click();
  await expect(page).toHaveURL('/');

  await page.getByRole('link', { name: '운동 수정' }).click();
  await page.getByLabel('미션 이름').fill('헬스');
  await page.getByLabel('요일 선택').check();
  const notToday = NAMES[(kstWeekdayIndex() + 2) % 7]!;
  await page.getByRole('group', { name: '수행할 요일' }).getByLabel(notToday).check();
  await page.getByRole('button', { name: '저장' }).click();
  await expect(page).toHaveURL('/');

  // Renamed now, still planned today because the schedule change starts tomorrow.
  await expect(page.getByRole('listitem').filter({ hasText: '헬스' })).toBeVisible();

  await page.getByRole('link', { name: '헬스 수정' }).click();
  await expect(page.getByText(/부터 적용될 변경이 있어요/)).toBeVisible();
  await expect(page.getByRole('group', { name: '수행할 요일' }).getByLabel(notToday)).toBeChecked();
});
