import { Injectable } from '@nestjs/common';
import {
  isPlannedDay,
  judgeDay,
  toKstDate,
  type CreateMissionInput,
  type TodayMission,
  type TodayResponse,
} from '@switchflow/shared';
import { Clock } from '../common/clock.js';
import { SupabaseAdmin } from '../supabase/supabase-admin.js';
import { currentVersion, MissionStore, toPlanInput } from './mission-store.js';

@Injectable()
export class MissionsService {
  constructor(
    private readonly supabase: SupabaseAdmin,
    private readonly store: MissionStore,
    private readonly clock: Clock,
  ) {}

  /** 생성일(=첫 설정 적용일)은 서버 시각의 KST 날짜다. */
  async create(userId: string, input: CreateMissionInput): Promise<{ id: string }> {
    const createdOn = toKstDate(this.clock.now());
    const { data, error } = await this.supabase.client.rpc('create_mission', {
      p_user_id: userId,
      p_title: input.title,
      p_kind: input.kind,
      p_source: input.source,
      p_unit: input.unit,
      p_created_on: createdOn,
      p_cadence: input.cadence,
      p_weekdays: input.weekdays,
      p_target: input.target,
      p_slots: input.slots,
    });
    if (error) throw error;
    return { id: data as string };
  }

  /** 오늘(서버 시각 KST) 계획한 미션과 지금까지의 진행. 마감 전이라 기록이 없으면 'pending'. */
  async today(userId: string): Promise<TodayResponse> {
    const now = this.clock.now();
    const today = toKstDate(now);
    const [missions, suspensions, checkins] = await Promise.all([
      this.store.missions(userId),
      this.store.suspensions(userId),
      this.store.checkinsOn(userId, today),
    ]);

    const planned = missions.flatMap((m): TodayMission[] => {
      if (!isPlannedDay(toPlanInput(m, suspensions), today)) return [];
      const version = currentVersion(m.mission_versions, today)!;
      const mine = checkins.filter((c) => c.mission_id === m.id);
      const values = mine.map((c) => ({ value: c.value, slotId: c.slot_id }));
      const status = judgeDay(
        { kind: m.kind, target: version.target, slots: version.slots },
        values,
      );
      return [
        {
          id: m.id,
          title: m.title,
          kind: m.kind,
          cadence: version.cadence,
          target: version.target,
          unit: m.unit,
          slots: version.slots.map(({ id, label, start, end }) => ({ id, label, start, end })),
          progress: {
            status: status === 'absent' ? 'pending' : status,
            total:
              m.kind === 'steps'
                ? Math.max(0, ...values.map((v) => v.value))
                : values.reduce((sum, v) => sum + v.value, 0),
            checkedSlotIds: [
              ...new Set(mine.filter((c) => c.value > 0 && c.slot_id).map((c) => c.slot_id!)),
            ],
            recordCount: mine.length,
          },
        },
      ];
    });

    return { serverTime: now.toISOString(), kstDate: today, missions: planned };
  }
}
