import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthGuard } from './common/auth.guard.js';
import { Clock, SystemClock } from './common/clock.js';
import { JoseJwtVerifier, JwtVerifier } from './common/jwt-verifier.js';
import { HealthController } from './health.controller.js';
import { AccountService } from './me/account.service.js';
import { MeController } from './me/me.controller.js';
import { MissionsController } from './missions/missions.controller.js';
import { MissionsService } from './missions/missions.service.js';
import { SupabaseAdmin, SupabaseAdminClient } from './supabase/supabase-admin.js';

@Module({
  controllers: [HealthController, MeController, MissionsController],
  providers: [
    { provide: Clock, useClass: SystemClock },
    {
      provide: JwtVerifier,
      useFactory: () => JoseJwtVerifier.forSupabase(requireEnv('SUPABASE_URL')),
    },
    {
      provide: SupabaseAdmin,
      useFactory: () =>
        new SupabaseAdminClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_SECRET_KEY')),
    },
    AccountService,
    MissionsService,
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AppModule {}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}
