import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { signInAsNewUser } from '../support';

test('a record made offline is queued, sent once when back online (SPEC §11-6)', async ({
  page,
  context,
}) => {
  await signInAsNewUser(page);
  await page.goto('/missions/new');
  await page.getByLabel('미션 이름').fill('스트레칭');
  await page.getByRole('button', { name: '미션 만들기' }).click();
  await expect(page).toHaveURL('/');

  const item = page.getByRole('listitem').filter({ hasText: '스트레칭' });
  const missionId = (await item
    .getByRole('link', { name: '스트레칭', exact: true })
    .getAttribute('href'))!
    .split('/')
    .pop()!;

  await context.setOffline(true);
  await item.getByRole('button', { name: '스트레칭 했다' }).click();
  await expect(item).toContainText('연결되지 않아 대기 중이에요');
  await expect(page.getByRole('status').filter({ hasText: '전송 대기 1건' })).toBeVisible();
  await expect(page.getByText(/마감\(자정\) 전에 전송되지 않으면/)).toBeVisible();

  await context.setOffline(false);
  await expect(page.getByRole('status').filter({ hasText: '전송 대기' })).toHaveCount(0);
  await expect(item).toContainText('완료');

  const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });
  const { count } = await admin
    .from('checkins')
    .select('*', { count: 'exact', head: true })
    .eq('mission_id', missionId);
  expect(count).toBe(1);
});

test('today is cached for the next visit and localStorage holds no token', async ({ page }) => {
  await signInAsNewUser(page);
  await page.goto('/missions/new');
  await page.getByLabel('미션 이름').fill('독서');
  await page.getByRole('button', { name: '미션 만들기' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: '독서' })).toBeVisible();

  const storage = await page.evaluate(() => ({ ...window.localStorage }));
  const snapshot = JSON.parse(storage['sf:v1:snapshot:today'] ?? 'null');
  expect(snapshot.missions.map((m: { title: string }) => m.title)).toEqual(['독서']);
  for (const value of Object.values(storage)) expect(value).not.toMatch(/eyJ[\w-]+\.[\w-]+\./);
});
