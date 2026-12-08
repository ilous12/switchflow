import { Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Public } from '../common/auth.guard.js';
import { InternalJobGuard } from '../common/internal-job.guard.js';
import { ClosingService } from './closing.service.js';

/** Cloud Scheduler가 매일 00:05 KST에 부른다. 여러 번 불러도 안전하다. */
@Controller('internal/closing')
export class ClosingController {
  constructor(private readonly closing: ClosingService) {}

  @Public()
  @UseGuards(InternalJobGuard)
  @Post()
  @HttpCode(200)
  run() {
    return this.closing.run();
  }
}
