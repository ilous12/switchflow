import { kstWeekday, type KstDate, type Weekday } from './kst-date.js';

export type Cadence = 'daily' | 'weekly';

/** 미션 설정 스냅샷. effectiveFrom 날짜부터 적용(설정 변경은 다음 KST 날짜로 저장된다). */
export interface MissionVersion {
  effectiveFrom: KstDate;
  cadence: Cadence;
  /** weekly에서 수행할 요일(1–7). daily에서는 쓰지 않는다. */
  weekdays: readonly Weekday[];
}

/** 계정 정지 기간. startsOn 포함, endsOn(해제일) 제외. endsOn=null이면 진행 중. */
export interface Suspension {
  startsOn: KstDate;
  endsOn: KstDate | null;
}

export interface PlanInput {
  createdOn: KstDate;
  /** 이 날짜부터 계획한 날이 아니다. */
  archivedOn: KstDate | null;
  versions: readonly MissionVersion[];
  suspensions: readonly Suspension[];
}

/** date에 적용되는 설정(effectiveFrom ≤ date 중 가장 늦은 것). */
export function versionOn(
  versions: readonly MissionVersion[],
  date: KstDate,
): MissionVersion | null {
  let found: MissionVersion | null = null;
  for (const v of versions) {
    if (v.effectiveFrom <= date && (found === null || v.effectiveFrom > found.effectiveFrom))
      found = v;
  }
  return found;
}

export function isSuspendedOn(suspensions: readonly Suspension[], date: KstDate): boolean {
  return suspensions.some((s) => s.startsOn <= date && (s.endsOn === null || date < s.endsOn));
}

/** SPEC §2.1 계획한 날. 정지 기간은 계획한 날이 아니다(규칙 12). */
export function isPlannedDay(plan: PlanInput, date: KstDate): boolean {
  if (date < plan.createdOn) return false;
  if (plan.archivedOn !== null && date >= plan.archivedOn) return false;
  if (isSuspendedOn(plan.suspensions, date)) return false;
  const version = versionOn(plan.versions, date);
  if (version === null) return false;
  return version.cadence === 'daily' || version.weekdays.includes(kstWeekday(date));
}
