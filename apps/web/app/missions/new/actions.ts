'use server';

import { CreateMissionInput } from '@switchflow/shared';
import { redirect } from 'next/navigation';
import { apiPost, ApiError } from '../../../lib/api';
import { toCreateMissionRequest } from '../../../lib/mission-form';
import { getAccessToken } from '../../../lib/session';

export interface CreateMissionState {
  message: string | null;
}

export async function createMission(
  _prev: CreateMissionState,
  formData: FormData,
): Promise<CreateMissionState> {
  const body = toCreateMissionRequest(formData);
  // Check early for a friendly message; the API validates again and owns normalization.
  const check = CreateMissionInput.safeParse(body);
  if (!check.success) {
    const field = check.error.issues[0]?.path[0];
    return {
      message:
        field === 'target'
          ? '목표는 1 이상의 정수로 입력해 주세요.'
          : field === 'slots'
            ? '구간 이름과 시간을 확인해 주세요. 구간끼리 겹치면 안 돼요.'
            : field === 'weekdays'
              ? '요일을 하나 이상 골라 주세요.'
              : field === 'unit'
                ? '단위는 10자 이하로 입력해 주세요.'
                : '이름을 1~50자로 입력해 주세요.',
    };
  }

  const token = await getAccessToken();
  if (!token) return { message: '로그인이 필요해요. 앱을 다시 열어 주세요.' };

  try {
    await apiPost('/missions', body, { token });
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) {
      return { message: '입력한 내용을 확인해 주세요.' };
    }
    return { message: '저장하지 못했어요. 잠시 후 다시 시도해 주세요.' };
  }
  redirect('/');
}
