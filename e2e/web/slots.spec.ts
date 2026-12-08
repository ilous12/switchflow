import { expect, test, type Page } from '@playwright/test';
import { signInAsNewUser } from '../support';

function kstHour(): number {
  return Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Seoul',
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(new Date()),
  );
}
const hh = (h: number) => `${String(h).padStart(2, '0')}:00`;

async function startSlotsMission(page: Page, title: string) {
  await page.goto('/missions/new');
  await page.getByLabel('미션 이름').fill(title);
  await page.getByLabel('구간마다 체크').check();
}

test('check the current slot: the server picks it, the day stays short until all slots', async ({
  page,
}) => {
  await signInAsNewUser(page);
  await startSlotsMission(page, '카톡 응답');
  // Default template: 오전 00:00–12:00, 오후 12:00–(00:00 = midnight).
  await page.getByRole('button', { name: '미션 만들기' }).click();
  await expect(page).toHaveURL('/');

  const item = page.getByRole('listitem').filter({ hasText: '카톡 응답' }).first();
  await item.getByRole('button', { name: '카톡 응답 지금 구간 체크' }).click();
  await expect(item).toContainText(/등록됨 · 서버 시각/);
  const current = kstHour() < 12 ? '오전' : '오후';
  await expect(item.getByRole('list', { name: '카톡 응답 구간' })).toContainText(`${current} `);
  await expect(item.getByRole('listitem').filter({ hasText: current })).toContainText('✓ 체크함');
  await expect(item).toContainText('미달');
});

test('checking outside every slot is refused with a reason', async ({ page }) => {
  await signInAsNewUser(page);
  await startSlotsMission(page, '아침 스트레칭');
  const start = (kstHour() + 2) % 24;
  const group = page.getByRole('group', { name: '구간 2' });
  await group.getByRole('button', { name: '구간 2 삭제' }).click();
  const first = page.getByRole('group', { name: '구간 1' });
  await first.getByLabel('이름').fill('그때');
  await first.getByLabel('시작').fill(hh(start));
  await first.getByLabel('끝').fill(`${String(start).padStart(2, '0')}:30`);
  await page.getByRole('button', { name: '미션 만들기' }).click();
  await expect(page).toHaveURL('/');

  const item = page.getByRole('listitem').filter({ hasText: '아침 스트레칭' }).first();
  await item.getByRole('button', { name: '아침 스트레칭 지금 구간 체크' }).click();
  await expect(item.getByRole('alert')).toHaveText('지금은 체크할 수 있는 구간이 아니에요.');
});

test('overlapping slots are rejected at creation', async ({ page }) => {
  await signInAsNewUser(page);
  await startSlotsMission(page, '겹침');
  await page.getByRole('group', { name: '구간 1' }).getByLabel('끝').fill('13:00');
  await page.getByRole('button', { name: '미션 만들기' }).click();
  await expect(page.getByRole('alert').filter({ hasText: '겹치면 안 돼요' })).toBeVisible();
});
