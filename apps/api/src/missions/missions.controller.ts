import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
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

  /** ?month=YYYY-MM (생략하면 서버 기준 이번 달) */
  @Get('missions/:id/history')
  history(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('month') month: string | undefined,
  ) {
    if (month !== undefined && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      throw new BadRequestException({ code: 'VALIDATION_FAILED' });
    }
    return this.missions.monthHistory(user.id, id, month);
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
