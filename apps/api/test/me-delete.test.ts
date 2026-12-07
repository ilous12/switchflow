import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { JwtVerifier } from '../src/common/jwt-verifier.js';
import { SupabaseAdmin } from '../src/supabase/supabase-admin.js';

const deleteUser = vi.fn();
let app: INestApplication;

beforeAll(async () => {
  process.env.SUPABASE_URL = 'http://supabase.test';
  process.env.SUPABASE_SECRET_KEY = 'unused';
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(JwtVerifier)
    .useValue({
      verify: async (token: string) => {
        if (token !== 'good') throw new Error('bad token');
        return { id: 'user-1', aal: 'aal1', email: 'a@example.com' };
      },
    })
    .overrideProvider(SupabaseAdmin)
    .useValue({ client: { auth: { admin: { deleteUser } } } })
    .compile();
  app = moduleRef.createNestApplication();
  await app.init();
});

afterAll(() => app.close());

describe('DELETE /me', () => {
  it('requires authentication', async () => {
    await request(app.getHttpServer()).delete('/me').expect(401);
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("deletes only the caller's own auth user", async () => {
    deleteUser.mockResolvedValueOnce({ data: {}, error: null });
    await request(app.getHttpServer())
      .delete('/me')
      .set('Authorization', 'Bearer good')
      .expect(204);
    expect(deleteUser).toHaveBeenCalledWith('user-1');
  });

  it('reports failure instead of pretending success', async () => {
    deleteUser.mockResolvedValueOnce({ data: null, error: new Error('boom') });
    await request(app.getHttpServer())
      .delete('/me')
      .set('Authorization', 'Bearer good')
      .expect(500);
  });
});
