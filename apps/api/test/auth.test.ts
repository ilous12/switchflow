import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { exportJWK, generateKeyPair, SignJWT, createLocalJWKSet } from 'jose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { Clock, FixedClock } from '../src/common/clock.js';
import { JoseJwtVerifier, JwtVerifier } from '../src/common/jwt-verifier.js';
import { SupabaseAdmin } from '../src/supabase/supabase-admin.js';

const ISSUER = 'http://supabase.test/auth/v1';
let app: INestApplication;
let privateKey: CryptoKey;
let otherKey: CryptoKey;

async function token(opts: { key?: CryptoKey; audience?: string; expiresIn?: string } = {}) {
  return new SignJWT({ role: 'authenticated', aal: 'aal1', email: 'a@example.com' })
    .setProtectedHeader({ alg: 'ES256', kid: 'test' })
    .setSubject('00000000-0000-0000-0000-00000000000a')
    .setIssuer(ISSUER)
    .setAudience(opts.audience ?? 'authenticated')
    .setIssuedAt()
    .setExpirationTime(opts.expiresIn ?? '5m')
    .sign(opts.key ?? privateKey);
}

beforeAll(async () => {
  const pair = await generateKeyPair('ES256');
  privateKey = pair.privateKey;
  otherKey = (await generateKeyPair('ES256')).privateKey;
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'test', alg: 'ES256' };

  process.env.SUPABASE_URL = 'http://supabase.test';
  process.env.SUPABASE_SECRET_KEY = 'unused';
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(JwtVerifier)
    .useValue(new JoseJwtVerifier(createLocalJWKSet({ keys: [jwk] }), ISSUER))
    .overrideProvider(SupabaseAdmin)
    .useValue({ client: {} })
    .overrideProvider(Clock)
    .useValue(new FixedClock(new Date('2026-12-07T15:00:00Z')))
    .compile();
  app = moduleRef.createNestApplication();
  await app.init();
});

afterAll(() => app.close());

describe('GET /health', () => {
  it('is public and reports server time from the injected clock', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', serverTime: '2026-12-07T15:00:00.000Z' });
  });
});

describe('auth guard', () => {
  it('rejects a missing token', () => request(app.getHttpServer()).get('/me').expect(401));

  it('rejects a non-Bearer scheme', async () =>
    request(app.getHttpServer())
      .get('/me')
      .set('Authorization', `Basic ${await token()}`)
      .expect(401));

  it('rejects a token signed by another key', async () =>
    request(app.getHttpServer())
      .get('/me')
      .set('Authorization', `Bearer ${await token({ key: otherKey })}`)
      .expect(401));

  it('rejects the wrong audience', async () =>
    request(app.getHttpServer())
      .get('/me')
      .set('Authorization', `Bearer ${await token({ audience: 'anon' })}`)
      .expect(401));

  it('rejects an expired token', async () =>
    request(app.getHttpServer())
      .get('/me')
      .set('Authorization', `Bearer ${await token({ expiresIn: '-1m' })}`)
      .expect(401));

  it('accepts a valid Supabase token', async () => {
    const res = await request(app.getHttpServer())
      .get('/me')
      .set('Authorization', `Bearer ${await token()}`)
      .expect(200);
    expect(res.body).toEqual({
      userId: '00000000-0000-0000-0000-00000000000a',
      email: 'a@example.com',
    });
  });
});
