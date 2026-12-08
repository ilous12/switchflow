/** Helpers for *.int.test.ts files that run against a local Supabase. */
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { AppModule } from '../../src/app.module.js';
import { Clock, FixedClock } from '../../src/common/clock.js';

const url = process.env.SUPABASE_URL;
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const secretKey = process.env.SUPABASE_SECRET_KEY;

export const localSupabaseEnabled = Boolean(
  url && publishableKey && secretKey && !url.includes('supabase.test'),
);

export function adminClient() {
  return createClient(url!, secretKey!, { auth: { persistSession: false } });
}

export async function createTestUser(): Promise<{ id: string; token: string }> {
  const email = `t-${randomUUID()}@example.com`;
  const password = 'test-pass-123';
  const { data, error } = await adminClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  const user = createClient(url!, publishableKey!, { auth: { persistSession: false } });
  const { data: signIn, error: signInError } = await user.auth.signInWithPassword({
    email,
    password,
  });
  if (signInError) throw signInError;
  return { id: data.user!.id, token: signIn.session!.access_token };
}

export async function createApp(clock: FixedClock): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(Clock)
    .useValue(clock)
    .compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  return app;
}

/** KST wall-clock time → instant. */
export function kst(dateTime: string): Date {
  return new Date(`${dateTime}+09:00`);
}
