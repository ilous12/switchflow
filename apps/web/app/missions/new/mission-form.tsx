'use client';

import { useActionState } from 'react';
import { createMission, type CreateMissionState } from './actions';

const initial: CreateMissionState = { message: null };

export function MissionForm() {
  const [state, action, pending] = useActionState(createMission, initial);

  return (
    <form action={action}>
      <label htmlFor="title">미션 이름</label>
      <input id="title" name="title" required maxLength={50} placeholder="예: 저녁 굶기" />
      <p>매일 · 했다/안 했다로 기록해요.</p>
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
