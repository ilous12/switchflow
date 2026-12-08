import { cookies } from 'next/headers';
import {
  isSameOrigin,
  parseSessionBody,
  sessionCookie,
  SESSION_COOKIE,
  shouldUseSecureCookie,
} from '../../../lib/session-cookie';

/** 네이티브가 브리지로 넘긴 access token을 httpOnly 쿠키로 저장한다. */
export async function POST(request: Request) {
  if (!isSameOrigin(request.headers.get('origin'), request.headers.get('host'))) {
    return new Response(null, { status: 403 });
  }
  const body = parseSessionBody(await request.json().catch(() => null));
  if (!body) return new Response(null, { status: 400 });

  const { name, value, ...options } = sessionCookie(
    body.accessToken,
    body.expiresAt,
    new Date(),
    shouldUseSecureCookie(request.headers.get('host')),
  );
  (await cookies()).set(name, value, options);
  return new Response(null, { status: 204 });
}

export async function DELETE(request: Request) {
  if (!isSameOrigin(request.headers.get('origin'), request.headers.get('host'))) {
    return new Response(null, { status: 403 });
  }
  (await cookies()).delete(SESSION_COOKIE);
  return new Response(null, { status: 204 });
}
