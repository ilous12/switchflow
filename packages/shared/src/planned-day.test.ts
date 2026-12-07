import { describe, expect, it } from 'vitest';
import { kstDate } from './kst-date.js';
import { isPlannedDay, type PlanInput } from './planned-day.js';

const d = kstDate;
const daily = { cadence: 'daily', weekdays: [] } as const;
const monWedFri = { cadence: 'weekly', weekdays: [1, 3, 5] } as const;

function plan(overrides: Partial<PlanInput> = {}): PlanInput {
  return {
    createdOn: d('2026-12-07'),
    archivedOn: null,
    versions: [{ effectiveFrom: d('2026-12-07'), ...daily }],
    suspensions: [],
    ...overrides,
  };
}

describe('isPlannedDay', () => {
  it('daily mission: every day from creation day (inclusive)', () => {
    expect(isPlannedDay(plan(), d('2026-12-06'))).toBe(false);
    expect(isPlannedDay(plan(), d('2026-12-07'))).toBe(true);
    expect(isPlannedDay(plan(), d('2026-12-13'))).toBe(true);
  });

  it('weekly mission: only chosen weekdays', () => {
    const p = plan({ versions: [{ effectiveFrom: d('2026-12-07'), ...monWedFri }] });
    const planned = ['07', '08', '09', '10', '11', '12', '13'].map((dd) =>
      isPlannedDay(p, d(`2026-12-${dd}`)),
    );
    expect(planned).toEqual([true, false, true, false, true, false, false]);
  });

  it('weekly with all 7 weekdays behaves like daily', () => {
    const p = plan({
      versions: [
        { effectiveFrom: d('2026-12-07'), cadence: 'weekly', weekdays: [1, 2, 3, 4, 5, 6, 7] },
      ],
    });
    for (let i = 7; i <= 13; i++)
      expect(isPlannedDay(p, d(`2026-12-${String(i).padStart(2, '0')}`))).toBe(true);
  });

  it('uses the latest version effective on that date (settings change applies from its effectiveFrom)', () => {
    const p = plan({
      versions: [
        { effectiveFrom: d('2026-12-10'), ...monWedFri }, // order-independent
        { effectiveFrom: d('2026-12-07'), ...daily },
      ],
    });
    expect(isPlannedDay(p, d('2026-12-09'))).toBe(true); // Wed, still daily
    expect(isPlannedDay(p, d('2026-12-10'))).toBe(false); // Thu, now Mon/Wed/Fri
    expect(isPlannedDay(p, d('2026-12-11'))).toBe(true); // Fri
  });

  it('no version effective yet -> not planned', () => {
    const p = plan({ versions: [{ effectiveFrom: d('2026-12-09'), ...daily }] });
    expect(isPlannedDay(p, d('2026-12-08'))).toBe(false);
  });

  it('archived: not planned from archivedOn (inclusive)', () => {
    const p = plan({ archivedOn: d('2026-12-10') });
    expect(isPlannedDay(p, d('2026-12-09'))).toBe(true);
    expect(isPlannedDay(p, d('2026-12-10'))).toBe(false);
  });

  it('suspension: startsOn inclusive, endsOn (unsuspend day) exclusive', () => {
    const p = plan({ suspensions: [{ startsOn: d('2026-12-08'), endsOn: d('2026-12-11') }] });
    expect(isPlannedDay(p, d('2026-12-07'))).toBe(true);
    expect(isPlannedDay(p, d('2026-12-08'))).toBe(false);
    expect(isPlannedDay(p, d('2026-12-10'))).toBe(false);
    expect(isPlannedDay(p, d('2026-12-11'))).toBe(true);
  });

  it('open-ended suspension blocks all later days', () => {
    const p = plan({ suspensions: [{ startsOn: d('2026-12-08'), endsOn: null }] });
    expect(isPlannedDay(p, d('2027-06-01'))).toBe(false);
  });
});
