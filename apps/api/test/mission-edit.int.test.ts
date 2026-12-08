import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FixedClock } from '../src/common/clock.js';
import { createApp, createTestUser, kst, localSupabaseEnabled } from './support/local-supabase.js';

describe.skipIf(!localSupabaseEnabled)('editing missions against local Supabase', () => {
  const clock = new FixedClock(kst('2026-12-07T09:00:00')); // Monday
  let app: INestApplication;
  let user: { id: string; token: string };
  let other: { id: string; token: string };

  beforeAll(async () => {
    app = await createApp(clock);
    [user, other] = await Promise.all([createTestUser(), createTestUser()]);
  });
  afterAll(() => app?.close());

  const http = () => app.getHttpServer();
  const auth = (u: { token: string }) => ({ Authorization: `Bearer ${u.token}` });
  const titles = async (u = user) =>
    (await request(http()).get('/today').set(auth(u)).expect(200)).body.missions.map(
      (m: { title: string }) => m.title,
    );
  const record = (missionId: string) =>
    request(http())
      .post('/checkins')
      .set(auth(user))
      .send({ clientId: randomUUID(), missionId, value: 1 });

  it('a settings change applies from the next KST day; the title changes now', async () => {
    clock.set(kst('2026-12-07T09:00:00'));
    const { body } = await request(http())
      .post('/missions')
      .set(auth(user))
      .send({ title: '운동', kind: 'binary', cadence: 'daily' })
      .expect(201);
    const id = body.id as string;

    clock.set(kst('2026-12-07T23:00:00'));
    const edit = await request(http())
      .patch(`/missions/${id}`)
      .set(auth(user))
      .send({ title: '헬스', cadence: 'weekly', weekdays: [3] })
      .expect(200);
    expect(edit.body).toEqual({ effectiveFrom: '2026-12-08' });

    // Monday: renamed, but still judged as daily.
    expect(await titles()).toContain('헬스');
    await record(id).expect(201);

    const detail = await request(http()).get(`/missions/${id}`).set(auth(user)).expect(200);
    expect(detail.body.current).toMatchObject({ title: '헬스', cadence: 'daily' });
    expect(detail.body.pending).toMatchObject({
      cadence: 'weekly',
      weekdays: [3],
      effectiveFrom: '2026-12-08',
    });

    // Tuesday: no longer planned.
    clock.set(kst('2026-12-08T09:00:00'));
    expect(await titles()).not.toContain('헬스');
    expect((await record(id).expect(422)).body.code).toBe('NOT_PLANNED_DAY');

    // Wednesday: planned.
    clock.set(kst('2026-12-09T09:00:00'));
    expect(await titles()).toContain('헬스');
    await record(id).expect(201);
  });

  it('editing twice on the same day keeps only the latest pending change', async () => {
    clock.set(kst('2026-12-07T09:00:00'));
    const { body } = await request(http())
      .post('/missions')
      .set(auth(user))
      .send({ title: '물', kind: 'count', cadence: 'daily', target: 8, unit: '잔' })
      .expect(201);
    await request(http())
      .patch(`/missions/${body.id}`)
      .set(auth(user))
      .send({ target: 6 })
      .expect(200);
    await request(http())
      .patch(`/missions/${body.id}`)
      .set(auth(user))
      .send({ unit: '컵' })
      .expect(200);
    const detail = await request(http()).get(`/missions/${body.id}`).set(auth(user)).expect(200);
    expect(detail.body.current).toMatchObject({ target: 8, unit: '컵' });
    expect(detail.body.pending).toMatchObject({ target: 6, unit: '컵' });
  });

  it('rejects invalid edits, kind changes, and other users', async () => {
    clock.set(kst('2026-12-07T09:00:00'));
    const { body } = await request(http())
      .post('/missions')
      .set(auth(user))
      .send({ title: 'x', kind: 'binary', cadence: 'daily' })
      .expect(201);
    await request(http())
      .patch(`/missions/${body.id}`)
      .set(auth(user))
      .send({ cadence: 'weekly', weekdays: [] })
      .expect(400);
    await request(http())
      .patch(`/missions/${body.id}`)
      .set(auth(user))
      .send({ kind: 'count' })
      .expect(400);
    await request(http())
      .patch(`/missions/${body.id}`)
      .set(auth(other))
      .send({ title: 'hijack' })
      .expect(404);
    await request(http()).get(`/missions/${body.id}`).set(auth(other)).expect(404);
    await request(http()).get('/missions/not-a-uuid').set(auth(user)).expect(400);
  });
});
