'use client';

import { useActionState, useState } from 'react';
import { createMission, type CreateMissionState } from './actions';

const initial: CreateMissionState = { message: null };

export function MissionForm() {
  const [state, action, pending] = useActionState(createMission, initial);
  const [kind, setKind] = useState<'binary' | 'count'>('binary');

  return (
    <form action={action}>
      <label htmlFor="title">미션 이름</label>
      <input id="title" name="title" required maxLength={50} placeholder="예: 물 마시기" />

      <fieldset>
        <legend>기록 방식</legend>
        <label>
          <input
            type="radio"
            name="kind"
            value="binary"
            checked={kind === 'binary'}
            onChange={() => setKind('binary')}
          />
          했다 / 안 했다
        </label>
        <label>
          <input
            type="radio"
            name="kind"
            value="count"
            checked={kind === 'count'}
            onChange={() => setKind('count')}
          />
          숫자 채우기
        </label>
      </fieldset>

      {kind === 'count' && (
        <>
          <label htmlFor="target">하루 목표</label>
          <input
            id="target"
            name="target"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            required
          />
          <label htmlFor="unit">단위 (선택)</label>
          <input id="unit" name="unit" maxLength={10} placeholder="예: 잔, 회" />
        </>
      )}

      <p>매일 하는 미션이에요.</p>
      {state.message && (
        <p role="alert" aria-live="polite">
          {state.message}
        </p>
      )}
      <button type="submit" disabled={pending}>
        {pending ? '저장하는 중…' : '미션 만들기'}
      </button>
    </form>
  );
}
