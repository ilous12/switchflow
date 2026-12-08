import type { MissionHistory } from '@switchflow/shared';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError, apiGet } from '../../../lib/api';
import { calendarWeeks, shiftMonth } from '../../../lib/calendar';
import { getAccessToken } from '../../../lib/session';

const STATUS: Record<MissionHistory['days'][number]['status'], { mark: string; label: string }> = {
  done: { mark: '✓', label: '완료' },
  short: { mark: '△', label: '미달' },
  absent: { mark: '✕', label: '결석' },
  not_planned: { mark: '·', label: '계획 없음' },
  pending: { mark: '○', label: '오늘(아직 판정 전)' },
  upcoming: { mark: '', label: '앞으로' },
};
const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'];

export default async function MissionDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ month?: string }>;
}) {
  const [{ id }, { month: requested }] = await Promise.all([params, searchParams]);
  const token = await getAccessToken();
  if (!token) notFound();

  // Without a valid month the API picks the current month in server time (KST).
  const month = requested && /^\d{4}-(0[1-9]|1[0-2])$/.test(requested) ? requested : null;

  let history: MissionHistory;
  try {
    history = await apiGet<MissionHistory>(
      `/missions/${encodeURIComponent(id)}/history${month ? `?month=${month}` : ''}`,
      { token },
    );
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  }

  const [year, mon] = history.month.split('-');
  return (
    <main>
      <Link href="/">← 오늘</Link>
      <h1>{history.title}</h1>
      <p>
        연속 <strong>{history.streak}</strong>일
      </p>
      <nav aria-label="달 이동">
        <Link href={`/missions/${history.id}?month=${shiftMonth(history.month, -1)}`}>이전 달</Link>{' '}
        <span>
          {year}년 {Number(mon)}월
        </span>{' '}
        <Link href={`/missions/${history.id}?month=${shiftMonth(history.month, 1)}`}>다음 달</Link>
      </nav>
      <table aria-label={`${year}년 ${Number(mon)}월 기록`}>
        <thead>
          <tr>
            {WEEKDAYS.map((w) => (
              <th key={w} scope="col">
                {w}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {calendarWeeks(history.days).map((week, i) => (
            <tr key={i}>
              {week.map((d, j) =>
                d ? (
                  <td
                    key={d.day}
                    aria-label={`${Number(d.day.slice(8))}일 ${STATUS[d.status].label}`}
                  >
                    <span aria-hidden="true">
                      {Number(d.day.slice(8))} {STATUS[d.status].mark}
                    </span>
                  </td>
                ) : (
                  <td key={`empty-${j}`} />
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
      <p>✓ 완료 · △ 미달 · ✕ 결석 · ○ 오늘 · · 계획 없음</p>
      <Link href={`/missions/${history.id}/edit`}>수정</Link>
    </main>
  );
}
