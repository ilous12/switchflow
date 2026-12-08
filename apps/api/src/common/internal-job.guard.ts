import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import { timingSafeEqual } from 'node:crypto';

/**
 * 예약 작업(Cloud Scheduler) 전용 엔드포인트 보호. 사용자 토큰이 아니라
 * x-job-secret 헤더를 INTERNAL_JOB_SECRET과 상수 시간으로 비교한다.
 * 비밀이 설정되지 않았으면 모두 거절한다.
 */
@Injectable()
export class InternalJobGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const expected = process.env.INTERNAL_JOB_SECRET;
    const given = context.switchToHttp().getRequest<Request>().header('x-job-secret');
    if (!expected || !given) throw new UnauthorizedException();
    const a = Buffer.from(given);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new UnauthorizedException();
    return true;
  }
}
