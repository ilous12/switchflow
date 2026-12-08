import { Injectable, Logger } from '@nestjs/common';
import {
  addDays,
  closeDays,
  kstDate,
  toKstDate,
  type CheckinValue,
  type KstDate,
  type Suspension,
} from '@switchflow/shared';
import { Clock } from '../common/clock.js';
import { currentVersion, toPlanInput, type MissionRow } from '../missions/mission-store.js';
import { SupabaseAdmin } from '../supabase/supabase-admin.js';

const PAGE = 500;

export interface ClosingSummary {
  closedThrough: string;
  missions: number;
  results: number;
}

type ClosingMission = MissionRow & { user_id: string };

/**
 * SPEC §2.3 규칙 5: 어제(KST)까지 계획한 날을 확정한다.
 * 미션마다 마지막으로 확정한 다음 날부터 이어서 하므로, 작업이 빠지거나 두 번 돌아도 결과가 같다.
 */
@Injectable()
export class ClosingService {
  private readonly logger = new Logger(ClosingService.name);

  constructor(
    private readonly supabase: SupabaseAdmin,
    private readonly clock: Clock,
  ) {}

  async run(): Promise<ClosingSummary> {
    const yesterday = addDays(toKstDate(this.clock.now()), -1);
    let missions = 0;
    let results = 0;
    for (let offset = 0; ; offset += PAGE) {
      const batch = await this.missionPage(offset);
      if (batch.length === 0) break;
      missions += batch.length;
      results += await this.closeBatch(batch, yesterday);
      if (batch.length < PAGE) break;
    }
    this.logger.log(`closed through ${yesterday}: ${missions} missions, ${results} results`);
    return { closedThrough: yesterday, missions, results };
  }

  private async missionPage(offset: number): Promise<ClosingMission[]> {
    const { data, error } = await this.supabase.client
      .from('missions')
      .select(
        'id, user_id, title, kind, unit, created_on, archived_on, mission_versions(effective_from, cadence, weekdays, target, slots)',
      )
      .order('id')
      .range(offset, offset + PAGE - 1);
    if (error) throw error;
    return data as ClosingMission[];
  }

  private async closeBatch(batch: ClosingMission[], yesterday: KstDate): Promise<number> {
    const ids = batch.map((m) => m.id);
    const [lastClosed, suspensions] = await Promise.all([
      this.lastClosed(ids),
      this.suspensionsByUser([...new Set(batch.map((m) => m.user_id))]),
    ]);

    const ranges = batch
      .map((m) => {
        const last = lastClosed.get(m.id);
        const from = last ? addDays(kstDate(last), 1) : kstDate(m.created_on);
        const end = m.archived_on ? addDays(kstDate(m.archived_on), -1) : yesterday;
        return { mission: m, from, to: end < yesterday ? end : yesterday };
      })
      .filter((r) => r.from <= r.to);
    if (ranges.length === 0) return 0;

    const earliest = ranges.reduce((min, r) => (r.from < min ? r.from : min), yesterday);
    const checkins = await this.checkinsByMissionDay(
      ranges.map((r) => r.mission.id),
      earliest,
      yesterday,
    );

    const rows = ranges.flatMap(({ mission, from, to }) =>
      closeDays(
        toPlanInput(mission, suspensions.get(mission.user_id) ?? []),
        (day) => {
          const v = currentVersion(mission.mission_versions, day)!;
          return { kind: mission.kind, target: v.target, slots: v.slots };
        },
        (day) => checkins.get(`${mission.id}|${day}`) ?? [],
        from,
        to,
      ).map((r) => ({
        mission_id: mission.id,
        user_id: mission.user_id,
        kst_date: r.day,
        status: r.status,
        total: r.total,
      })),
    );
    if (rows.length === 0) return 0;

    const { error } = await this.supabase.client
      .from('day_results')
      .upsert(rows, { onConflict: 'mission_id,kst_date', ignoreDuplicates: true });
    if (error) throw error;
    return rows.length;
  }

  private async lastClosed(missionIds: string[]): Promise<Map<string, string>> {
    const { data, error } = await this.supabase.client.rpc('last_closed_days', {
      p_mission_ids: missionIds,
    });
    if (error) throw error;
    return new Map(
      (data as Array<{ mission_id: string; last_day: string }>).map((r) => [
        r.mission_id,
        r.last_day,
      ]),
    );
  }

  private async suspensionsByUser(userIds: string[]): Promise<Map<string, Suspension[]>> {
    const { data, error } = await this.supabase.client
      .from('account_suspensions')
      .select('user_id, starts_on, ends_on')
      .in('user_id', userIds);
    if (error) throw error;
    const map = new Map<string, Suspension[]>();
    for (const s of data) {
      const list = map.get(s.user_id as string) ?? [];
      list.push({
        startsOn: kstDate(s.starts_on as string),
        endsOn: s.ends_on ? kstDate(s.ends_on as string) : null,
      });
      map.set(s.user_id as string, list);
    }
    return map;
  }

  private async checkinsByMissionDay(
    missionIds: string[],
    from: KstDate,
    to: KstDate,
  ): Promise<Map<string, CheckinValue[]>> {
    const map = new Map<string, CheckinValue[]>();
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await this.supabase.client
        .from('checkins')
        .select('mission_id, kst_date, value, slot_id')
        .in('mission_id', missionIds)
        .gte('kst_date', from)
        .lte('kst_date', to)
        .order('id')
        .range(offset, offset + 999);
      if (error) throw error;
      for (const c of data) {
        const key = `${c.mission_id as string}|${c.kst_date as string}`;
        const list = map.get(key) ?? [];
        list.push({ value: c.value as number, slotId: (c.slot_id as string | null) ?? null });
        map.set(key, list);
      }
      if (data.length < 1000) break;
    }
    return map;
  }
}
