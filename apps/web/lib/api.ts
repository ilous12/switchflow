import 'server-only';

/** SSR·Route Handler에서 NestJS API를 부른다. 클라이언트 번들에는 포함되지 않는다. */
async function apiRequest(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  token: string | undefined,
  body?: unknown,
): Promise<Response> {
  const baseUrl = process.env.API_URL;
  if (!baseUrl) throw new Error('Missing environment variable API_URL');
  const response = await fetch(new URL(path, baseUrl), {
    method,
    cache: 'no-store',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { code?: unknown } | null;
    throw new ApiError(response.status, path, typeof body?.code === 'string' ? body.code : null);
  }
  return response;
}

export async function apiGet<T>(path: string, init: { token?: string } = {}): Promise<T> {
  return (await (await apiRequest('GET', path, init.token)).json()) as T;
}

export async function apiPost<T>(
  path: string,
  body: unknown,
  init: { token?: string } = {},
): Promise<T> {
  return (await (await apiRequest('POST', path, init.token, body)).json()) as T;
}

export async function apiPatch<T>(
  path: string,
  body: unknown,
  init: { token?: string } = {},
): Promise<T> {
  return (await (await apiRequest('PATCH', path, init.token, body)).json()) as T;
}

export async function apiDelete(path: string, init: { token?: string } = {}): Promise<void> {
  await apiRequest('DELETE', path, init.token);
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    path: string,
    /** API가 돌려준 거절 사유 code (예: NOT_PLANNED_DAY) */
    readonly code: string | null = null,
  ) {
    super(`API ${path} responded ${status}`);
  }
}
