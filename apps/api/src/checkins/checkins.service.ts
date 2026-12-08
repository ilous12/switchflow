import { HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import {
  decideCheckin,
  kstMinuteOfDay,
  toKstDate,
  type CheckinRejection,
  type RecordCheckinInput,
  type RecordCheckinResponse,
  type RecordedCheckin,
} from '@switchflow/shared';
import { Clock } from '../common/clock.js';
import {
  CHECKIN_COLUMNS,
  currentVersion,
  MissionStore,
  toPlanInput,
  type CheckinRow,
} from '../missions/mission-store.js';
import { SupabaseAdmin } from '../supabase/supabase-admin.js';

const UNIQUE_VIOLATION = '23505';

export class CheckinRejected extends HttpException {
  constructor(code: CheckinRejection) {
    super(
      { code },
      code === 'MISSION_NOT_FOUND' ? HttpStatus.NOT_FOUND : HttpStatus.UNPROCESSABLE_ENTITY,
    );
  }
}

@Injectable()
export class CheckinsService {
  constructor(
    private readonly supabase: SupabaseAdmin,
    private readonly store: MissionStore,
    private readonly clock: Clock,
  ) {}

  /**
   * SPEC §2.3: 서버 시각 하나로 날짜·구간을 정하고 저장한다.
   * 같은 clientId 재전송은 처음 저장한 기록을 그대로 돌려준다(멱등).
   */
  async record(userId: string, input: RecordCheckinInput): Promise<RecordCheckinResponse> {
    const existing = await this.findByClientId(input.clientId);
    if (existing) return this.replay(existing, userId, input.missionId);

    const now = this.clock.now();
    const today = toKstDate(now);
    const [mission, suspensions] = await Promise.all([
      this.store.mission(userId, input.missionId),
      this.store.suspensions(userId),
    ]);
    if (!mission) throw new CheckinRejected('MISSION_NOT_FOUND');

    const version = currentVersion(mission.mission_versions, today);
    const decision = decideCheckin({
      plan: toPlanInput(mission, suspensions),
      kind: mission.kind,
      slots: version?.slots ?? [],
      today,
      minuteOfDay: kstMinuteOfDay(now),
      value: input.value,
    });
    if (!decision.ok) throw new CheckinRejected(decision.rejection);

    const { data, error } = await this.supabase.client
      .from('checkins')
      .insert({
        client_id: input.clientId,
        mission_id: mission.id,
        user_id: userId,
        kst_date: today,
        slot_id: decision.slotId,
        value: input.value,
        server_time: now.toISOString(),
      })
      .select(CHECKIN_COLUMNS)
      .single();
    if (error?.code === UNIQUE_VIOLATION) {
      // Lost a race with a concurrent retry of the same clientId.
      const winner = await this.findByClientId(input.clientId);
      if (winner) return this.replay(winner, userId, input.missionId);
    }
    if (error) throw error;
    return { checkin: toDto(data as CheckinRow), replayed: false };
  }

  private async findByClientId(
    clientId: string,
  ): Promise<(CheckinRow & { user_id: string }) | null> {
    const { data, error } = await this.supabase.client
      .from('checkins')
      .select(`${CHECKIN_COLUMNS}, user_id`)
      .eq('client_id', clientId)
      .maybeSingle();
    if (error) throw error;
    return data as (CheckinRow & { user_id: string }) | null;
  }

  private replay(
    row: CheckinRow & { user_id: string },
    userId: string,
    missionId: string,
  ): RecordCheckinResponse {
    // A clientId reused for another user or mission is a client bug, not a replay.
    if (row.user_id !== userId || row.mission_id !== missionId) {
      throw new HttpException({ code: 'CLIENT_ID_CONFLICT' }, HttpStatus.CONFLICT);
    }
    return { checkin: toDto(row), replayed: true };
  }
}

function toDto(row: CheckinRow): RecordedCheckin {
  return {
    id: row.id,
    missionId: row.mission_id,
    kstDate: row.kst_date,
    serverTime: new Date(row.server_time).toISOString(),
    slotId: row.slot_id,
    value: row.value,
  };
}
