'use client';

import { parseNativeToWeb } from '@switchflow/bridge';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/**
 * 네이티브 → 웹 메시지를 받는다. 세션은 서버 쿠키로만 옮기고, 끝나면 SSR을 다시 그린다.
 * 토큰은 이 컴포넌트의 메모리에도 남기지 않는다.
 */
export function SessionBridge() {
  const router = useRouter();

  useEffect(() => {
    async function onMessage(event: MessageEvent) {
      if (typeof event.data !== 'string') return;
      const message = parseNativeToWeb(event.data);
      if (!message) return;

      if (message.type === 'session.set') {
        const response = await fetch('/api/session', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ accessToken: message.accessToken, expiresAt: message.expiresAt }),
        });
        if (response.ok) router.refresh();
      } else if (message.type === 'session.clear') {
        await fetch('/api/session', { method: 'DELETE' });
        router.refresh();
      } else if (message.type === 'app.foreground') {
        router.refresh();
      }
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [router]);

  return null;
}
