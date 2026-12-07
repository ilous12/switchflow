import 'server-only';

/** SSR·Route Handler에서 NestJS API를 부른다. 클라이언트 번들에는 포함되지 않는다. */
async function apiRequest(
  method: 'GET' | 'DELETE',
  path: string,
  token: string | undefined,
): Promise<Response> {
  const baseUrl = process.env.API_URL;
  if (!baseUrl) throw new Error('Missing environment variable API_URL');
  const response = await fetch(new URL(path, baseUrl), {
    method,
    cache: 'no-store',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) throw new ApiError(response.status, path);
  return response;
}

export async function apiGet<T>(path: string, init: { token?: string } = {}): Promise<T> {
  return (await (await apiRequest('GET', path, init.token)).json()) as T;
}

export async function apiDelete(path: string, init: { token?: string } = {}): Promise<void> {
  await apiRequest('DELETE', path, init.token);
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    path: string,
  ) {
    super(`API ${path} responded ${status}`);
  }
}
