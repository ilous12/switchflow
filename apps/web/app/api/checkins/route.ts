import { RecordCheckinInput, type RecordCheckinResponse } from '@switchflow/shared';
import { ApiError, apiPost } from '../../../lib/api';
import { getAccessToken } from '../../../lib/session';
import { isSameOrigin } from '../../../lib/session-cookie';

/** 기록 등록을 API로 넘긴다. 클라이언트가 만든 clientId로 재전송을 안전하게 한다. */
export async function POST(request: Request) {
  if (!isSameOrigin(request.headers.get('origin'), request.headers.get('host'))) {
    return Response.json({ code: 'FORBIDDEN' }, { status: 403 });
  }
  const token = await getAccessToken();
  if (!token) return Response.json({ code: 'UNAUTHENTICATED' }, { status: 401 });

  const parsed = RecordCheckinInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ code: 'VALIDATION_FAILED' }, { status: 400 });

  try {
    const result = await apiPost<RecordCheckinResponse>('/checkins', parsed.data, { token });
    return Response.json(result, { status: result.replayed ? 200 : 201 });
  } catch (error) {
    if (error instanceof ApiError) {
      return Response.json({ code: error.code ?? 'API_ERROR' }, { status: error.status });
    }
    return Response.json({ code: 'API_UNREACHABLE' }, { status: 502 });
  }
}
