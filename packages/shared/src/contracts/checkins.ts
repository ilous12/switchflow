import { z } from 'zod';

/**
 * POST /checkins 요청. 날짜·시각·구간은 받지 않는다 — 서버가 자기 시각으로 정한다(SPEC §2.3).
 * clientId는 재전송을 한 건으로 합치는 멱등 키다.
 */
export const RecordCheckinInput = z.object({
  clientId: z.uuid(),
  missionId: z.uuid(),
  value: z.number().int().min(0).max(1_000_000),
});
export type RecordCheckinInput = z.infer<typeof RecordCheckinInput>;

export type CheckinRejection =
  'MISSION_NOT_FOUND' | 'NOT_PLANNED_DAY' | 'OUT_OF_SLOT' | 'ACCOUNT_SUSPENDED' | 'INVALID_VALUE';

export interface RecordedCheckin {
  id: string;
  missionId: string;
  kstDate: string;
  serverTime: string;
  slotId: string | null;
  value: number;
}

export interface RecordCheckinResponse {
  checkin: RecordedCheckin;
  /** true면 같은 clientId로 이미 저장된 기록을 돌려준 것. */
  replayed: boolean;
}
