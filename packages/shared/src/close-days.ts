import { addDays, type KstDate } from './kst-date.js';
import {
  judgeDay,
  type CheckinValue,
  type DayStatus,
  type JudgeConfig,
  type MissionKind,
} from './judge.js';
import { isPlannedDay, type PlanInput } from './planned-day.js';

/** 그날 적용되는 판정 설정. 계획한 날이면 항상 있다. */
export type DayConfigLookup = (day: KstDate) => JudgeConfig;

export interface DayResult {
  day: KstDate;
  status: DayStatus;
  total: number;
}

/** 화면에 보여 줄 그날의 양: count=합계, steps=최대값, binary/slots=체크 수. */
export function dayTotal(kind: MissionKind, values: readonly CheckinValue[]): number {
  if (kind === 'count') return values.reduce((sum, c) => sum + c.value, 0);
  if (kind === 'steps') return values.reduce((max, c) => Math.max(max, c.value), 0);
  return values.filter((c) => c.value > 0).length;
}

/**
 * SPEC §2.3 규칙 5: from~to(포함)의 계획한 날을 판정한다. 비계획일·정지일은 결과가 없다.
 * 마감 작업과, 아직 마감되지 않은 날의 스트릭 계산이 같은 함수를 쓴다.
 */
export function closeDays(
  plan: PlanInput,
  configOn: DayConfigLookup,
  checkinsOn: (day: KstDate) => readonly CheckinValue[],
  from: KstDate,
  to: KstDate,
): DayResult[] {
  const results: DayResult[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) {
    if (!isPlannedDay(plan, day)) continue;
    const config = configOn(day);
    const values = checkinsOn(day);
    results.push({ day, status: judgeDay(config, values), total: dayTotal(config.kind, values) });
  }
  return results;
}
