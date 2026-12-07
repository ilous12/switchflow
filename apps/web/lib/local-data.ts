/** 이 앱이 localStorage에 쓰는 key 접두어 (SPEC §6.2). */
export const LOCAL_PREFIX = 'sf:';

type KeyedStorage = Pick<Storage, 'length' | 'key' | 'removeItem'>;

/** 로그아웃·계정 삭제 시 이 앱의 로컬 캐시를 모두 지운다. */
export function clearLocalData(storage: KeyedStorage): void {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key?.startsWith(LOCAL_PREFIX)) keys.push(key);
  }
  for (const key of keys) storage.removeItem(key);
}
