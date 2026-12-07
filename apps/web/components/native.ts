import { serialize, type WebToNative } from '@switchflow/bridge';

declare global {
  interface Window {
    ReactNativeWebView?: { postMessage(message: string): void };
  }
}

/** 앱 웹뷰 안에서만 동작한다. 일반 브라우저에서는 아무 일도 하지 않는다. */
export function postToNative(message: WebToNative): void {
  window.ReactNativeWebView?.postMessage(serialize(message));
}
