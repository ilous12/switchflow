import { parseWebToNative, type NativeToWeb, type WebToNative } from '@switchflow/bridge';
import { useNetworkState } from 'expo-network';
import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';

// The package's default generic (P = undefined) makes props `never`; pin it to object.
const AppWebView = WebView<object>;
type AppWebView = WebView<object>;
import { isAllowedNavigation, toInjectedScript } from './webview-protocol';

export interface WebViewHostHandle {
  post(message: NativeToWeb): void;
}

interface Props {
  url: string;
  onMessage(message: WebToNative): void;
  /** 페이지 로드가 끝날 때마다(새로고침 포함) 호출된다. */
  onLoaded?(): void;
}

type LoadState = 'loading' | 'ready' | 'error';

export const WebViewHost = forwardRef<WebViewHostHandle, Props>(function WebViewHost(
  { url, onMessage, onLoaded },
  ref,
) {
  const webView = useRef<AppWebView>(null);
  const [state, setState] = useState<LoadState>('loading');
  const network = useNetworkState();
  const offline = network.isInternetReachable === false;

  useImperativeHandle(ref, () => ({
    post: (message) => webView.current?.injectJavaScript(toInjectedScript(message)),
  }));

  return (
    <View style={styles.root}>
      {offline && (
        <View style={styles.banner} accessibilityRole="alert">
          <Text style={styles.bannerText}>오프라인이에요. 연결되면 기록이 전송돼요.</Text>
        </View>
      )}
      <AppWebView
        ref={webView}
        source={{ uri: url }}
        style={styles.root}
        originWhitelist={[new URL(url).origin]}
        onShouldStartLoadWithRequest={(request) => isAllowedNavigation(request.url, url)}
        onLoadStart={() => setState('loading')}
        onLoadEnd={() => {
          setState((s) => (s === 'error' ? s : 'ready'));
          onLoaded?.();
        }}
        onError={() => setState('error')}
        onHttpError={() => setState('error')}
        onMessage={(event) => {
          const message = parseWebToNative(event.nativeEvent.data);
          if (message) onMessage(message);
        }}
      />
      {state === 'loading' && (
        <View style={styles.overlay}>
          <ActivityIndicator accessibilityLabel="불러오는 중" />
        </View>
      )}
      {state === 'error' && (
        <View style={styles.overlay}>
          <Text style={styles.errorText}>화면을 불러오지 못했어요.</Text>
          <Pressable
            accessibilityRole="button"
            style={styles.retry}
            onPress={() => {
              setState('loading');
              webView.current?.reload();
            }}
          >
            <Text style={styles.retryText}>다시 시도</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1 },
  banner: { paddingVertical: 8, paddingHorizontal: 16, backgroundColor: '#1f2937' },
  bannerText: { color: '#fff', fontSize: 14 },
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: '#fff',
  },
  errorText: { fontSize: 16, color: '#111827' },
  retry: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    backgroundColor: '#111827',
  },
  retryText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
