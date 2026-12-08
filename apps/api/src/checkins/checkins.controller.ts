import { Body, Controller, Post, Res } from '@nestjs/common';
import { RecordCheckinInput } from '@switchflow/shared';
import type { Response } from 'express';
import { CurrentUser } from '../common/auth.guard.js';
import type { AuthUser } from '../common/jwt-verifier.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { CheckinsService } from './checkins.service.js';

@Controller('checkins')
export class CheckinsController {
  constructor(private readonly checkins: CheckinsService) {}

  /** 201: 새로 저장 · 200: 같은 clientId로 이미 저장됨 · 404/422: 거절 사유 code */
  @Post()
  async record(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(RecordCheckinInput)) input: RecordCheckinInput,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.checkins.record(user.id, input);
    res.status(result.replayed ? 200 : 201);
    return result;
  }
}
