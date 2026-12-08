'use server';

import { redirect } from 'next/navigation';
import { ApiError, apiPatch } from '../../../../lib/api';
import { toUpdateMissionRequest } from '../../../../lib/mission-form';
import { getAccessToken } from '../../../../lib/session';

export interface EditMissionState {
  message: string | null;
}

/** 판정 설정은 내일(KST)부터, 이름·단위는 바로 바뀐다. 검증은 API가 한다. */
export async function editMission(
  missionId: string,
  kind: string,
  _prev: EditMissionState,
  formData: FormData,
): Promise<EditMissionState> {
  const token = await getAccessToken();
  if (!token) return { message: '로그인이 필요해요. 앱을 다시 열어 주세요.' };
  try {
    await apiPatch(
      `/missions/${encodeURIComponent(missionId)}`,
      toUpdateMissionRequest(formData, kind),
      {
        token,
      },
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) {
      return {
        message: '입력한 내용을 확인해 주세요. 요일은 하나 이상, 구간은 겹치지 않게 정해야 해요.',
      };
    }
    if (error instanceof ApiError && error.status === 404) {
      return { message: '미션을 찾을 수 없어요.' };
    }
    return { message: '저장하지 못했어요. 잠시 후 다시 시도해 주세요.' };
  }
  redirect('/');
}
