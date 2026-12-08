import { describe, expect, it } from 'vitest';
import { closeDays, dayTotal, type DayConfigLookup } from './close-days.js';
import { kstDate, type KstDate } from './kst-date.js';
import type { CheckinValue } from './judge.js';
import type { PlanInput } from './planned-day.js';

const d = kstDate;

const plan = (overrides: Partial<PlanInput> = {}): PlanInput => ({
  createdOn: d('2026-12-07'),
  archivedOn: null,
  versions: [{ effectiveFrom: d('2026-12-07'), cadence: 'weekly', weekdays: [1, 3, 5] }],
  suspensions: [],
  ...overrides,
});
const config: DayConfigLookup = () => ({ kind: 'count', target: 3, slots: [] });
const checkins =
  (map: Record<string, number[]>) =>
  (day: KstDate): CheckinValue[] =>
    (map[day] ?? []).map((value) => ({ value, slotId: null }));

describe('closeDays', () => {
  it('judges only planned days in the inclusive range', () => {
    const result = closeDays(
      plan(),
      config,
      checkins({ '2026-12-07': [3], '2026-12-09': [1] }),
      d('2026-12-07'),
      d('2026-12-11'),
    );
    expect(result).toEqual([
      { day: '2026-12-07', status: 'done', total: 3 },
      { day: '2026-12-09', status: 'short', total: 1 },
      { day: '2026-12-11', status: 'absent', total: 0 },
    ]);
  });

  it('skips suspended days entirely (no absence)', () => {
    const result = closeDays(
      plan({ suspensions: [{ startsOn: d('2026-12-08'), endsOn: d('2026-12-11') }] }),
      config,
      checkins({}),
      d('2026-12-07'),
      d('2026-12-11'),
    );
    expect(result.map((r) => r.day)).toEqual(['2026-12-07', '2026-12-11']);
  });

  it('an empty range closes nothing', () => {
    expect(closeDays(plan(), config, checkins({}), d('2026-12-09'), d('2026-12-08'))).toEqual([]);
  });

  it('uses the settings in effect on each day', () => {
    const lookup: DayConfigLookup = (day) =>
      day < '2026-12-09'
        ? { kind: 'count', target: 3, slots: [] }
        : { kind: 'count', target: 1, slots: [] };
    const result = closeDays(
      plan(),
      lookup,
      checkins({ '2026-12-07': [1], '2026-12-09': [1] }),
      d('2026-12-07'),
      d('2026-12-09'),
    );
    expect(result.map((r) => r.status)).toEqual(['short', 'done']);
  });
});

describe('dayTotal', () => {
  const v = (...values: number[]) => values.map((value) => ({ value, slotId: null }));
  it('count sums, steps takes the max, binary/slots count checks', () => {
    expect(dayTotal('count', v(2, 3))).toBe(5);
    expect(dayTotal('steps', v(4000, 10200, 9000))).toBe(10200);
    expect(dayTotal('steps', [])).toBe(0);
    expect(dayTotal('binary', v(0, 1))).toBe(1);
    expect(dayTotal('slots', v(1, 1, 0))).toBe(2);
  });
});
