import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  addDays,
  isPlannedDay,
  mergeMissionEdit,
  type MissionDetail,
  type MissionSettings,
  type UpdateMissionRequest,
  judgeDay,
  toKstDate,
  type CreateMissionInput,
  type TodayMission,
  type TodayResponse,
} from '@switchflow/shared';
import { Clock } from '../common/clock.js';
import { SupabaseAdmin } from '../supabase/supabase-admin.js';
import {
  currentVersion,
  MissionStore,
  toPlanInput,
  type MissionRow,
  type VersionRow,
} from './mission-store.js';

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

  /** 오늘 적용 중인 설정과, 있으면 내일부터 적용될 수정분. */
  async detail(userId: string, missionId: string): Promise<MissionDetail> {
    const mission = await this.store.mission(userId, missionId);
    if (!mission) throw new NotFoundException({ code: 'MISSION_NOT_FOUND' });
    const today = toKstDate(this.clock.now());
    const current = currentVersion(mission.mission_versions, today)!;
    const pending = pendingVersion(mission, today);
    return {
      id: mission.id,
      kind: mission.kind,
      current: toSettings(mission, current),
      pending: pending
        ? { ...toSettings(mission, pending), effectiveFrom: pending.effective_from }
        : null,
    };
  }

  /**
   * SPEC §2.3 규칙 9: 판정 설정은 다음 KST 날짜부터 적용한다. 이름·단위는 바로 바뀐다.
   * 같은 날 다시 고치면 아직 판정 전인 내일 설정을 덮어쓴다.
   */
  async update(
    userId: string,
    missionId: string,
    patch: UpdateMissionRequest,
  ): Promise<{ effectiveFrom: string }> {
    const mission = await this.store.mission(userId, missionId);
    if (!mission || mission.archived_on) throw new NotFoundException({ code: 'MISSION_NOT_FOUND' });
    const today = toKstDate(this.clock.now());
    const base = pendingVersion(mission, today) ?? currentVersion(mission.mission_versions, today)!;
    const merged = mergeMissionEdit(mission.kind, toSettings(mission, base), patch);
    if (!merged.success) {
      throw new BadRequestException({ code: 'VALIDATION_FAILED', issues: merged.error.issues });
    }
    const effectiveFrom = addDays(today, 1);
    const { data, error } = await this.supabase.client.rpc('update_mission', {
      p_user_id: userId,
      p_mission_id: missionId,
      p_title: merged.data.title,
      p_unit: merged.data.unit,
      p_effective_from: effectiveFrom,
      p_cadence: merged.data.cadence,
      p_weekdays: merged.data.weekdays,
      p_target: merged.data.target,
      p_slots: merged.data.slots,
    });
    if (error) throw error;
    if (data !== true) throw new NotFoundException({ code: 'MISSION_NOT_FOUND' });
    return { effectiveFrom };
  }
}

function pendingVersion(mission: MissionRow, today: string): VersionRow | null {
  const future = mission.mission_versions.filter((v) => v.effective_from > today);
  return future.sort((a, b) => b.effective_from.localeCompare(a.effective_from))[0] ?? null;
}

function toSettings(mission: MissionRow, v: VersionRow): MissionSettings {
  return {
    title: mission.title,
    unit: mission.unit,
    cadence: v.cadence,
    weekdays: v.weekdays,
    target: v.target,
    slots: v.slots.map(({ id, label, start, end }) => ({ id, label, start, end })),
  };
}
