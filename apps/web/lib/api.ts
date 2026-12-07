import 'server-only';

/** SSR에서 NestJS API를 부른다. 클라이언트 번들에는 포함되지 않는다. */
export async function apiGet<T>(path: string, init: { token?: string } = {}): Promise<T> {
  const baseUrl = process.env.API_URL;
  if (!baseUrl) throw new Error('Missing environment variable API_URL');
  const response = await fetch(new URL(path, baseUrl), {
    cache: 'no-store',
    headers: init.token ? { Authorization: `Bearer ${init.token}` } : {},
  });
  if (!response.ok) throw new ApiError(response.status, path);
  return (await response.json()) as T;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    path: string,
  ) {
    super(`API ${path} responded ${status}`);
  }
}
