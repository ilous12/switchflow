import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { CreateMissionInput, UpdateMissionRequest } from '@switchflow/shared';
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

  @Get('missions/:id')
  detail(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.missions.detail(user.id, id);
  }

  @Patch('missions/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateMissionRequest)) patch: UpdateMissionRequest,
  ) {
    return this.missions.update(user.id, id, patch);
  }

  @Get('today')
  today(@CurrentUser() user: AuthUser) {
    return this.missions.today(user.id);
  }
}
