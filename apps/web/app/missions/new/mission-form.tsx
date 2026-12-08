'use client';

import { useActionState } from 'react';
import { MissionFields } from '../../../components/mission-fields';
import { createMission, type CreateMissionState } from './actions';

const initial: CreateMissionState = { message: null };

export function MissionForm() {
  const [state, action, pending] = useActionState(createMission, initial);

  return (
    <form action={action}>
      <MissionFields />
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
