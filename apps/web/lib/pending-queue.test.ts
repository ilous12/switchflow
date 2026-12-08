import { describe, expect, it, vi } from 'vitest';
import { KEYS } from './local-store';
import {
  enqueue,
  flushQueue,
  readQueue,
  type PendingRecord,
  type SendResult,
} from './pending-queue';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    raw: data,
  };
}

const rec = (clientId: string): PendingRecord => ({
  clientId,
  missionId: 'm1',
  value: 1,
  title: '물',
  queuedAt: '2026-12-07T14:00:00.000Z',
});

describe('pending queue', () => {
  it('enqueue appends and dedupes by clientId', () => {
    const s = memoryStorage();
    enqueue(s, rec('a'));
    enqueue(s, rec('b'));
    enqueue(s, rec('a'));
    expect(readQueue(s).map((r) => r.clientId)).toEqual(['a', 'b']);
  });

  it('ignores corrupt storage', () => {
    expect(readQueue(memoryStorage({ [KEYS.pending]: '{not json' }))).toEqual([]);
    expect(readQueue(memoryStorage({ [KEYS.pending]: '[{"clientId":1}]' }))).toEqual([]);
  });

  it('flush removes sent and rejected records, keeps network failures, in order', async () => {
    const s = memoryStorage();
    ['ok', 'rejected', 'offline', 'later'].forEach((id) => enqueue(s, rec(id)));
    const outcomes: Record<string, SendResult> = {
      ok: { kind: 'sent' },
      rejected: { kind: 'rejected', code: 'NOT_PLANNED_DAY' },
      offline: { kind: 'network' },
      later: { kind: 'sent' },
    };
    const send = vi.fn(async (r: PendingRecord) => outcomes[r.clientId]!);
    const result = await flushQueue(s, send);
    // Stops at the first network failure so order is preserved.
    expect(send.mock.calls.map(([r]) => r.clientId)).toEqual(['ok', 'rejected', 'offline']);
    expect(readQueue(s).map((r) => r.clientId)).toEqual(['offline', 'later']);
    expect(result).toEqual({
      sent: 1,
      rejected: [{ record: rec('rejected'), code: 'NOT_PLANNED_DAY' }],
    });
  });

  it('flush retries with the same clientId (server dedupes)', async () => {
    const s = memoryStorage();
    enqueue(s, rec('same'));
    const send = vi.fn<(r: PendingRecord) => Promise<SendResult>>(async () => ({
      kind: 'network',
    }));
    await flushQueue(s, send);
    await flushQueue(s, send);
    expect(send.mock.calls.map(([r]) => r.clientId)).toEqual(['same', 'same']);
  });
});
