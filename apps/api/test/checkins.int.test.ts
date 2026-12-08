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

describe.skipIf(!localSupabaseEnabled)('POST /checkins against local Supabase', () => {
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

  async function createMission(body: object, as = user): Promise<string> {
    clock.set(kst('2026-12-07T09:00:00'));
    const res = await request(http()).post('/missions').set(auth(as)).send(body).expect(201);
    return res.body.id;
  }
  const record = (missionId: string, value = 1, clientId = randomUUID(), as = user) =>
    request(http()).post('/checkins').set(auth(as)).send({ clientId, missionId, value });

  it('attributes the record to the server-time KST day (SPEC §11-1)', async () => {
    const id = await createMission({ title: 'binary', kind: 'binary', cadence: 'daily' });

    clock.set(kst('2026-12-07T23:59:59'));
    const late = await record(id).expect(201);
    expect(late.body.checkin).toMatchObject({
      kstDate: '2026-12-07',
      serverTime: '2026-12-07T14:59:59.000Z',
    });

    clock.set(kst('2026-12-08T00:00:00'));
    const early = await record(id).expect(201);
    expect(early.body.checkin.kstDate).toBe('2026-12-08');
  });

  it('ignores client-sent date fields', async () => {
    const id = await createMission({ title: 'ignore', kind: 'binary', cadence: 'daily' });
    clock.set(kst('2026-12-07T10:00:00'));
    const res = await request(http())
      .post('/checkins')
      .set(auth(user))
      .send({ clientId: randomUUID(), missionId: id, value: 1, kstDate: '2020-01-01' })
      .expect(201);
    expect(res.body.checkin.kstDate).toBe('2026-12-07');
  });

  it('is idempotent per clientId, including concurrent retries (SPEC §11-6)', async () => {
    const id = await createMission({ title: 'idem', kind: 'count', cadence: 'daily', target: 8 });
    clock.set(kst('2026-12-07T10:00:00'));
    const clientId = randomUUID();
    const first = await record(id, 1, clientId).expect(201);
    const again = await record(id, 1, clientId).expect(200);
    expect(again.body).toEqual({ checkin: first.body.checkin, replayed: true });

    const racing = randomUUID();
    const results = await Promise.all([
      record(id, 1, racing),
      record(id, 1, racing),
      record(id, 1, racing),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 200, 201]);

    const { count } = await adminClient()
      .from('checkins')
      .select('*', { count: 'exact', head: true })
      .eq('mission_id', id);
    expect(count).toBe(2);
  });

  it('rejects a reused clientId for another mission', async () => {
    const a = await createMission({ title: 'a', kind: 'binary', cadence: 'daily' });
    const b = await createMission({ title: 'b', kind: 'binary', cadence: 'daily' });
    clock.set(kst('2026-12-07T10:00:00'));
    const clientId = randomUUID();
    await record(a, 1, clientId).expect(201);
    const res = await record(b, 1, clientId).expect(409);
    expect(res.body.code).toBe('CLIENT_ID_CONFLICT');
  });

  it('rejects a non-planned weekday (SPEC §11-2)', async () => {
    const id = await createMission({
      title: 'mwf',
      kind: 'binary',
      cadence: 'weekly',
      weekdays: [1, 3, 5],
    });
    clock.set(kst('2026-12-08T12:00:00')); // Tuesday
    const res = await record(id).expect(422);
    expect(res.body.code).toBe('NOT_PLANNED_DAY');
  });

  it('assigns slots from server time and rejects outside them', async () => {
    const id = await createMission({
      title: 'slots',
      kind: 'slots',
      cadence: 'daily',
      slots: [
        { id: 'am', label: '오전', start: '06:00', end: '12:00' },
        { id: 'pm', label: '오후', start: '12:00', end: '18:00' },
      ],
    });
    clock.set(kst('2026-12-07T11:59:59'));
    expect((await record(id).expect(201)).body.checkin.slotId).toBe('am');
    clock.set(kst('2026-12-07T12:00:00'));
    expect((await record(id).expect(201)).body.checkin.slotId).toBe('pm');
    clock.set(kst('2026-12-07T18:00:00'));
    expect((await record(id).expect(422)).body.code).toBe('OUT_OF_SLOT');
  });

  it('rejects values other than 0/1 for binary', async () => {
    const id = await createMission({ title: 'bin', kind: 'binary', cadence: 'daily' });
    clock.set(kst('2026-12-07T10:00:00'));
    expect((await record(id, 2).expect(422)).body.code).toBe('INVALID_VALUE');
  });

  it("cannot record on another user's mission", async () => {
    const id = await createMission({ title: 'mine', kind: 'binary', cadence: 'daily' });
    clock.set(kst('2026-12-07T10:00:00'));
    expect((await record(id, 1, randomUUID(), other).expect(404)).body.code).toBe(
      'MISSION_NOT_FOUND',
    );
  });

  it('rejects while the account is suspended', async () => {
    const suspended = await createTestUser();
    const id = await createMission({ title: 's', kind: 'binary', cadence: 'daily' }, suspended);
    await adminClient()
      .from('account_suspensions')
      .insert({ user_id: suspended.id, starts_on: '2026-12-07', reason: 'test' })
      .throwOnError();
    clock.set(kst('2026-12-07T10:00:00'));
    expect((await record(id, 1, randomUUID(), suspended).expect(422)).body.code).toBe(
      'ACCOUNT_SUSPENDED',
    );
  });

  it('today reports progress so far; no record yet is pending, not absent', async () => {
    const fresh = await createTestUser();
    const water = await createMission(
      { title: '물', kind: 'count', cadence: 'daily', target: 3, unit: '잔' },
      fresh,
    );
    await createMission({ title: '저녁 굶기', kind: 'binary', cadence: 'daily' }, fresh);
    clock.set(kst('2026-12-07T10:00:00'));
    await record(water, 1, randomUUID(), fresh).expect(201);
    await record(water, 1, randomUUID(), fresh).expect(201);

    const res = await request(http()).get('/today').set(auth(fresh)).expect(200);
    const byTitle = Object.fromEntries(
      res.body.missions.map((m: { title: string }) => [m.title, m]),
    );
    expect(byTitle['물'].progress).toMatchObject({ status: 'short', total: 2, recordCount: 2 });
    expect(byTitle['저녁 굶기'].progress).toMatchObject({ status: 'pending', total: 0 });

    await record(water, 1, randomUUID(), fresh).expect(201);
    const after = await request(http()).get('/today').set(auth(fresh)).expect(200);
    expect(
      after.body.missions.find((m: { title: string }) => m.title === '물').progress.status,
    ).toBe('done');
  });

  it('rejects malformed bodies', async () => {
    const res = await request(http())
      .post('/checkins')
      .set(auth(user))
      .send({ missionId: 'x' })
      .expect(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
  });
});
