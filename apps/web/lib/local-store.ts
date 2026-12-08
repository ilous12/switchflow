/** SPEC §6.2: 이 앱의 localStorage key. 스키마가 바뀌면 v2로 올리고 v1은 지운다. 토큰은 절대 두지 않는다. */
export const KEYS = {
  snapshot: 'sf:v1:snapshot:today',
  pending: 'sf:v1:pending',
} as const;

export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function readJson<T>(
  storage: KeyValueStorage,
  key: string,
  isValid: (v: unknown) => v is T,
): T | null {
  try {
    const raw = storage.getItem(key);
    if (raw === null) return null;
    const value: unknown = JSON.parse(raw);
    return isValid(value) ? value : null;
  } catch {
    return null;
  }
}

export function writeJson(storage: KeyValueStorage, key: string, value: unknown): void {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or unavailable: the cache is optional.
  }
}
