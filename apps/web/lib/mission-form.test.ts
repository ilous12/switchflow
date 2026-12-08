import { describe, expect, it } from 'vitest';
import { toCreateMissionRequest } from './mission-form';

const form = (entries: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.set(k, v);
  return fd;
};

describe('toCreateMissionRequest', () => {
  it('binary ignores target and unit fields', () => {
    expect(
      toCreateMissionRequest(form({ title: 'a', kind: 'binary', target: '5', unit: '잔' })),
    ).toEqual({
      title: 'a',
      kind: 'binary',
      cadence: 'daily',
    });
  });

  it('count carries a numeric target and an optional unit', () => {
    expect(
      toCreateMissionRequest(form({ title: '물', kind: 'count', target: '8', unit: ' 잔 ' })),
    ).toEqual({
      title: '물',
      kind: 'count',
      cadence: 'daily',
      target: 8,
      unit: '잔',
    });
    expect(
      toCreateMissionRequest(form({ title: '호흡', kind: 'count', target: '10', unit: '' })),
    ).toEqual({
      title: '호흡',
      kind: 'count',
      cadence: 'daily',
      target: 10,
    });
  });

  it('unknown kind falls back to binary', () => {
    expect(toCreateMissionRequest(form({ title: 'a', kind: 'evil' })).kind).toBe('binary');
  });
});
