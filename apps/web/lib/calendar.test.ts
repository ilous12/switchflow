import { describe, expect, it } from 'vitest';
import { calendarWeeks, shiftMonth } from './calendar';

describe('calendarWeeks', () => {
  it('pads to Monday-first weeks', () => {
    // 2026-12-01 is a Tuesday.
    const days = Array.from({ length: 31 }, (_, i) => ({
      day: `2026-12-${String(i + 1).padStart(2, '0')}`,
      weekday: ((i + 1) % 7) + 1,
    }));
    const weeks = calendarWeeks(days);
    expect(weeks[0]![0]).toBeNull();
    expect(weeks[0]![1]?.day).toBe('2026-12-01');
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
  });
});

describe('shiftMonth', () => {
  it.each([
    ['2026-12', 1, '2027-01'],
    ['2026-01', -1, '2025-12'],
    ['2026-06', 0, '2026-06'],
  ])('%s %+i -> %s', (m, n, expected) => {
    expect(shiftMonth(m, n)).toBe(expected);
  });
});
