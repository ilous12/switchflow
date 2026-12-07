import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';
import { EmailLogin } from './src/auth/email-login';
import { toSessionMessage } from './src/auth/session-message';
import { supabase } from './src/auth/supabase';
import { useSession } from './src/auth/use-session';
import { WebViewHost, type WebViewHostHandle } from './src/webview-host';

const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? 'http://localhost:3000';

export default function App() {
  const session = useSession();
  const host = useRef<WebViewHostHandle>(null);

  // Push the access token when Supabase issues a new one (sign-in or refresh).
  // Initial delivery happens when the web asks with session.request.
  useEffect(() => {
    if (session) host.current?.post(toSessionMessage(session));
  }, [session]);

  // Let the web re-fetch today's state when the app returns to the foreground.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') host.current?.post({ type: 'app.foreground' });
    });
    return () => sub.remove();
  }, []);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      {session === undefined ? (
        <View style={styles.center}>
          <ActivityIndicator accessibilityLabel="로그인 정보를 불러오는 중" />
        </View>
      ) : session === null ? (
        <EmailLogin />
      ) : (
        <View style={styles.web}>
          <WebViewHost
            ref={host}
            url={WEB_URL}
            onMessage={(message) => {
              if (message.type === 'session.request') host.current?.post(toSessionMessage(session));
              if (message.type === 'auth.logout') void supabase.auth.signOut();
            }}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  web: { flex: 1, paddingTop: 48 },
});
