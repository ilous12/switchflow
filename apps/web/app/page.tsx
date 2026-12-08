import type { TodayMission, TodayResponse } from '@switchflow/shared';
import Link from 'next/link';
import { Suspense } from 'react';
import { CachedToday } from '../components/cached-today';
import { PendingBanner } from '../components/pending-banner';
import { BinaryRecord, CountRecord, SlotsRecord } from '../components/record-buttons';
import { SessionRequest } from '../components/session-request';
import { SnapshotWriter } from '../components/snapshot-writer';
import { ApiError, apiGet } from '../lib/api';
import { getAccessToken } from '../lib/session';
import type { TodaySnapshot } from '../lib/today-snapshot';

/**
 * 오늘 화면. 서버 응답을 기다리는 동안 지난번 화면(캐시)을 먼저 보여 주고,
 * 날짜와 계획한 미션은 서버 시각(KST)으로 정해진 값으로 바꿔 그린다.
 */
export default function TodayPage() {
  return (
    <Suspense fallback={<CachedToday />}>
      <LiveToday />
    </Suspense>
  );
}

async function LiveToday() {
  const token = await getAccessToken();
  if (!token) return <Waiting />;

  let today: TodayResponse;
  try {
    today = await apiGet<TodayResponse>('/today', { token });
  } catch (error) {
    // 만료된 토큰이면 네이티브가 새 토큰을 보낼 때까지 기다린다.
    if (error instanceof ApiError && error.status === 401) return <Waiting />;
    return (
      <main>
        <p role="alert">서버에 연결하지 못했어요. 잠시 후 다시 열어 주세요.</p>
      </main>
    );
  }

  return (
    <main>
      <SnapshotWriter snapshot={toSnapshot(today)} />
      <h1>오늘</h1>
      <p>서버 기준 {today.kstDate}</p>
      <PendingBanner />
      {today.missions.length === 0 ? (
        <p>오늘 할 미션이 없어요. 첫 미션을 만들어 보세요.</p>
      ) : (
        <ul>
          {today.missions.map((m) => (
            <li key={m.id}>
              <Link href={`/missions/${m.id}`}>{m.title}</Link>{' '}
              <span>{STATUS_LABEL[m.progress.status]}</span> <span>연속 {m.streak}일</span>
              {m.kind === 'count' && <span> {progressText(m)}</span>}
              <Link href={`/missions/${m.id}/edit`} aria-label={`${m.title} 수정`}>
                수정
              </Link>
              {m.kind === 'binary' && <BinaryRecord missionId={m.id} title={m.title} />}
              {m.kind === 'count' && <CountRecord missionId={m.id} title={m.title} unit={m.unit} />}
              {m.kind === 'slots' && (
                <SlotsRecord
                  missionId={m.id}
                  title={m.title}
                  slots={m.slots}
                  checkedSlotIds={m.progress.checkedSlotIds}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      <Link href="/missions/new">+ 미션 만들기</Link>
      <Link href="/settings">설정</Link>
    </main>
  );
}

function progressText(m: TodayMission): string {
  if (m.kind === 'count') return `${m.progress.total}/${m.target}${m.unit ?? ''}`;
  if (m.kind === 'slots') return `${m.progress.checkedSlotIds.length}/${m.slots.length} 구간`;
  return '';
}

function toSnapshot(today: TodayResponse): TodaySnapshot {
  return {
    kstDate: today.kstDate,
    serverTime: today.serverTime,
    missions: today.missions.map((m) => ({
      id: m.id,
      title: m.title,
      status: m.progress.status,
      streak: m.streak,
      progressText: progressText(m),
    })),
  };
}

const STATUS_LABEL = {
  pending: '아직 기록 없음',
  short: '미달',
  done: '완료',
} as const;

function Waiting() {
  return (
    <main aria-busy="true">
      <SessionRequest />
      <p>로그인 정보를 확인하고 있어요…</p>
    </main>
  );
}
