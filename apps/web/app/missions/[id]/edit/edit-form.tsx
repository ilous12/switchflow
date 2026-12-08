'use client';

import type { MissionSettings } from '@switchflow/shared';
import { useActionState } from 'react';
import { MissionFields } from '../../../../components/mission-fields';
import { editMission, type EditMissionState } from './actions';

const initial: EditMissionState = { message: null };

export function EditForm({
  missionId,
  kind,
  defaults,
}: {
  missionId: string;
  kind: 'binary' | 'count' | 'slots';
  defaults: MissionSettings;
}) {
  const [state, action, pending] = useActionState(editMission.bind(null, missionId, kind), initial);
  return (
    <form action={action}>
      <MissionFields defaults={defaults} lockedKind={kind} />
      <p>요일·목표 변경은 내일부터 적용돼요. 오늘은 지금 설정으로 판정해요.</p>
      {state.message && (
        <p role="alert" aria-live="polite">
          {state.message}
        </p>
      )}
      <button type="submit" disabled={pending}>
        {pending ? '저장하는 중…' : '저장'}
      </button>
    </form>
  );
}
