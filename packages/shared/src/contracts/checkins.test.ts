import { describe, expect, it } from 'vitest';
import { RecordCheckinInput } from './checkins.js';

const clientId = '6f1c1a4e-2b7d-4c38-9a51-0d2f6f0b7c11';
const missionId = 'a3b0c2d4-1e2f-4a5b-8c6d-7e8f9a0b1c2d';

describe('RecordCheckinInput', () => {
  it('accepts a client id, mission id and a non-negative integer value', () => {
    expect(RecordCheckinInput.parse({ clientId, missionId, value: 0 })).toEqual({
      clientId,
      missionId,
      value: 0,
    });
  });

  it.each([
    [{ clientId: 'nope', missionId, value: 1 }],
    [{ clientId, missionId: 'nope', value: 1 }],
    [{ clientId, missionId, value: -1 }],
    [{ clientId, missionId, value: 1.5 }],
    [{ clientId, missionId, value: 1_000_001 }],
    [{ clientId, missionId }],
  ])('rejects %j', (input) => {
    expect(RecordCheckinInput.safeParse(input).success).toBe(false);
  });

  it('ignores any client-provided date, time, or slot (the server decides)', () => {
    const parsed = RecordCheckinInput.parse({
      clientId,
      missionId,
      value: 1,
      kstDate: '2026-01-01',
      serverTime: '2026-01-01T00:00:00Z',
      slotId: 'am',
    });
    expect(parsed).toEqual({ clientId, missionId, value: 1 });
  });
});
