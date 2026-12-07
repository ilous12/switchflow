import { Controller, Delete, Get, HttpCode } from '@nestjs/common';
import { CurrentUser } from '../common/auth.guard.js';
import type { AuthUser } from '../common/jwt-verifier.js';
import { AccountService } from './account.service.js';

@Controller('me')
export class MeController {
  constructor(private readonly account: AccountService) {}

  @Get()
  me(@CurrentUser() user: AuthUser) {
    return { userId: user.id, email: user.email };
  }

  @Delete()
  @HttpCode(204)
  async delete(@CurrentUser() user: AuthUser): Promise<void> {
    await this.account.deleteAccount(user.id);
  }
}
