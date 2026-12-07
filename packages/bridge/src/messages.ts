import { z } from 'zod';

/**
 * 웹뷰 ↔ 네이티브 메시지. 양쪽 모두 받은 문자열을 여기서 검증한 뒤에만 쓴다.
 * 모르는 type, 빠진 필드, 반대 방향 메시지는 null로 버린다.
 */

const SessionSet = z.object({
  type: z.literal('session.set'),
  /** Refresh tokens stay in native; native re-sends after each refresh. */
  accessToken: z.string().min(1),
  /** epoch seconds */
  expiresAt: z.number().int().positive(),
});
const SessionClear = z.object({ type: z.literal('session.clear') });
const AppForeground = z.object({ type: z.literal('app.foreground') });
const HealthSyncResult = z.discriminatedUnion('ok', [
  z.object({
    type: z.literal('health.sync.result'),
    requestId: z.string().min(1),
    ok: z.literal(true),
    steps: z.number().int().nonnegative(),
  }),
  z.object({
    type: z.literal('health.sync.result'),
    requestId: z.string().min(1),
    ok: z.literal(false),
    reason: z.enum(['permission_denied', 'unavailable', 'error']),
  }),
]);

export const NativeToWeb = z.union([SessionSet, SessionClear, AppForeground, HealthSyncResult]);
export type NativeToWeb = z.infer<typeof NativeToWeb>;

const HealthSyncRequest = z.object({
  type: z.literal('health.sync.request'),
  requestId: z.string().min(1),
});
const PushPermissionRequest = z.object({ type: z.literal('push.permission.request') });
const AuthLogout = z.object({ type: z.literal('auth.logout') });
/** The web has no valid session cookie and asks native to send one. */
const SessionRequest = z.object({ type: z.literal('session.request') });

export const WebToNative = z.discriminatedUnion('type', [
  HealthSyncRequest,
  PushPermissionRequest,
  AuthLogout,
  SessionRequest,
]);
export type WebToNative = z.infer<typeof WebToNative>;

export function serialize(message: unknown): string {
  return JSON.stringify(message);
}

function parseWith<T>(schema: z.ZodType<T>, raw: string): T | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  const result = schema.safeParse(data);
  return result.success ? result.data : null;
}

export const parseNativeToWeb = (raw: string): NativeToWeb | null => parseWith(NativeToWeb, raw);
export const parseWebToNative = (raw: string): WebToNative | null => parseWith(WebToNative, raw);
