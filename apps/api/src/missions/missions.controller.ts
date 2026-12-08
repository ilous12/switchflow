import { Body, Controller, Get, Post } from '@nestjs/common';
import { CreateMissionInput } from '@switchflow/shared';
import { CurrentUser } from '../common/auth.guard.js';
import type { AuthUser } from '../common/jwt-verifier.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { MissionsService } from './missions.service.js';

@Controller()
export class MissionsController {
  constructor(private readonly missions: MissionsService) {}

  @Post('missions')
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(CreateMissionInput)) input: CreateMissionInput,
  ) {
    return this.missions.create(user.id, input);
  }

  @Get('today')
  today(@CurrentUser() user: AuthUser) {
    return this.missions.today(user.id);
  }
}
