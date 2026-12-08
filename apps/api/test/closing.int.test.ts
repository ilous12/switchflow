import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FixedClock } from '../src/common/clock.js';
import {
  adminClient,
  createApp,
  createTestUser,
  kst,
  localSupabaseEnabled,
} from './support/local-supabase.js';

const SECRET = `test-${randomUUID()}`;

describe.skipIf(!localSupabaseEnabled)('closing job and streaks against local Supabase', () => {
  const clock = new FixedClock(kst('2026-12-07T09:00:00')); // Monday
  let app: INestApplication;

  beforeAll(async () => {
    process.env.INTERNAL_JOB_SECRET = SECRET;
    app = await createApp(clock);
  });
  afterAll(() => app?.close());

  const http = () => app.getHttpServer();
  const auth = (u: { token: string }) => ({ Authorization: `Bearer ${u.token}` });
  const at = (t: string) => clock.set(kst(t));
  const close = () =>
    request(http()).post('/internal/closing').set('x-job-secret', SECRET).expect(200);
  async function mission(u: { token: string }, body: object): Promise<string> {
    return (await request(http()).post('/missions').set(auth(u)).send(body).expect(201)).body.id;
  }
  const record = (u: { token: string }, missionId: string, value = 1) =>
    request(http())
      .post('/checkins')
      .set(auth(u))
      .send({ clientId: randomUUID(), missionId, value });
  const today = async (u: { token: string }) =>
    Object.fromEntries(
      (await request(http()).get('/today').set(auth(u)).expect(200)).body.missions.map(
        (m: { title: string; streak: number }) => [m.title, m],
      ),
    );
  async function results(missionId: string) {
    const { data } = await adminClient()
      .from('day_results')
      .select('kst_date, status, total')
      .eq('mission_id', missionId)
      .order('kst_date');
    return data;
  }

  it('rejects calls without the job secret', async () => {
    await request(http()).post('/internal/closing').expect(401);
    await request(http()).post('/internal/closing').set('x-job-secret', 'wrong').expect(401);
  });

  it('closes absent and short days per mission, idempotently (SPEC §11-3, §11-4)', async () => {
    const u = await createTestUser();
    at('2026-12-07T09:00:00');
    const a = await mission(u, { title: 'A', kind: 'binary', cadence: 'daily' });
    const b = await mission(u, { title: 'B', kind: 'count', cadence: 'daily', target: 3 });

    await record(u, a).expect(201);
    await record(u, b, 1).expect(201); // Mon: B short
    at('2026-12-08T20:00:00');
    await record(u, a).expect(201); // Tue: B absent

    at('2026-12-09T00:05:00');
    await close();
    expect(await results(a)).toEqual([
      { kst_date: '2026-12-07', status: 'done', total: 1 },
      { kst_date: '2026-12-08', status: 'done', total: 1 },
    ]);
    expect(await results(b)).toEqual([
      { kst_date: '2026-12-07', status: 'short', total: 1 },
      { kst_date: '2026-12-08', status: 'absent', total: 0 },
    ]);

    const t = await today(u);
    expect(t['A'].streak).toBe(2); // today not done yet: neither counted nor broken
    expect(t['B'].streak).toBe(0); // absence resets only B

    await close();
    expect(await results(b)).toHaveLength(2);

    await record(u, a).expect(201);
    expect((await today(u))['A'].streak).toBe(3);
  });

  it('counts not-yet-closed days from check-ins (before the 00:05 job)', async () => {
    const u = await createTestUser();
    at('2026-12-07T09:00:00');
    const a = await mission(u, { title: 'gap', kind: 'binary', cadence: 'daily' });
    await record(u, a).expect(201);
    at('2026-12-08T00:01:00');
    expect((await today(u))['gap'].streak).toBe(1);
  });

  it('suspension pauses judgment and keeps the streak (SPEC §11-4-1)', async () => {
    const u = await createTestUser();
    at('2026-12-01T09:00:00');
    const a = await mission(u, { title: 'S', kind: 'binary', cadence: 'daily' });
    for (const day of ['01', '02', '03', '04', '05']) {
      at(`2026-12-${day}T09:00:00`);
      await record(u, a).expect(201);
    }
    await adminClient()
      .from('account_suspensions')
      .insert({ user_id: u.id, starts_on: '2026-12-06', ends_on: '2026-12-09', reason: 'test' })
      .throwOnError();

    at('2026-12-07T12:00:00');
    expect((await record(u, a).expect(422)).body.code).toBe('ACCOUNT_SUSPENDED');

    at('2026-12-09T00:05:00');
    await close();
    const days = ((await results(a)) ?? []).map((r) => r.kst_date);
    expect(days).toEqual(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
    expect((await today(u))['S'].streak).toBe(5);
  });

  it('month history shows each day', async () => {
    const u = await createTestUser();
    at('2026-12-07T09:00:00');
    const a = await mission(u, {
      title: 'H',
      kind: 'count',
      cadence: 'weekly',
      weekdays: [1, 2, 3],
      target: 2,
    });
    await record(u, a, 2).expect(201); // Mon done
    at('2026-12-08T09:00:00');
    await record(u, a, 1).expect(201); // Tue short
    at('2026-12-09T10:00:00'); // Wed, nothing yet

    const res = await request(http())
      .get(`/missions/${a}/history?month=2026-12`)
      .set(auth(u))
      .expect(200);
    const byDay = Object.fromEntries(
      res.body.days.map((d: { day: string; status: string }) => [d.day, d.status]),
    );
    expect(byDay).toMatchObject({
      '2026-12-06': 'not_planned',
      '2026-12-07': 'done',
      '2026-12-08': 'short',
      '2026-12-09': 'pending',
      '2026-12-10': 'not_planned',
      '2026-12-14': 'upcoming',
    });
    expect(res.body.days).toHaveLength(31);
    expect(res.body.streak).toBe(0);
    await request(http()).get(`/missions/${a}/history?month=2026-13`).set(auth(u)).expect(400);
    const current = await request(http()).get(`/missions/${a}/history`).set(auth(u)).expect(200);
    expect(current.body.month).toBe('2026-12');
  });
});
