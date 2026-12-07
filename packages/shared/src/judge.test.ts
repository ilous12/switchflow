import { describe, expect, it } from 'vitest';
import { judgeDay, slotOf, type Slot } from './judge.js';

const ampm: Slot[] = [
  { id: 'am', start: '00:00', end: '12:00' },
  { id: 'pm', start: '12:00', end: '24:00' },
];

describe('judgeDay', () => {
  it('no checkins -> absent, for every kind', () => {
    for (const kind of ['count', 'binary', 'slots', 'steps'] as const) {
      expect(judgeDay({ kind, target: 1, slots: ampm }, [])).toBe('absent');
    }
  });

  it.each([
    [[3, 5], 8, 'done'],
    [[3, 4], 8, 'short'],
    [[0], 8, 'short'], // "오늘은 안 함" is attendance, not absence
  ] as const)('count %j / target %i -> %s', (values, target, expected) => {
    const checkins = values.map((value) => ({ value, slotId: null }));
    expect(judgeDay({ kind: 'count', target, slots: [] }, checkins)).toBe(expected);
  });

  it.each([
    [[1], 'done'],
    [[0], 'short'],
    [[0, 1], 'done'],
  ] as const)('binary %j -> %s', (values, expected) => {
    const checkins = values.map((value) => ({ value, slotId: null }));
    expect(judgeDay({ kind: 'binary', target: 1, slots: [] }, checkins)).toBe(expected);
  });

  it('slots: every slot checked -> done, some -> short', () => {
    const cfg = { kind: 'slots', target: 1, slots: ampm } as const;
    expect(
      judgeDay(cfg, [
        { value: 1, slotId: 'am' },
        { value: 1, slotId: 'pm' },
      ]),
    ).toBe('done');
    expect(judgeDay(cfg, [{ value: 1, slotId: 'am' }])).toBe('short');
    expect(
      judgeDay(cfg, [
        { value: 0, slotId: 'am' },
        { value: 0, slotId: 'pm' },
      ]),
    ).toBe('short');
  });

  it('steps: uses the largest uploaded daily total', () => {
    const cfg = { kind: 'steps', target: 10000, slots: [] } as const;
    expect(
      judgeDay(cfg, [
        { value: 4000, slotId: null },
        { value: 10200, slotId: null },
      ]),
    ).toBe('done');
    expect(
      judgeDay(cfg, [
        { value: 9999, slotId: null },
        { value: 3000, slotId: null },
      ]),
    ).toBe('short');
  });
});

describe('slotOf', () => {
  it.each([
    [0, 'am'],
    [719, 'am'],
    [720, 'pm'], // boundary belongs to the later slot (end is exclusive)
    [1439, 'pm'],
  ])('minute %i -> %s', (minute, expected) => {
    expect(slotOf(minute, ampm)).toBe(expected);
  });

  it('returns null outside every slot', () => {
    const morningOnly: Slot[] = [{ id: 'm', start: '06:00', end: '09:30' }];
    expect(slotOf(359, morningOnly)).toBeNull();
    expect(slotOf(360, morningOnly)).toBe('m');
    expect(slotOf(570, morningOnly)).toBeNull();
  });
});
