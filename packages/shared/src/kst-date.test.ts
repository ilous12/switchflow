import { describe, expect, it } from 'vitest';
import { addDays, kstDate, kstMinuteOfDay, kstWeekday, toKstDate } from './kst-date.js';

describe('toKstDate', () => {
  it.each([
    ['2026-12-07T14:59:59.999Z', '2026-12-07'], // 23:59:59.999 KST
    ['2026-12-07T15:00:00.000Z', '2026-12-08'], // 00:00:00 KST
    ['2026-12-31T15:00:00.000Z', '2027-01-01'], // year boundary
    ['2028-02-28T15:00:00.000Z', '2028-02-29'], // leap day
    ['2026-12-07T09:30:00-05:00', '2026-12-07'], // 23:30 KST, offset in the input does not matter
    ['2026-12-07T10:30:00-05:00', '2026-12-08'], // 00:30 KST next day
  ])('%s -> %s', (instant, expected) => {
    expect(toKstDate(new Date(instant))).toBe(expected);
  });
});

describe('kstDate', () => {
  it('accepts a valid calendar date', () => {
    expect(kstDate('2028-02-29')).toBe('2028-02-29');
  });
  it.each(['2026-2-01', '2026-13-01', '2027-02-29', '20261207', ''])('rejects %j', (s) => {
    expect(() => kstDate(s)).toThrow(RangeError);
  });
});

describe('kstWeekday', () => {
  it.each([
    ['2026-12-07', 1], // Monday
    ['2026-12-08', 2],
    ['2026-12-09', 3],
    ['2026-12-10', 4],
    ['2026-12-11', 5],
    ['2026-12-12', 6],
    ['2026-12-13', 7], // Sunday
  ])('%s -> %i', (d, w) => {
    expect(kstWeekday(kstDate(d))).toBe(w);
  });
});

describe('addDays', () => {
  it.each([
    ['2026-12-31', 1, '2027-01-01'],
    ['2027-03-01', -1, '2027-02-28'],
    ['2026-12-07', 0, '2026-12-07'],
  ])('%s + %i = %s', (d, n, expected) => {
    expect(addDays(kstDate(d), n)).toBe(expected);
  });
});

describe('kstMinuteOfDay', () => {
  it.each([
    ['2026-12-07T15:00:00Z', 0],
    ['2026-12-08T02:59:59Z', 719], // 11:59:59 KST
    ['2026-12-08T03:00:00Z', 720], // 12:00 KST
    ['2026-12-08T14:59:59Z', 1439],
  ])('%s -> %i', (instant, m) => {
    expect(kstMinuteOfDay(new Date(instant))).toBe(m);
  });
});
