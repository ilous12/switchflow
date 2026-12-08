import { KEYS, readJson, writeJson, type KeyValueStorage } from './local-store';

/** 서버에 닿지 못한 기록. 같은 clientId로 다시 보내므로 서버에서 한 건으로 합쳐진다. */
export interface PendingRecord {
  clientId: string;
  missionId: string;
  value: number;
  /** 거절 안내에 쓸 미션 이름 */
  title: string;
  /** 표시용 기기 시각. 판정에는 쓰지 않는다(서버가 재전송 시각으로 정한다). */
  queuedAt: string;
}

export type SendResult =
  { kind: 'sent' } | { kind: 'rejected'; code: string | null } | { kind: 'network' };

function isPendingList(value: unknown): value is PendingRecord[] {
  return (
    Array.isArray(value) &&
    value.every(
      (r) =>
        typeof r === 'object' &&
        r !== null &&
        typeof (r as PendingRecord).clientId === 'string' &&
        typeof (r as PendingRecord).missionId === 'string' &&
        typeof (r as PendingRecord).value === 'number' &&
        typeof (r as PendingRecord).title === 'string' &&
        typeof (r as PendingRecord).queuedAt === 'string',
    )
  );
}

export function readQueue(storage: KeyValueStorage): PendingRecord[] {
  return readJson(storage, KEYS.pending, isPendingList) ?? [];
}

function writeQueue(storage: KeyValueStorage, queue: PendingRecord[]): void {
  if (queue.length === 0) storage.removeItem(KEYS.pending);
  else writeJson(storage, KEYS.pending, queue);
}

export function enqueue(storage: KeyValueStorage, record: PendingRecord): void {
  const queue = readQueue(storage);
  if (!queue.some((r) => r.clientId === record.clientId)) writeQueue(storage, [...queue, record]);
}

/**
 * 순서대로 다시 보낸다. 저장·거절된 건은 지우고, 네트워크 실패를 만나면 거기서 멈춘다.
 */
export async function flushQueue(
  storage: KeyValueStorage,
  send: (record: PendingRecord) => Promise<SendResult>,
): Promise<{ sent: number; rejected: Array<{ record: PendingRecord; code: string | null }> }> {
  let sent = 0;
  const rejected: Array<{ record: PendingRecord; code: string | null }> = [];
  for (const record of readQueue(storage)) {
    const result = await send(record);
    if (result.kind === 'network') break;
    if (result.kind === 'sent') sent += 1;
    else rejected.push({ record, code: result.code });
    writeQueue(
      storage,
      readQueue(storage).filter((r) => r.clientId !== record.clientId),
    );
  }
  return { sent, rejected };
}
