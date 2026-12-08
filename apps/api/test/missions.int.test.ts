import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FixedClock } from '../src/common/clock.js';
import { createApp, createTestUser, kst, localSupabaseEnabled } from './support/local-supabase.js';

describe.skipIf(!localSupabaseEnabled)('missions against local Supabase', () => {
  const clock = new FixedClock(kst('2026-12-07T09:00:00')); // Monday
  let app: INestApplication;
  let alice: { id: string; token: string };
  let bob: { id: string; token: string };

  beforeAll(async () => {
    app = await createApp(clock);
    [alice, bob] = await Promise.all([createTestUser(), createTestUser()]);
  });
  afterAll(() => app?.close());

  const post = (token: string, body: object) =>
    request(app.getHttpServer())
      .post('/missions')
      .set('Authorization', `Bearer ${token}`)
      .send(body);
  const today = (token: string) =>
    request(app.getHttpServer()).get('/today').set('Authorization', `Bearer ${token}`);

  it('creates missions and lists only those planned for the server-time KST day', async () => {
    await post(alice.token, { title: '저녁 굶기', kind: 'binary', cadence: 'daily' }).expect(201);
    await post(alice.token, {
      title: '운동',
      kind: 'binary',
      cadence: 'weekly',
      weekdays: [1, 3, 5],
    }).expect(201);

    clock.set(kst('2026-12-07T23:59:59')); // still Monday in KST
    const monday = await today(alice.token).expect(200);
    expect(monday.body.kstDate).toBe('2026-12-07');
    expect(monday.body.missions.map((m: { title: string }) => m.title)).toEqual([
      '저녁 굶기',
      '운동',
    ]);
    expect(monday.body.missions[0]).toMatchObject({ kind: 'binary', cadence: 'daily', target: 1 });

    clock.set(kst('2026-12-08T00:00:00')); // Tuesday
    const tuesday = await today(alice.token).expect(200);
    expect(tuesday.body.kstDate).toBe('2026-12-08');
    expect(tuesday.body.missions.map((m: { title: string }) => m.title)).toEqual(['저녁 굶기']);
  });

  it("does not show other users' missions", async () => {
    const res = await today(bob.token).expect(200);
    expect(res.body.missions).toEqual([]);
  });

  it('rejects invalid input with a validation error', async () => {
    const res = await post(alice.token, { title: ' ', kind: 'binary', cadence: 'daily' }).expect(
      400,
    );
    expect(res.body.code).toBe('VALIDATION_FAILED');
    await post(alice.token, { title: 'x', kind: 'count', cadence: 'daily' }).expect(400);
  });

  it('requires authentication', async () => {
    await request(app.getHttpServer()).get('/today').expect(401);
    await request(app.getHttpServer()).post('/missions').send({}).expect(401);
  });
});
