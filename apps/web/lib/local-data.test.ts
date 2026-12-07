import { describe, expect, it } from 'vitest';
import { clearLocalData } from './local-data';

function fakeStorage(keys: string[]) {
  const data = new Map(keys.map((k) => [k, 'x']));
  return {
    get length() {
      return data.size;
    },
    key: (i: number) => [...data.keys()][i] ?? null,
    removeItem: (k: string) => void data.delete(k),
    keys: () => [...data.keys()],
  };
}

describe('clearLocalData', () => {
  it('removes every sf: key (all versions) and nothing else', () => {
    const storage = fakeStorage(['sf:v1:snapshot:today', 'sf:v1:pending', 'sf:v2:prefs', 'other']);
    clearLocalData(storage);
    expect(storage.keys()).toEqual(['other']);
  });
});
