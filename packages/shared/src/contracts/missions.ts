import { z } from 'zod';

const HHMM = /^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/;

function toMinute(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h! * 60 + m!;
}

export const SlotInput = z
  .object({
    id: z.string().regex(/^[a-z0-9-]{1,20}$/),
    label: z.string().trim().min(1).max(20),
    start: z.string().regex(HHMM),
    end: z.string().regex(HHMM),
  })
  .refine((s) => toMinute(s.start) < toMinute(s.end), { message: 'slot must end after it starts' });
export type SlotInput = z.infer<typeof SlotInput>;

const Weekday = z.number().int().min(1).max(7);

/**
 * 미션 생성 입력 (SPEC §2.2). 종류에 따라 목표를 정규화한다:
 * binary=1, slots=구간 수, count/steps=입력값(필수). steps는 항상 건강 앱 출처.
 */
export const CreateMissionInput = z
  .object({
    title: z.string().trim().min(1).max(50),
    kind: z.enum(['count', 'binary', 'slots', 'steps']),
    cadence: z.enum(['daily', 'weekly']),
    weekdays: z.array(Weekday).max(7).default([]),
    target: z.number().int().positive().max(1_000_000).optional(),
    unit: z.string().trim().max(10).optional(),
    slots: z.array(SlotInput).max(12).default([]),
  })
  .superRefine((m, ctx) => {
    if (m.cadence === 'daily' && m.weekdays.length > 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['weekdays'],
        message: 'daily missions have no weekdays',
      });
    }
    if (m.cadence === 'weekly') {
      if (m.weekdays.length === 0 || new Set(m.weekdays).size !== m.weekdays.length) {
        ctx.addIssue({
          code: 'custom',
          path: ['weekdays'],
          message: 'choose 1-7 distinct weekdays',
        });
      }
    }
    if ((m.kind === 'count' || m.kind === 'steps') && m.target === undefined) {
      ctx.addIssue({ code: 'custom', path: ['target'], message: 'target is required' });
    }
    if (m.kind === 'slots') {
      if (m.slots.length === 0) {
        ctx.addIssue({ code: 'custom', path: ['slots'], message: 'at least one slot' });
      }
      if (new Set(m.slots.map((s) => s.id)).size !== m.slots.length) {
        ctx.addIssue({ code: 'custom', path: ['slots'], message: 'slot ids must be unique' });
      }
      const sorted = [...m.slots].sort((a, b) => toMinute(a.start) - toMinute(b.start));
      for (let i = 1; i < sorted.length; i++) {
        if (toMinute(sorted[i]!.start) < toMinute(sorted[i - 1]!.end)) {
          ctx.addIssue({ code: 'custom', path: ['slots'], message: 'slots must not overlap' });
          break;
        }
      }
    } else if (m.slots.length > 0) {
      ctx.addIssue({ code: 'custom', path: ['slots'], message: 'slots only for kind slots' });
    }
  })
  .transform((m) => ({
    title: m.title,
    kind: m.kind,
    cadence: m.cadence,
    weekdays: [...m.weekdays].sort((a, b) => a - b),
    target: m.kind === 'binary' ? 1 : m.kind === 'slots' ? m.slots.length : m.target!,
    unit: m.unit && m.unit.length > 0 ? m.unit : null,
    slots: m.slots,
    source: m.kind === 'steps' ? ('health' as const) : ('manual' as const),
  }));
/** Normalized mission settings after validation (what the API stores). */
export type CreateMissionInput = z.output<typeof CreateMissionInput>;
/** Request body for POST /missions (what clients send). */
export type CreateMissionRequest = z.input<typeof CreateMissionInput>;

/** 오늘 화면의 미션 한 줄. */
export interface TodayMission {
  id: string;
  title: string;
  kind: 'count' | 'binary' | 'slots' | 'steps';
  cadence: 'daily' | 'weekly';
  target: number;
  unit: string | null;
  slots: SlotInput[];
  /** 완료로 이어진 계획한 날 수. 오늘은 완료했을 때만 센다. */
  streak: number;
  progress: {
    /** 마감 전이므로 기록이 없으면 'pending'(아직 결석 아님). */
    status: 'pending' | 'short' | 'done';
    /** count: 합계, steps: 최대값, binary/slots: 체크 수 */
    total: number;
    checkedSlotIds: string[];
    recordCount: number;
  };
}

export interface TodayResponse {
  serverTime: string;
  kstDate: string;
  missions: TodayMission[];
}

/** PATCH /missions/:id 요청. 종류(kind)는 바꿀 수 없다. */
export const UpdateMissionRequest = z
  .object({
    title: z.string(),
    unit: z.string().nullable(),
    cadence: z.enum(['daily', 'weekly']),
    weekdays: z.array(z.number()),
    target: z.number(),
    slots: z.array(z.unknown()),
  })
  .partial()
  .strict();
export type UpdateMissionRequest = z.infer<typeof UpdateMissionRequest>;

export interface MissionSettings {
  title: string;
  unit: string | null;
  cadence: 'daily' | 'weekly';
  weekdays: number[];
  target: number;
  slots: SlotInput[];
}

/**
 * 가장 최근 설정에 수정분을 합쳐 생성과 같은 규칙으로 다시 검증한다.
 * 매일로 바꾸면 요일은 비운다.
 */
export function mergeMissionEdit(
  kind: CreateMissionInput['kind'],
  current: MissionSettings,
  patch: UpdateMissionRequest,
): ReturnType<typeof CreateMissionInput.safeParse> {
  const cadence = patch.cadence ?? current.cadence;
  const unit = patch.unit === undefined ? current.unit : patch.unit;
  return CreateMissionInput.safeParse({
    title: patch.title ?? current.title,
    kind,
    cadence,
    weekdays: cadence === 'daily' ? [] : (patch.weekdays ?? current.weekdays),
    target: patch.target ?? current.target,
    ...(unit ? { unit } : {}),
    slots: patch.slots ?? current.slots,
  });
}

export interface MissionDetail {
  id: string;
  kind: CreateMissionInput['kind'];
  /** 오늘 적용 중인 설정 */
  current: MissionSettings;
  /** 내일부터 적용될 수정분 (없으면 null) */
  pending: (MissionSettings & { effectiveFrom: string }) | null;
}

export interface MissionHistory {
  id: string;
  title: string;
  kind: CreateMissionInput['kind'];
  today: string;
  month: string;
  streak: number;
  days: Array<{
    day: string;
    /** 1=월 … 7=일 */
    weekday: number;
    status: 'done' | 'short' | 'absent' | 'not_planned' | 'pending' | 'upcoming';
    total: number;
  }>;
}
