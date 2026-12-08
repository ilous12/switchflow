import type { KstDate } from './kst-date.js';
import { slotOf, type MissionKind, type Slot } from './judge.js';
import { isPlannedDay, isSuspendedOn, type PlanInput } from './planned-day.js';

export interface CheckinContext {
  plan: PlanInput;
  kind: MissionKind;
  /** 오늘 적용되는 설정의 구간 */
  slots: readonly Slot[];
  /** 서버 시각의 KST 날짜와 분 */
  today: KstDate;
  minuteOfDay: number;
  value: number;
}

export type CheckinDecision =
  | { ok: true; slotId: string | null }
  | {
      ok: false;
      rejection: 'ACCOUNT_SUSPENDED' | 'NOT_PLANNED_DAY' | 'INVALID_VALUE' | 'OUT_OF_SLOT';
    };

/** SPEC §2.3 규칙 1–3, 12: 기록을 받을지, 받으면 어느 구간인지 정한다. */
export function decideCheckin(c: CheckinContext): CheckinDecision {
  if (isSuspendedOn(c.plan.suspensions, c.today))
    return { ok: false, rejection: 'ACCOUNT_SUSPENDED' };
  if (!isPlannedDay(c.plan, c.today)) return { ok: false, rejection: 'NOT_PLANNED_DAY' };
  if ((c.kind === 'binary' || c.kind === 'slots') && c.value > 1) {
    return { ok: false, rejection: 'INVALID_VALUE' };
  }
  if (c.kind !== 'slots') return { ok: true, slotId: null };
  const slotId = slotOf(c.minuteOfDay, c.slots);
  return slotId === null ? { ok: false, rejection: 'OUT_OF_SLOT' } : { ok: true, slotId };
}
