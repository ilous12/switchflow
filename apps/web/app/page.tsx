import { toKstDate } from '@switchflow/shared';
import { apiGet } from '../lib/api';

export const dynamic = 'force-dynamic';

/** 오늘 화면. 날짜는 기기 시각이 아니라 서버 시각(KST)으로 보여 준다. */
export default async function TodayPage() {
  let today: string | null = null;
  try {
    const { serverTime } = await apiGet<{ serverTime: string }>('/health');
    today = toKstDate(new Date(serverTime));
  } catch {
    today = null;
  }

  return (
    <main>
      <h1>오늘</h1>
      {today ? (
        <>
          <p>서버 기준 {today}</p>
          <p>아직 미션이 없어요. 첫 미션을 만들어 보세요.</p>
        </>
      ) : (
        <p role="alert">서버에 연결하지 못했어요. 잠시 후 다시 열어 주세요.</p>
      )}
    </main>
  );
}
