/**
 * Integration test against a running local Supabase (`pnpm supabase start`).
 * Runs only when SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY are set.
 */
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';

const url = process.env.SUPABASE_URL;
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const secretKey = process.env.SUPABASE_SECRET_KEY;
const enabled = Boolean(url && publishableKey && secretKey && !url.includes('supabase.test'));

describe.skipIf(!enabled)('DELETE /me against local Supabase', () => {
  let app: INestApplication;
  const admin = enabled
    ? createClient(url!, secretKey!, { auth: { persistSession: false } })
    : null!;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });
  afterAll(() => app?.close());

  it('removes the auth user and all of their records, leaving others intact', async () => {
    const email = `delete-${randomUUID()}@example.com`;
    const password = 'delete-pass-123';
    const { data: created, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    expect(error).toBeNull();
    const userId = created.user!.id;

    const missionId = randomUUID();
    await admin
      .from('missions')
      .insert({
        id: missionId,
        user_id: userId,
        title: 'w',
        kind: 'count',
        created_on: '2026-12-07',
      })
      .throwOnError();
    await admin
      .from('checkins')
      .insert({
        client_id: randomUUID(),
        mission_id: missionId,
        user_id: userId,
        kst_date: '2026-12-07',
        value: 1,
      })
      .throwOnError();

    const userClient = createClient(url!, publishableKey!, { auth: { persistSession: false } });
    const { data: signIn } = await userClient.auth.signInWithPassword({ email, password });
    const token = signIn.session!.access_token;

    await request(app.getHttpServer())
      .delete('/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(204);

    const { count: missions } = await admin
      .from('missions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId);
    const { count: checkins } = await admin
      .from('checkins')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId);
    expect(missions).toBe(0);
    expect(checkins).toBe(0);
    const { data: lookup } = await admin.auth.admin.getUserById(userId);
    expect(lookup.user).toBeNull();
  });
});
