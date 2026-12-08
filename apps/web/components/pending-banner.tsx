'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { flushQueue, readQueue } from '../lib/pending-queue';
import { rejectionMessage } from '../lib/record-messages';
import { PENDING_CHANGED, sendCheckin, toSendResult } from '../lib/send-checkin';

/**
 * 대기 중인 기록 수와 마감 경고를 보여 주고, 연결되면(온라인·앱 복귀·화면 진입) 다시 보낸다.
 * 재전송 시각이 서버 기준 날짜를 정하므로 자정을 넘기면 다음 날 기록이 된다.
 */
export function PendingBanner() {
  const router = useRouter();
  const [count, setCount] = useState(0);
  const [rejections, setRejections] = useState<string[]>([]);
  const flushing = useRef(false);

  const flush = useCallback(async () => {
    if (flushing.current || readQueue(window.localStorage).length === 0) {
      setCount(readQueue(window.localStorage).length);
      return;
    }
    flushing.current = true;
    try {
      const result = await flushQueue(window.localStorage, async (r) =>
        toSendResult(
          await sendCheckin({ clientId: r.clientId, missionId: r.missionId, value: r.value }),
        ),
      );
      if (result.rejected.length > 0) {
        setRejections(
          result.rejected.map(({ record, code }) => `${record.title}: ${rejectionMessage(code)}`),
        );
      }
      if (result.sent > 0 || result.rejected.length > 0) router.refresh();
    } finally {
      flushing.current = false;
      setCount(readQueue(window.localStorage).length);
    }
  }, [router]);

  useEffect(() => {
    void flush();
    const onChange = () => setCount(readQueue(window.localStorage).length);
    const onOnline = () => void flush();
    const onMessage = (event: MessageEvent) => {
      if (typeof event.data === 'string' && event.data.includes('"app.foreground"')) void flush();
    };
    window.addEventListener(PENDING_CHANGED, onChange);
    window.addEventListener('online', onOnline);
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener(PENDING_CHANGED, onChange);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('message', onMessage);
    };
  }, [flush]);

  if (count === 0 && rejections.length === 0) return null;
  return (
    <section aria-label="전송 대기">
      {count > 0 && (
        <p role="status">
          전송 대기 {count}건 · 연결되면 자동으로 보내요. 오늘 마감(자정) 전에 전송되지 않으면 오늘
          기록으로 인정되지 않아요.
        </p>
      )}
      {count > 0 && (
        <button type="button" onClick={() => void flush()}>
          지금 다시 보내기
        </button>
      )}
      {rejections.map((message) => (
        <p key={message} role="alert">
          대기 중이던 기록이 거절됐어요 — {message}
        </p>
      ))}
    </section>
  );
}
