'use client';

import type { RecordCheckinResponse } from '@switchflow/shared';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { formatServerTime, rejectionMessage } from '../lib/record-messages';

type SendState =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'saved'; serverTime: string }
  | { kind: 'failed'; message: string };

/** 기록 한 건을 보낸다. 성공하면 서버가 정한 시각을 보여 주고 오늘 화면을 다시 그린다. */
function useRecord(missionId: string) {
  const router = useRouter();
  const [state, setState] = useState<SendState>({ kind: 'idle' });

  async function send(value: number) {
    setState({ kind: 'sending' });
    try {
      const response = await fetch('/api/checkins', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ clientId: crypto.randomUUID(), missionId, value }),
      });
      const body = (await response.json()) as RecordCheckinResponse | { code?: string };
      if (!response.ok || !('checkin' in body)) {
        const code = 'code' in body ? (body.code ?? null) : null;
        setState({ kind: 'failed', message: rejectionMessage(code) });
        return;
      }
      setState({ kind: 'saved', serverTime: body.checkin.serverTime });
      router.refresh();
    } catch {
      setState({ kind: 'failed', message: '네트워크에 연결하지 못했어요. 다시 시도해 주세요.' });
    }
  }

  return { state, send, sending: state.kind === 'sending' };
}

function SendStatus({ state }: { state: SendState }) {
  return (
    <>
      <p aria-live="polite">
        {state.kind === 'sending' && '등록하는 중…'}
        {state.kind === 'saved' && `등록됨 · 서버 시각 ${formatServerTime(state.serverTime)}`}
      </p>
      {state.kind === 'failed' && <p role="alert">{state.message}</p>}
    </>
  );
}

/** 했다 / 오늘은 안 함 */
export function BinaryRecord({ missionId, title }: { missionId: string; title: string }) {
  const { state, send, sending } = useRecord(missionId);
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
      <SendStatus state={state} />
    </div>
  );
}

/** +1 또는 숫자 입력. 0을 보내면 "오늘은 안 함"(출석·미달)이다. */
export function CountRecord({
  missionId,
  title,
  unit,
}: {
  missionId: string;
  title: string;
  unit: string | null;
}) {
  const { state, send, sending } = useRecord(missionId);
  const [amount, setAmount] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    const value = Number(amount);
    if (!Number.isInteger(value) || value < 0) return;
    void send(value).then(() => setAmount(''));
  }

  return (
    <div>
      <button
        type="button"
        disabled={sending}
        onClick={() => send(1)}
        aria-label={`${title} 1${unit ?? ''} 더하기`}
      >
        +1
      </button>
      <form onSubmit={submit}>
        <label>
          <span>{title} 직접 입력</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
        <button
          type="submit"
          disabled={sending || amount === ''}
          aria-label={`${title} 입력한 만큼 더하기`}
        >
          더하기
        </button>
      </form>
      <SendStatus state={state} />
    </div>
  );
}

/** 지금 구간에 체크한다. 어느 구간인지는 서버 시각으로 정해진다. */
export function SlotsRecord({
  missionId,
  title,
  slots,
  checkedSlotIds,
}: {
  missionId: string;
  title: string;
  slots: Array<{ id: string; label: string; start: string; end: string }>;
  checkedSlotIds: string[];
}) {
  const { state, send, sending } = useRecord(missionId);
  return (
    <div>
      <ul aria-label={`${title} 구간`}>
        {slots.map((slot) => (
          <li key={slot.id}>
            {slot.label} {slot.start}–{slot.end}{' '}
            {checkedSlotIds.includes(slot.id) ? '✓ 체크함' : '아직'}
          </li>
        ))}
      </ul>
      <button
        type="button"
        disabled={sending}
        onClick={() => send(1)}
        aria-label={`${title} 지금 구간 체크`}
      >
        지금 구간 체크
      </button>
      <SendStatus state={state} />
    </div>
  );
}
