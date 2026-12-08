import type { CreateMissionRequest, SlotInput, UpdateMissionRequest } from '@switchflow/shared';

type FormLike = Pick<FormData, 'get' | 'getAll'>;
type Kind = 'binary' | 'count' | 'slots';

function readKind(form: FormLike): Kind {
  const kind = form.get('kind');
  return kind === 'count' || kind === 'slots' ? kind : 'binary';
}

/** 구간 행들. 시간 입력은 24:00을 못 쓰므로 끝이 00:00이면 자정(24:00)으로 본다. */
export function readSlots(form: FormLike): SlotInput[] {
  const ids = form.getAll('slotId').map(String);
  const labels = form.getAll('slotLabel').map(String);
  const starts = form.getAll('slotStart').map(String);
  const ends = form.getAll('slotEnd').map(String);
  return ids.map((id, i) => ({
    id,
    label: labels[i] ?? '',
    start: starts[i] ?? '',
    end: ends[i] === '00:00' ? '24:00' : (ends[i] ?? ''),
  }));
}

function cadenceFields(form: FormLike): Pick<CreateMissionRequest, 'cadence' | 'weekdays'> {
  if (form.get('cadence') !== 'weekly') return { cadence: 'daily', weekdays: [] };
  return { cadence: 'weekly', weekdays: form.getAll('weekdays').map(Number) };
}

/** 폼 값 → POST /missions 요청 본문. 정규화(목표 고정 등)는 API가 한다. */
export function toCreateMissionRequest(form: FormLike): CreateMissionRequest {
  const kind = readKind(form);
  const title = String(form.get('title') ?? '');
  if (kind === 'binary') return { title, kind, ...cadenceFields(form) };
  if (kind === 'slots') return { title, kind, ...cadenceFields(form), slots: readSlots(form) };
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
  if (kind === 'slots') patch.slots = readSlots(form);
  if (kind === 'count') {
    const unit = String(form.get('unit') ?? '').trim();
    patch.target = Number(form.get('target'));
    patch.unit = unit || null;
  }
  return patch;
}
