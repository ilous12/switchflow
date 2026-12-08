import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthGuard } from './common/auth.guard.js';
import { Clock, SystemClock } from './common/clock.js';
import { JoseJwtVerifier, JwtVerifier } from './common/jwt-verifier.js';
import { HealthController } from './health.controller.js';
import { AccountService } from './me/account.service.js';
import { MeController } from './me/me.controller.js';
import { CheckinsController } from './checkins/checkins.controller.js';
import { ClosingController } from './closing/closing.controller.js';
import { ClosingService } from './closing/closing.service.js';
import { DayHistoryService } from './streaks/day-history.service.js';
import { CheckinsService } from './checkins/checkins.service.js';
import { MissionStore } from './missions/mission-store.js';
import { MissionsController } from './missions/missions.controller.js';
import { MissionsService } from './missions/missions.service.js';
import { SupabaseAdmin, SupabaseAdminClient } from './supabase/supabase-admin.js';

@Module({
  controllers: [
    HealthController,
    MeController,
    MissionsController,
    CheckinsController,
    ClosingController,
  ],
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
    MissionStore,
    MissionsService,
    CheckinsService,
    DayHistoryService,
    ClosingService,
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AppModule {}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}
