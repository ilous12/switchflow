'use client';

import { useEffect } from 'react';
import { postToNative } from './native';

/** 유효한 세션 쿠키가 없을 때 그려진다. 네이티브에 세션을 한 번 요청한다. */
export function SessionRequest() {
  useEffect(() => {
    postToNative({ type: 'session.request' });
  }, []);
  return null;
}
