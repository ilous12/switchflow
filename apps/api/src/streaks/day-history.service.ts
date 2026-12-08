import { Injectable } from '@nestjs/common';
import {
  addDays,
  closeDays,
  kstDate,
  type CheckinValue,
  type DayResult,
  type KstDate,
  type Suspension,
} from '@switchflow/shared';
import { currentVersion, toPlanInput, type MissionRow } from '../missions/mission-store.js';
import { SupabaseAdmin } from '../supabase/supabase-admin.js';

/** 미션별 날짜 → 판정. 마감된 날은 저장된 결과, 아직 마감 안 된 지난 날은 기록으로 계산한다. */
export type DayHistory = Map<string, Map<string, DayResult>>;

@Injectable()
export class DayHistoryService {
  constructor(private readonly supabase: SupabaseAdmin) {}

  async load(
    userId: string,
    missions: MissionRow[],
    suspensions: Suspension[],
    today: KstDate,
  ): Promise<DayHistory> {
    const history: DayHistory = new Map(missions.map((m) => [m.id, new Map()]));
    if (missions.length === 0) return history;

    const { data, error } = await this.supabase.client
      .from('day_results')
      .select('mission_id, kst_date, status, total')
      .eq('user_id', userId);
    if (error) throw error;
    for (const r of data) {
      history.get(r.mission_id as string)?.set(r.kst_date as string, {
        day: kstDate(r.kst_date as string),
        status: r.status as DayResult['status'],
        total: r.total as number,
      });
    }

    // Days after the last closed day and before today (e.g. 00:00–00:05, or a missed job).
    const yesterday = addDays(today, -1);
    const gaps = missions
      .map((m) => {
        const closed = [...history.get(m.id)!.keys()].sort();
        const last = closed[closed.length - 1];
        return { mission: m, from: last ? addDays(kstDate(last), 1) : kstDate(m.created_on) };
      })
      .filter((g) => g.from <= yesterday);
    if (gaps.length === 0) return history;

    const earliest = gaps.reduce((min, g) => (g.from < min ? g.from : min), yesterday);
    const checkins = await this.checkins(userId, earliest, yesterday);
    for (const { mission, from } of gaps) {
      const results = closeDays(
        toPlanInput(mission, suspensions),
        (day) => {
          const v = currentVersion(mission.mission_versions, day)!;
          return { kind: mission.kind, target: v.target, slots: v.slots };
        },
        (day) => checkins.get(`${mission.id}|${day}`) ?? [],
        from,
        yesterday,
      );
      for (const r of results) history.get(mission.id)!.set(r.day, r);
    }
    return history;
  }

  private async checkins(
    userId: string,
    from: KstDate,
    to: KstDate,
  ): Promise<Map<string, CheckinValue[]>> {
    const { data, error } = await this.supabase.client
      .from('checkins')
      .select('mission_id, kst_date, value, slot_id')
      .eq('user_id', userId)
      .gte('kst_date', from)
      .lte('kst_date', to);
    if (error) throw error;
    const map = new Map<string, CheckinValue[]>();
    for (const c of data) {
      const key = `${c.mission_id as string}|${c.kst_date as string}`;
      const list = map.get(key) ?? [];
      list.push({ value: c.value as number, slotId: (c.slot_id as string | null) ?? null });
      map.set(key, list);
    }
    return map;
  }
}
