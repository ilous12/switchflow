import { describe, expect, it } from 'vitest';
import { decideCheckin, type CheckinContext } from './checkin-rules.js';
import { kstDate } from './kst-date.js';
import type { Slot } from './judge.js';

const d = kstDate;
const ampm: Slot[] = [
  { id: 'am', start: '00:00', end: '12:00' },
  { id: 'pm', start: '12:00', end: '24:00' },
];

function ctx(overrides: Partial<CheckinContext> = {}): CheckinContext {
  return {
    plan: {
      createdOn: d('2026-12-07'),
      archivedOn: null,
      versions: [{ effectiveFrom: d('2026-12-07'), cadence: 'daily', weekdays: [] }],
      suspensions: [],
    },
    kind: 'binary',
    slots: [],
    today: d('2026-12-07'),
    minuteOfDay: 9 * 60,
    value: 1,
    ...overrides,
  };
}

describe('decideCheckin', () => {
  it('accepts a planned-day record with no slot', () => {
    expect(decideCheckin(ctx())).toEqual({ ok: true, slotId: null });
  });

  it('rejects when the account is suspended today (checked before planning)', () => {
    const plan = { ...ctx().plan, suspensions: [{ startsOn: d('2026-12-07'), endsOn: null }] };
    expect(decideCheckin(ctx({ plan }))).toEqual({ ok: false, rejection: 'ACCOUNT_SUSPENDED' });
  });

  it('rejects a non-planned day', () => {
    const plan = {
      ...ctx().plan,
      versions: [
        { effectiveFrom: d('2026-12-07'), cadence: 'weekly' as const, weekdays: [2 as const] },
      ],
    };
    expect(decideCheckin(ctx({ plan }))).toEqual({ ok: false, rejection: 'NOT_PLANNED_DAY' });
  });

  it.each([
    ['binary', 2],
    ['slots', 2],
  ] as const)('%s accepts only 0 or 1 (got %i)', (kind, value) => {
    expect(decideCheckin(ctx({ kind, slots: ampm, value }))).toEqual({
      ok: false,
      rejection: 'INVALID_VALUE',
    });
  });

  it('count and steps accept any non-negative integer', () => {
    expect(decideCheckin(ctx({ kind: 'count', value: 3 }))).toEqual({ ok: true, slotId: null });
    expect(decideCheckin(ctx({ kind: 'steps', value: 10234 }))).toEqual({ ok: true, slotId: null });
  });

  it('slots: the server time picks the slot', () => {
    expect(decideCheckin(ctx({ kind: 'slots', slots: ampm, minuteOfDay: 719 }))).toEqual({
      ok: true,
      slotId: 'am',
    });
    expect(decideCheckin(ctx({ kind: 'slots', slots: ampm, minuteOfDay: 720 }))).toEqual({
      ok: true,
      slotId: 'pm',
    });
  });

  it('slots: outside every slot is rejected', () => {
    const morning: Slot[] = [{ id: 'm', start: '06:00', end: '09:00' }];
    expect(decideCheckin(ctx({ kind: 'slots', slots: morning, minuteOfDay: 540 }))).toEqual({
      ok: false,
      rejection: 'OUT_OF_SLOT',
    });
  });
});
