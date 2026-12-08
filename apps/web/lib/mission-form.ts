import type { CreateMissionRequest, UpdateMissionRequest } from '@switchflow/shared';

type FormLike = Pick<FormData, 'get' | 'getAll'>;

function cadenceFields(form: FormLike): Pick<CreateMissionRequest, 'cadence' | 'weekdays'> {
  if (form.get('cadence') !== 'weekly') return { cadence: 'daily', weekdays: [] };
  return { cadence: 'weekly', weekdays: form.getAll('weekdays').map(Number) };
}

/** 폼 값 → POST /missions 요청 본문. 정규화(목표 고정 등)는 API가 한다. */
export function toCreateMissionRequest(form: FormLike): CreateMissionRequest {
  const kind = form.get('kind') === 'count' ? 'count' : 'binary';
  const title = String(form.get('title') ?? '');
  if (kind === 'binary') return { title, kind, ...cadenceFields(form) };
  const unit = String(form.get('unit') ?? '').trim();
  return {
    title,
    kind,
    ...cadenceFields(form),
    target: Number(form.get('target')),
    ...(unit ? { unit } : {}),
  };
}

/** 폼 값 → PATCH /missions/:id 요청 본문. 종류는 바꿀 수 없으므로 보내지 않는다. */
export function toUpdateMissionRequest(form: FormLike, kind: string): UpdateMissionRequest {
  const patch: UpdateMissionRequest = {
    title: String(form.get('title') ?? ''),
    ...cadenceFields(form),
  };
  if (kind === 'count') {
    const unit = String(form.get('unit') ?? '').trim();
    patch.target = Number(form.get('target'));
    patch.unit = unit || null;
  }
  return patch;
}
