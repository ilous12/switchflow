import { describe, expect, it } from 'vitest';
import { toCreateMissionRequest, toUpdateMissionRequest } from './mission-form';

const form = (entries: Array<[string, string]>) => {
  const fd = new FormData();
  for (const [k, v] of entries) fd.append(k, v);
  return fd;
};

describe('toCreateMissionRequest', () => {
  it('binary daily ignores target, unit, and weekdays', () => {
    expect(
      toCreateMissionRequest(
        form([
          ['title', 'a'],
          ['kind', 'binary'],
          ['cadence', 'daily'],
          ['weekdays', '1'],
          ['target', '5'],
        ]),
      ),
    ).toEqual({ title: 'a', kind: 'binary', cadence: 'daily', weekdays: [] });
  });

  it('weekly carries the checked weekdays', () => {
    expect(
      toCreateMissionRequest(
        form([
          ['title', '운동'],
          ['kind', 'binary'],
          ['cadence', 'weekly'],
          ['weekdays', '1'],
          ['weekdays', '3'],
          ['weekdays', '5'],
        ]),
      ),
    ).toMatchObject({ cadence: 'weekly', weekdays: [1, 3, 5] });
  });

  it('count carries a numeric target and an optional unit', () => {
    expect(
      toCreateMissionRequest(
        form([
          ['title', '물'],
          ['kind', 'count'],
          ['target', '8'],
          ['unit', ' 잔 '],
        ]),
      ),
    ).toEqual({
      title: '물',
      kind: 'count',
      cadence: 'daily',
      weekdays: [],
      target: 8,
      unit: '잔',
    });
    expect(
      toCreateMissionRequest(
        form([
          ['title', '호흡'],
          ['kind', 'count'],
          ['target', '10'],
          ['unit', ''],
        ]),
      ),
    ).not.toHaveProperty('unit');
  });

  it('unknown kind falls back to binary', () => {
    expect(toCreateMissionRequest(form([['kind', 'evil']])).kind).toBe('binary');
  });
});

describe('toUpdateMissionRequest', () => {
  it('never sends kind; count edits carry target and a nullable unit', () => {
    expect(
      toUpdateMissionRequest(
        form([
          ['title', '물'],
          ['cadence', 'daily'],
          ['target', '6'],
          ['unit', ''],
        ]),
        'count',
      ),
    ).toEqual({ title: '물', cadence: 'daily', weekdays: [], target: 6, unit: null });
  });

  it('binary edits only send title and cadence', () => {
    expect(
      toUpdateMissionRequest(
        form([
          ['title', '운동'],
          ['cadence', 'weekly'],
          ['weekdays', '2'],
          ['target', '9'],
        ]),
        'binary',
      ),
    ).toEqual({ title: '운동', cadence: 'weekly', weekdays: [2] });
  });
});

describe('slots', () => {
  const slotRows = (): Array<[string, string]> => [
    ['slotId', 'am'],
    ['slotLabel', '오전'],
    ['slotStart', '00:00'],
    ['slotEnd', '12:00'],
    ['slotId', 'pm'],
    ['slotLabel', '오후'],
    ['slotStart', '12:00'],
    ['slotEnd', '00:00'],
  ];

  it('create reads slot rows in order; end 00:00 means midnight', () => {
    expect(
      toCreateMissionRequest(form([['title', '카톡'], ['kind', 'slots'], ...slotRows()])),
    ).toEqual({
      title: '카톡',
      kind: 'slots',
      cadence: 'daily',
      weekdays: [],
      slots: [
        { id: 'am', label: '오전', start: '00:00', end: '12:00' },
        { id: 'pm', label: '오후', start: '12:00', end: '24:00' },
      ],
    });
  });

  it('edit sends the slots for a slots mission', () => {
    expect(
      toUpdateMissionRequest(form([['title', '카톡'], ...slotRows()]), 'slots').slots,
    ).toHaveLength(2);
  });
});
