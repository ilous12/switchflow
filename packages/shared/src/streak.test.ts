import { describe, expect, it } from 'vitest';
import { kstDate, type KstDate } from './kst-date.js';
import type { DayStatus } from './judge.js';
import type { PlanInput } from './planned-day.js';
import { computeStreak } from './streak.js';

const d = kstDate;

function plan(overrides: Partial<PlanInput> = {}): PlanInput {
  return {
    createdOn: d('2026-12-01'),
    archivedOn: null,
    versions: [{ effectiveFrom: d('2026-12-01'), cadence: 'daily', weekdays: [] }],
    suspensions: [],
    ...overrides,
  };
}

function statuses(map: Record<string, DayStatus>): (day: KstDate) => DayStatus {
  return (day) => map[day] ?? 'absent';
}

const allDone = (from: number, to: number): Record<string, DayStatus> =>
  Object.fromEntries(
    Array.from({ length: to - from + 1 }, (_, i) => [
      `2026-12-${String(from + i).padStart(2, '0')}`,
      'done',
    ]),
  );

describe('computeStreak', () => {
  it('counts consecutive done days back to creation', () => {
    expect(computeStreak(plan(), d('2026-12-06'), false, statuses(allDone(1, 5)))).toBe(5);
  });

  it('today counts only when already done; otherwise it neither counts nor breaks', () => {
    const s = statuses(allDone(1, 5));
    expect(computeStreak(plan(), d('2026-12-06'), true, s)).toBe(6);
    expect(computeStreak(plan(), d('2026-12-06'), false, s)).toBe(5);
  });

  it('absent resets to 0 (SPEC §11-3)', () => {
    const s = statuses({ ...allDone(1, 5), '2026-12-05': 'absent' });
    expect(computeStreak(plan(), d('2026-12-06'), false, s)).toBe(0);
  });

  it('short also resets to 0 (SPEC §11-4)', () => {
    const s = statuses({ ...allDone(1, 5), '2026-12-03': 'short' });
    expect(computeStreak(plan(), d('2026-12-06'), false, s)).toBe(2);
  });

  it('weekly: non-planned days are skipped, not counted', () => {
    const p = plan({
      versions: [{ effectiveFrom: d('2026-12-01'), cadence: 'weekly', weekdays: [1, 3, 5] }],
    });
    // Mon 12-07, Wed 12-09, Fri 12-11 planned. Tue/Thu have no status at all.
    const s = statuses({
      '2026-12-02': 'done',
      '2026-12-04': 'done',
      '2026-12-07': 'done',
      '2026-12-09': 'done',
    });
    expect(computeStreak(p, d('2026-12-10'), false, s)).toBe(4);
  });

  it('suspension keeps the streak (SPEC §11-4-1)', () => {
    const p = plan({ suspensions: [{ startsOn: d('2026-12-06'), endsOn: d('2026-12-09') }] });
    const s = statuses(allDone(1, 5));
    expect(computeStreak(p, d('2026-12-09'), false, s)).toBe(5);
    expect(computeStreak(p, d('2026-12-09'), true, s)).toBe(6);
  });

  it('today not planned is ignored', () => {
    const p = plan({
      versions: [{ effectiveFrom: d('2026-12-01'), cadence: 'weekly', weekdays: [1] }],
    });
    expect(computeStreak(p, d('2026-12-08'), true, statuses({ '2026-12-07': 'done' }))).toBe(1);
  });

  it('new mission with nothing yet -> 0', () => {
    expect(
      computeStreak(plan({ createdOn: d('2026-12-06') }), d('2026-12-06'), false, statuses({})),
    ).toBe(0);
  });
});
