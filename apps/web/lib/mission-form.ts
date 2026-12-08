import type { CreateMissionRequest } from '@switchflow/shared';

/** 폼 값 → POST /missions 요청 본문. 정규화(목표 고정 등)는 API가 한다. */
export function toCreateMissionRequest(form: Pick<FormData, 'get'>): CreateMissionRequest {
  const kind = form.get('kind') === 'count' ? 'count' : 'binary';
  const title = String(form.get('title') ?? '');
  if (kind === 'binary') return { title, kind, cadence: 'daily' };
  const unit = String(form.get('unit') ?? '').trim();
  return {
    title,
    kind,
    cadence: 'daily',
    target: Number(form.get('target')),
    ...(unit ? { unit } : {}),
  };
}
