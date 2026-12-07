import { toKstDate } from '@switchflow/shared';
import Link from 'next/link';
import { ApiError, apiGet } from '../lib/api';
import { getAccessToken } from '../lib/session';
import { SessionRequest } from '../components/session-request';

/** 오늘 화면. 날짜는 기기 시각이 아니라 서버 시각(KST)으로 보여 준다. */
export default async function TodayPage() {
  const token = await getAccessToken();
  if (!token) return <Waiting />;

  let me: { email: string | null };
  let today: string;
  try {
    const [profile, health] = await Promise.all([
      apiGet<{ email: string | null }>('/me', { token }),
      apiGet<{ serverTime: string }>('/health'),
    ]);
    me = profile;
    today = toKstDate(new Date(health.serverTime));
  } catch (error) {
    // 만료된 토큰이면 네이티브가 갱신해 다시 보낼 때까지 기다린다.
    if (error instanceof ApiError && error.status === 401) return <Waiting />;
    return (
      <main>
        <p role="alert">서버에 연결하지 못했어요. 잠시 후 다시 열어 주세요.</p>
      </main>
    );
  }

  return (
    <main>
      <h1>오늘</h1>
      <p>서버 기준 {today}</p>
      <p>{me.email ?? '로그인됨'}</p>
      <p>아직 미션이 없어요. 첫 미션을 만들어 보세요.</p>
      <Link href="/settings">설정</Link>
    </main>
  );
}

function Waiting() {
  return (
    <main aria-busy="true">
      <SessionRequest />
      <p>로그인 정보를 확인하고 있어요…</p>
    </main>
  );
}
