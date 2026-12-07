export type MissionKind = 'count' | 'binary' | 'slots' | 'steps';
export type DayStatus = 'done' | 'short' | 'absent';

/** 하루 안의 체크 구간. start 포함, end 제외. 'HH:MM', end는 '24:00' 가능. */
export interface Slot {
  id: string;
  start: string;
  end: string;
}

export interface JudgeConfig {
  kind: MissionKind;
  target: number;
  slots: readonly Slot[];
}

export interface CheckinValue {
  value: number;
  slotId: string | null;
}

/** SPEC §2.2·§2.3: 기록 0건 = 결석, 출석 중 목표 충족 = 완료, 아니면 미달. */
export function judgeDay(config: JudgeConfig, checkins: readonly CheckinValue[]): DayStatus {
  if (checkins.length === 0) return 'absent';
  return isGoalMet(config, checkins) ? 'done' : 'short';
}

function isGoalMet(config: JudgeConfig, checkins: readonly CheckinValue[]): boolean {
  switch (config.kind) {
    case 'count':
      return checkins.reduce((sum, c) => sum + c.value, 0) >= config.target;
    case 'binary':
      return checkins.some((c) => c.value > 0);
    case 'slots':
      return config.slots.every((s) => checkins.some((c) => c.slotId === s.id && c.value > 0));
    case 'steps':
      return Math.max(...checkins.map((c) => c.value)) >= config.target;
  }
}

function toMinute(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h! * 60 + m!;
}

/** KST 분(0–1439)이 속한 구간 id, 없으면 null. */
export function slotOf(minuteOfDay: number, slots: readonly Slot[]): string | null {
  const slot = slots.find((s) => toMinute(s.start) <= minuteOfDay && minuteOfDay < toMinute(s.end));
  return slot?.id ?? null;
}
