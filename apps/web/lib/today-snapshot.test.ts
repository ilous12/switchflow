import { describe, expect, it } from 'vitest';
import { KEYS } from './local-store';
import { readSnapshot, saveSnapshot, type TodaySnapshot } from './today-snapshot';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    raw: data,
  };
}

const snapshot: TodaySnapshot = {
  kstDate: '2026-12-08',
  serverTime: '2026-12-08T00:00:00.000Z',
  missions: [{ id: 'm1', title: '물', status: 'short', streak: 3, progressText: '2/8잔' }],
};

describe('today snapshot', () => {
  it('round-trips and never stores anything but the display fields', () => {
    const s = memoryStorage();
    saveSnapshot(s, { ...snapshot, token: 'secret' } as TodaySnapshot);
    expect(s.raw.get(KEYS.snapshot)).not.toContain('secret');
    expect(readSnapshot(s, '2026-12-08')).toEqual(snapshot);
  });

  it('is not shown for another day (SPEC §11-7)', () => {
    const s = memoryStorage();
    saveSnapshot(s, snapshot);
    expect(readSnapshot(s, '2026-12-09')).toBeNull();
  });

  it('ignores corrupt data', () => {
    const s = memoryStorage();
    s.setItem(KEYS.snapshot, '{"kstDate":"2026-12-08"}');
    expect(readSnapshot(s, '2026-12-08')).toBeNull();
  });
});
