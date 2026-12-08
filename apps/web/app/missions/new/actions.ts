'use server';

import { CreateMissionInput, type CreateMissionRequest } from '@switchflow/shared';
import { redirect } from 'next/navigation';
import { apiPost, ApiError } from '../../../lib/api';
import { getAccessToken } from '../../../lib/session';

export interface CreateMissionState {
  message: string | null;
}

export async function createMission(
  _prev: CreateMissionState,
  formData: FormData,
): Promise<CreateMissionState> {
  const body: CreateMissionRequest = {
    title: String(formData.get('title') ?? ''),
    kind: 'binary',
    cadence: 'daily',
  };
  // Check early for a friendly message; the API validates again and owns normalization.
  if (!CreateMissionInput.safeParse(body).success) {
    return { message: '이름을 1~50자로 입력해 주세요.' };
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
