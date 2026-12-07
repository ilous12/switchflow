import { serialize, type NativeToWeb } from '@switchflow/bridge';

/** 웹뷰는 우리 웹 origin 안에서만 이동한다. 다른 곳으로 가는 링크는 막는다. */
export function isAllowedNavigation(url: string, webOrigin: string): boolean {
  if (url === 'about:blank') return true;
  try {
    return new URL(url).origin === new URL(webOrigin).origin;
  } catch {
    return false;
  }
}

/** 네이티브 → 웹 메시지를 window 'message' 이벤트로 전달하는 스크립트. */
export function toInjectedScript(message: NativeToWeb): string {
  const payload = JSON.stringify(serialize(message));
  return `window.dispatchEvent(new MessageEvent('message', { data: ${payload} })); true;`;
}
