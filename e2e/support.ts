import type { Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

/** Creates a confirmed user and puts its session into the page's cookie, as native would. */
export async function signInAsNewUser(page: Page): Promise<{ email: string }> {
  const url = process.env.SUPABASE_URL!;
  const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });
  const email = `e2e-${randomUUID()}@example.com`;
  const password = 'e2e-pass-123';
  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const client = createClient(url, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  const { data, error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;

  await page.goto('/settings');
  const status = await page.evaluate(
    async ({ accessToken, expiresAt }) =>
      (
        await fetch('/api/session', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ accessToken, expiresAt }),
        })
      ).status,
    { accessToken: data.session!.access_token, expiresAt: data.session!.expires_at! },
  );
  if (status !== 204) throw new Error(`session cookie not set: ${status}`);
  return { email };
}
