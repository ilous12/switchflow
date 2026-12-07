import type { NativeToWeb } from '@switchflow/bridge';

interface SessionLike {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
}

/** 웹에는 access token과 만료 시각만 보낸다. refresh token은 네이티브 밖으로 나가지 않는다. */
export function toSessionMessage(session: SessionLike | null): NativeToWeb {
  if (!session || session.expires_at === undefined) return { type: 'session.clear' };
  return { type: 'session.set', accessToken: session.access_token, expiresAt: session.expires_at };
}
