import { Controller, Get } from '@nestjs/common';
import { Clock } from './common/clock.js';
import { Public } from './common/auth.guard.js';

@Controller('health')
export class HealthController {
  constructor(private readonly clock: Clock) {}

  @Public()
  @Get()
  check() {
    return { status: 'ok', serverTime: this.clock.now().toISOString() };
  }
}
