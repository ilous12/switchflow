import { addDays, type KstDate } from './kst-date.js';
import type { DayStatus } from './judge.js';
import { isPlannedDay, type PlanInput } from './planned-day.js';

/**
 * SPEC §2.3 규칙 6·7: 계획한 날만 최근부터 세며, 완료가 아닌 날(결석·미달)을 만나면 멈춘다.
 * 오늘은 마감 전이므로 완료했으면 세고, 아니면 건너뛴다. 비계획일·정지일은 건너뛴다.
 * statusOf는 마감된 날의 판정을 돌려준다(아직 마감 작업이 안 돈 날은 호출자가 judgeDay로 채운다).
 */
export function computeStreak(
  plan: PlanInput,
  today: KstDate,
  todayDone: boolean,
  statusOf: (day: KstDate) => DayStatus,
): number {
  let streak = isPlannedDay(plan, today) && todayDone ? 1 : 0;
  for (let day = addDays(today, -1); day >= plan.createdOn; day = addDays(day, -1)) {
    if (!isPlannedDay(plan, day)) continue;
    if (statusOf(day) !== 'done') break;
    streak += 1;
  }
  return streak;
}
