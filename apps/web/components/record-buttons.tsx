'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { enqueue } from '../lib/pending-queue';
import { formatServerTime, rejectionMessage } from '../lib/record-messages';
import { PENDING_CHANGED, sendCheckin } from '../lib/send-checkin';

type SendState =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'saved'; serverTime: string }
  | { kind: 'queued' }
  | { kind: 'failed'; message: string };

/**
 * 기록 한 건을 보낸다. 성공하면 서버가 정한 시각을 보여 주고 오늘 화면을 다시 그린다.
 * 서버에 닿지 못하면 같은 clientId로 대기열에 넣어 나중에 다시 보낸다.
 */
function useRecord(missionId: string, title: string) {
  const router = useRouter();
  const [state, setState] = useState<SendState>({ kind: 'idle' });

  async function send(value: number) {
    setState({ kind: 'sending' });
    const clientId = crypto.randomUUID();
    const outcome = await sendCheckin({ clientId, missionId, value });
    if (outcome.kind === 'saved') {
      setState({ kind: 'saved', serverTime: outcome.response.checkin.serverTime });
      router.refresh();
    } else if (outcome.kind === 'network') {
      enqueue(window.localStorage, {
        clientId,
        missionId,
        value,
        title,
        queuedAt: new Date().toISOString(),
      });
      window.dispatchEvent(new Event(PENDING_CHANGED));
      setState({ kind: 'queued' });
    } else {
      setState({ kind: 'failed', message: rejectionMessage(outcome.code) });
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
        {state.kind === 'queued' && '연결되지 않아 대기 중이에요. 연결되면 다시 보낼게요.'}
      </p>
      {state.kind === 'failed' && <p role="alert">{state.message}</p>}
    </>
  );
}

/** 했다 / 오늘은 안 함 */
export function BinaryRecord({ missionId, title }: { missionId: string; title: string }) {
  const { state, send, sending } = useRecord(missionId, title);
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
  const { state, send, sending } = useRecord(missionId, title);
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
  const { state, send, sending } = useRecord(missionId, title);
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
