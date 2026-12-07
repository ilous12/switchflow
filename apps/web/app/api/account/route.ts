import { cookies } from 'next/headers';
import { apiDelete, ApiError } from '../../../lib/api';
import { getAccessToken } from '../../../lib/session';
import { isSameOrigin, SESSION_COOKIE } from '../../../lib/session-cookie';

/** 계정 삭제. 성공하면 세션 쿠키도 지운다. */
export async function DELETE(request: Request) {
  if (!isSameOrigin(request.headers.get('origin'), request.headers.get('host'))) {
    return new Response(null, { status: 403 });
  }
  const token = await getAccessToken();
  if (!token) return new Response(null, { status: 401 });
  try {
    await apiDelete('/me', { token });
  } catch (error) {
    const status = error instanceof ApiError && error.status === 401 ? 401 : 502;
    return new Response(null, { status });
  }
  (await cookies()).delete(SESSION_COOKIE);
  return new Response(null, { status: 204 });
}
