'use client';

import { useEffect } from 'react';
import { saveSnapshot, type TodaySnapshot } from '../lib/today-snapshot';

/** 서버에서 받은 오늘 화면을 다음 진입 때 바로 보여 주도록 저장한다. */
export function SnapshotWriter({ snapshot }: { snapshot: TodaySnapshot }) {
  useEffect(() => {
    saveSnapshot(window.localStorage, snapshot);
  }, [snapshot]);
  return null;
}
