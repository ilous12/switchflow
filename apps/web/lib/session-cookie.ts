/** 웹뷰 세션 쿠키 규칙. 토큰은 httpOnly 쿠키에만 두고 JS(localStorage 포함)에는 두지 않는다. */
export const SESSION_COOKIE = 'sf_session';

export interface SessionCookie {
  name: string;
  value: string;
  httpOnly: true;
  secure: boolean;
  sameSite: 'strict';
  path: '/';
  maxAge: number;
}

export function sessionCookie(
  accessToken: string,
  expiresAtSeconds: number,
  now: Date,
  secure: boolean,
): SessionCookie {
  return {
    name: SESSION_COOKIE,
    value: accessToken,
    httpOnly: true,
    secure,
    sameSite: 'strict',
    path: '/',
    maxAge: Math.max(0, Math.floor(expiresAtSeconds - now.getTime() / 1000)),
  };
}

/** Secure 쿠키는 로컬 개발(http://localhost)에서만 끈다. 배포 환경은 항상 HTTPS다. */
export function shouldUseSecureCookie(hostHeader: string | null): boolean {
  const hostname = (hostHeader ?? '').replace(/:\d+$/, '');
  return !['localhost', '127.0.0.1', '[::1]'].includes(hostname);
}

/** 세션 쿠키를 쓰는 요청은 같은 출처에서만 받는다. */
export function isSameOrigin(originHeader: string | null, hostHeader: string | null): boolean {
  if (!originHeader || !hostHeader) return false;
  try {
    return new URL(originHeader).host === hostHeader;
  } catch {
    return false;
  }
}

export function parseSessionBody(body: unknown): { accessToken: string; expiresAt: number } | null {
  if (typeof body !== 'object' || body === null) return null;
  const { accessToken, expiresAt } = body as Record<string, unknown>;
  if (typeof accessToken !== 'string' || accessToken.length === 0) return null;
  if (typeof expiresAt !== 'number' || !Number.isFinite(expiresAt)) return null;
  return { accessToken, expiresAt };
}
