import { KEYS, readJson, writeJson, type KeyValueStorage } from './local-store';

/** 오늘 화면을 다시 열 때 서버 응답 전까지 보여 줄 표시용 요약. 판정은 하지 않는다. */
export interface TodaySnapshot {
  kstDate: string;
  serverTime: string;
  missions: Array<{
    id: string;
    title: string;
    status: 'pending' | 'short' | 'done';
    streak: number;
    progressText: string;
  }>;
}

function isSnapshot(v: unknown): v is TodaySnapshot {
  const s = v as TodaySnapshot;
  return (
    typeof s === 'object' &&
    s !== null &&
    typeof s.kstDate === 'string' &&
    typeof s.serverTime === 'string' &&
    Array.isArray(s.missions) &&
    s.missions.every((m) => typeof m.id === 'string' && typeof m.title === 'string')
  );
}

export function saveSnapshot(storage: KeyValueStorage, snapshot: TodaySnapshot): void {
  writeJson(storage, KEYS.snapshot, {
    kstDate: snapshot.kstDate,
    serverTime: snapshot.serverTime,
    missions: snapshot.missions.map(({ id, title, status, streak, progressText }) => ({
      id,
      title,
      status,
      streak,
      progressText,
    })),
  });
}

/** 기대한 날짜(KST)의 스냅샷만 돌려준다. 다른 날 것은 버린다. */
export function readSnapshot(storage: KeyValueStorage, kstDate: string): TodaySnapshot | null {
  const snapshot = readJson(storage, KEYS.snapshot, isSnapshot);
  if (!snapshot || snapshot.kstDate !== kstDate) return null;
  return snapshot;
}
