import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthGuard } from './common/auth.guard.js';
import { Clock, SystemClock } from './common/clock.js';
import { JoseJwtVerifier, JwtVerifier } from './common/jwt-verifier.js';
import { HealthController } from './health.controller.js';
import { MeController } from './me/me.controller.js';

@Module({
  controllers: [HealthController, MeController],
  providers: [
    { provide: Clock, useClass: SystemClock },
    {
      provide: JwtVerifier,
      useFactory: () => JoseJwtVerifier.forSupabase(requireEnv('SUPABASE_URL')),
    },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AppModule {}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}
