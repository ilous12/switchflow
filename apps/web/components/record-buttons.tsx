'use client';

import type { RecordCheckinResponse } from '@switchflow/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { formatServerTime, rejectionMessage } from '../lib/record-messages';

type State =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'saved'; serverTime: string }
  | { kind: 'failed'; message: string };

/** 했다/안 함 기록. 성공하면 서버가 정한 시각을 보여 준다. */
export function BinaryRecord({ missionId, title }: { missionId: string; title: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: 'idle' });

  async function send(value: 0 | 1) {
    setState({ kind: 'sending' });
    try {
      const response = await fetch('/api/checkins', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ clientId: crypto.randomUUID(), missionId, value }),
      });
      const body = (await response.json()) as RecordCheckinResponse | { code?: string };
      if (!response.ok || !('checkin' in body)) {
        setState({
          kind: 'failed',
          message: rejectionMessage('code' in body ? (body.code ?? null) : null),
        });
        return;
      }
      setState({ kind: 'saved', serverTime: body.checkin.serverTime });
      router.refresh();
    } catch {
      setState({ kind: 'failed', message: '네트워크에 연결하지 못했어요. 다시 시도해 주세요.' });
    }
  }

  const sending = state.kind === 'sending';
  return (
    <div>
      <button type="button" disabled={sending} onClick={() => send(1)} aria-label={`${title} 했다`}>
        했다
      </button>
      <button
        type="button"
        disabled={sending}
        onClick={() => send(0)}
        aria-label={`${title} 오늘은 안 함`}
      >
        안 함
      </button>
      <p aria-live="polite">
        {state.kind === 'sending' && '등록하는 중…'}
        {state.kind === 'saved' && `등록됨 · 서버 시각 ${formatServerTime(state.serverTime)}`}
      </p>
      {state.kind === 'failed' && <p role="alert">{state.message}</p>}
    </div>
  );
}
