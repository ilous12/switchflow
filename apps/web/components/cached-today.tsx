'use client';

import { toKstDate } from '@switchflow/shared';
import { useEffect, useState } from 'react';
import { readSnapshot, type TodaySnapshot } from '../lib/today-snapshot';

const STATUS_LABEL = { pending: '아직 기록 없음', short: '미달', done: '완료' } as const;

/**
 * 서버 응답을 기다리는 동안 지난번 오늘 화면을 보여 준다(표시 전용).
 * 오늘 것인지는 기기 시각으로 어림한다 — 판정이 아니고 곧 서버 값으로 바뀐다.
 */
export function CachedToday() {
  const [snapshot, setSnapshot] = useState<TodaySnapshot | null>(null);

  useEffect(() => {
    setSnapshot(readSnapshot(window.localStorage, toKstDate(new Date())));
  }, []);

  return (
    <main aria-busy="true">
      <h1>오늘</h1>
      {snapshot ? (
        <>
          <p role="status">동기화 중… (지난번 화면이에요)</p>
          <ul>
            {snapshot.missions.map((m) => (
              <li key={m.id}>
                {m.title} {STATUS_LABEL[m.status]} 연속 {m.streak}일 {m.progressText}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p role="status">불러오는 중…</p>
      )}
    </main>
  );
}
