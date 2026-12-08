import { Injectable } from '@nestjs/common';
import {
  isPlannedDay,
  kstDate,
  toKstDate,
  type CreateMissionInput,
  type KstDate,
  type MissionVersion,
  type PlanInput,
  type Suspension,
  type TodayMission,
  type TodayResponse,
  type Weekday,
} from '@switchflow/shared';
import { Clock } from '../common/clock.js';
import { SupabaseAdmin } from '../supabase/supabase-admin.js';

interface VersionRow {
  effective_from: string;
  cadence: 'daily' | 'weekly';
  weekdays: number[];
  target: number;
  slots: unknown;
}

interface MissionRow {
  id: string;
  title: string;
  kind: TodayMission['kind'];
  unit: string | null;
  created_on: string;
  archived_on: string | null;
  mission_versions: VersionRow[];
}

@Injectable()
export class MissionsService {
  constructor(
    private readonly supabase: SupabaseAdmin,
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

  /** 오늘(서버 시각 KST) 계획한 미션만. */
  async today(userId: string): Promise<TodayResponse> {
    const now = this.clock.now();
    const today = toKstDate(now);
    const [missions, suspensions] = await Promise.all([
      this.loadMissions(userId),
      this.loadSuspensions(userId),
    ]);

    const planned = missions.flatMap((m) => {
      const plan = toPlanInput(m, suspensions);
      if (!isPlannedDay(plan, today)) return [];
      const version = currentVersion(m.mission_versions, today)!;
      return [
        {
          id: m.id,
          title: m.title,
          kind: m.kind,
          cadence: version.cadence,
          target: version.target,
          unit: m.unit,
        } satisfies TodayMission,
      ];
    });

    return { serverTime: now.toISOString(), kstDate: today, missions: planned };
  }

  private async loadMissions(userId: string): Promise<MissionRow[]> {
    const { data, error } = await this.supabase.client
      .from('missions')
      .select(
        'id, title, kind, unit, created_on, archived_on, mission_versions(effective_from, cadence, weekdays, target, slots)',
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data as MissionRow[];
  }

  private async loadSuspensions(userId: string): Promise<Suspension[]> {
    const { data, error } = await this.supabase.client
      .from('account_suspensions')
      .select('starts_on, ends_on')
      .eq('user_id', userId);
    if (error) throw error;
    return data.map((s) => ({
      startsOn: kstDate(s.starts_on as string),
      endsOn: s.ends_on ? kstDate(s.ends_on as string) : null,
    }));
  }
}

function toVersion(v: VersionRow): MissionVersion {
  return {
    effectiveFrom: kstDate(v.effective_from),
    cadence: v.cadence,
    weekdays: v.weekdays as Weekday[],
  };
}

function currentVersion(versions: VersionRow[], date: KstDate): VersionRow | null {
  let found: VersionRow | null = null;
  for (const v of versions) {
    if (v.effective_from <= date && (!found || v.effective_from > found.effective_from)) found = v;
  }
  return found;
}

function toPlanInput(m: MissionRow, suspensions: Suspension[]): PlanInput {
  return {
    createdOn: kstDate(m.created_on),
    archivedOn: m.archived_on ? kstDate(m.archived_on) : null,
    versions: m.mission_versions.map(toVersion),
    suspensions,
  };
}
