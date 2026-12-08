import type { RecordCheckinResponse } from '@switchflow/shared';
import type { SendResult } from './pending-queue';

export type SendOutcome =
  | { kind: 'saved'; response: RecordCheckinResponse }
  | { kind: 'rejected'; code: string | null }
  | { kind: 'network' };

/** 브라우저에서 기록 한 건을 보낸다. 서버에 닿지 못했으면(오프라인·5xx) 'network'. */
export async function sendCheckin(body: {
  clientId: string;
  missionId: string;
  value: number;
}): Promise<SendOutcome> {
  let response: Response;
  try {
    response = await fetch('/api/checkins', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    return { kind: 'network' };
  }
  if (response.status >= 500) return { kind: 'network' };
  const json = (await response.json().catch(() => null)) as
    RecordCheckinResponse | { code?: string } | null;
  if (response.ok && json && 'checkin' in json) return { kind: 'saved', response: json };
  return { kind: 'rejected', code: json && 'code' in json ? (json.code ?? null) : null };
}

export function toSendResult(outcome: SendOutcome): SendResult {
  return outcome.kind === 'saved' ? { kind: 'sent' } : outcome;
}

export const PENDING_CHANGED = 'sf:pending-changed';
