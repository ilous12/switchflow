import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '../common/auth.guard.js';
import type { AuthUser } from '../common/jwt-verifier.js';

@Controller('me')
export class MeController {
  @Get()
  me(@CurrentUser() user: AuthUser) {
    return { userId: user.id, email: user.email };
  }
}
