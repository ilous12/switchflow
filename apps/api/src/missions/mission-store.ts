import { Injectable } from '@nestjs/common';
import {
  kstDate,
  type KstDate,
  type MissionVersion,
  type PlanInput,
  type Slot,
  type Suspension,
  type Weekday,
} from '@switchflow/shared';
import { SupabaseAdmin } from '../supabase/supabase-admin.js';

export interface VersionRow {
  effective_from: string;
  cadence: 'daily' | 'weekly';
  weekdays: number[];
  target: number;
  slots: Array<Slot & { label: string }>;
}

export interface MissionRow {
  id: string;
  title: string;
  kind: 'count' | 'binary' | 'slots' | 'steps';
  unit: string | null;
  created_on: string;
  archived_on: string | null;
  mission_versions: VersionRow[];
}

export interface CheckinRow {
  id: string;
  mission_id: string;
  kst_date: string;
  server_time: string;
  slot_id: string | null;
  value: number;
  client_id: string;
}

const MISSION_COLUMNS =
  'id, title, kind, unit, created_on, archived_on, mission_versions(effective_from, cadence, weekdays, target, slots)';
export const CHECKIN_COLUMNS = 'id, mission_id, kst_date, server_time, slot_id, value, client_id';

/** 미션·정지·기록 조회. 모든 조회는 user_id로 범위를 좁힌다(service role이라 RLS가 없다). */
@Injectable()
export class MissionStore {
  constructor(private readonly supabase: SupabaseAdmin) {}

  async missions(userId: string): Promise<MissionRow[]> {
    const { data, error } = await this.supabase.client
      .from('missions')
      .select(MISSION_COLUMNS)
      .eq('user_id', userId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data as MissionRow[];
  }

  async mission(userId: string, missionId: string): Promise<MissionRow | null> {
    const { data, error } = await this.supabase.client
      .from('missions')
      .select(MISSION_COLUMNS)
      .eq('user_id', userId)
      .eq('id', missionId)
      .maybeSingle();
    if (error) throw error;
    return data as MissionRow | null;
  }

  async suspensions(userId: string): Promise<Suspension[]> {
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

  async checkinsOn(userId: string, day: KstDate): Promise<CheckinRow[]> {
    const { data, error } = await this.supabase.client
      .from('checkins')
      .select(CHECKIN_COLUMNS)
      .eq('user_id', userId)
      .eq('kst_date', day)
      .order('server_time', { ascending: true });
    if (error) throw error;
    return data as CheckinRow[];
  }
}

export function currentVersion(versions: VersionRow[], date: KstDate): VersionRow | null {
  let found: VersionRow | null = null;
  for (const v of versions) {
    if (v.effective_from <= date && (!found || v.effective_from > found.effective_from)) found = v;
  }
  return found;
}

function toVersion(v: VersionRow): MissionVersion {
  return {
    effectiveFrom: kstDate(v.effective_from),
    cadence: v.cadence,
    weekdays: v.weekdays as Weekday[],
  };
}

export function toPlanInput(m: MissionRow, suspensions: Suspension[]): PlanInput {
  return {
    createdOn: kstDate(m.created_on),
    archivedOn: m.archived_on ? kstDate(m.archived_on) : null,
    versions: m.mission_versions.map(toVersion),
    suspensions,
  };
}
