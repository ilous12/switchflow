import { describe, expect, it } from 'vitest';
import { CreateMissionInput, mergeMissionEdit, UpdateMissionRequest } from './missions.js';

const base = { title: '저녁 굶기', kind: 'binary', cadence: 'daily', weekdays: [] } as const;

function parse(input: unknown) {
  return CreateMissionInput.safeParse(input);
}

describe('CreateMissionInput', () => {
  it('accepts a daily binary mission and fixes target to 1', () => {
    const result = parse({ ...base, target: 99 });
    expect(result.success && result.data).toMatchObject({
      title: '저녁 굶기',
      target: 1,
      slots: [],
    });
  });

  it('trims the title and rejects empty or too long titles', () => {
    expect(parse({ ...base, title: '  물 마시기  ' }).data?.title).toBe('물 마시기');
    expect(parse({ ...base, title: '   ' }).success).toBe(false);
    expect(parse({ ...base, title: 'x'.repeat(51) }).success).toBe(false);
  });

  it('count needs a positive integer target', () => {
    expect(parse({ ...base, kind: 'count', target: 8, unit: '잔' }).success).toBe(true);
    expect(parse({ ...base, kind: 'count', target: 0 }).success).toBe(false);
    expect(parse({ ...base, kind: 'count', target: 1.5 }).success).toBe(false);
    expect(parse({ ...base, kind: 'count' }).success).toBe(false);
  });

  it('weekly needs 1-7 distinct weekdays; daily must not carry weekdays', () => {
    expect(parse({ ...base, cadence: 'weekly', weekdays: [1, 3, 5] }).success).toBe(true);
    expect(parse({ ...base, cadence: 'weekly', weekdays: [1, 2, 3, 4, 5, 6, 7] }).success).toBe(
      true,
    );
    expect(parse({ ...base, cadence: 'weekly', weekdays: [] }).success).toBe(false);
    expect(parse({ ...base, cadence: 'weekly', weekdays: [1, 1] }).success).toBe(false);
    expect(parse({ ...base, cadence: 'weekly', weekdays: [0] }).success).toBe(false);
    expect(parse({ ...base, weekdays: [1] }).success).toBe(false);
  });

  it('weekly weekdays are stored sorted', () => {
    expect(parse({ ...base, cadence: 'weekly', weekdays: [5, 1, 3] }).data?.weekdays).toEqual([
      1, 3, 5,
    ]);
  });

  it('slots: 1-12 non-overlapping slots inside the day; target becomes the slot count', () => {
    const slots = [
      { id: 'am', label: '오전', start: '00:00', end: '12:00' },
      { id: 'pm', label: '오후', start: '12:00', end: '24:00' },
    ];
    const ok = parse({ ...base, kind: 'slots', slots });
    expect(ok.success && ok.data.target).toBe(2);
    expect(parse({ ...base, kind: 'slots', slots: [] }).success).toBe(false);
    expect(
      parse({
        ...base,
        kind: 'slots',
        slots: [{ id: 'a', label: 'a', start: '09:00', end: '09:00' }],
      }).success,
    ).toBe(false);
    expect(
      parse({
        ...base,
        kind: 'slots',
        slots: [
          { id: 'a', label: 'a', start: '09:00', end: '12:00' },
          { id: 'b', label: 'b', start: '11:00', end: '13:00' },
        ],
      }).success,
    ).toBe(false);
    expect(
      parse({
        ...base,
        kind: 'slots',
        slots: [{ id: 'a', label: 'a', start: '25:00', end: '26:00' }],
      }).success,
    ).toBe(false);
    expect(
      parse({
        ...base,
        kind: 'slots',
        slots: [
          { id: 'a', label: 'a', start: '09:00', end: '10:00' },
          { id: 'a', label: 'b', start: '10:00', end: '11:00' },
        ],
      }).success,
    ).toBe(false);
  });

  it('slots only allowed for kind slots', () => {
    expect(
      parse({ ...base, slots: [{ id: 'a', label: 'a', start: '09:00', end: '10:00' }] }).success,
    ).toBe(false);
  });

  it('steps needs a target and is always health-sourced', () => {
    const ok = parse({ ...base, kind: 'steps', target: 10000 });
    expect(ok.success && ok.data.source).toBe('health');
    expect(parse({ ...base, kind: 'count', target: 3 }).data?.source).toBe('manual');
  });
});

describe('CreateMissionRequest vs normalized output', () => {
  it('the normalized output is not a valid request body (send the raw request instead)', () => {
    const output = CreateMissionInput.parse({ title: 'a', kind: 'binary', cadence: 'daily' });
    expect(CreateMissionInput.safeParse(output).success).toBe(false);
  });
});

describe('mergeMissionEdit', () => {
  const current = {
    title: '운동',
    unit: null,
    cadence: 'daily' as const,
    weekdays: [],
    target: 1,
    slots: [],
  };

  it('applies a partial patch and normalizes with creation rules', () => {
    const result = mergeMissionEdit('binary', current, { cadence: 'weekly', weekdays: [5, 1] });
    expect(result.success && result.data).toMatchObject({
      cadence: 'weekly',
      weekdays: [1, 5],
      target: 1,
    });
  });

  it('a title-only edit of a weekly mission keeps its weekdays', () => {
    const weekly = { ...current, cadence: 'weekly' as const, weekdays: [2, 4] };
    const result = mergeMissionEdit('binary', weekly, { title: '산책' });
    expect(result.success && result.data).toMatchObject({ title: '산책', weekdays: [2, 4] });
  });

  it('switching to daily clears weekdays', () => {
    const weekly = { ...current, cadence: 'weekly' as const, weekdays: [1, 3] };
    const result = mergeMissionEdit('binary', weekly, { cadence: 'daily' });
    expect(result.success && result.data.weekdays).toEqual([]);
  });

  it('rejects an edit that would be invalid on creation', () => {
    expect(mergeMissionEdit('binary', current, { cadence: 'weekly', weekdays: [] }).success).toBe(
      false,
    );
    expect(mergeMissionEdit('count', { ...current, target: 8 }, { target: 0 }).success).toBe(false);
  });

  it('keeps or clears the unit', () => {
    const withUnit = { ...current, unit: '잔', target: 8 };
    expect(mergeMissionEdit('count', withUnit, {}).data?.unit).toBe('잔');
    expect(mergeMissionEdit('count', withUnit, { unit: null }).data?.unit).toBeNull();
  });

  it('the request schema refuses unknown fields such as kind', () => {
    expect(UpdateMissionRequest.safeParse({ kind: 'count' }).success).toBe(false);
    expect(UpdateMissionRequest.safeParse({ title: 'x' }).success).toBe(true);
  });
});
