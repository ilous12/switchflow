import { StatusBar } from 'expo-status-bar';
import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebViewHost, type WebViewHostHandle } from './src/webview-host';

const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? 'http://localhost:3000';

export default function App() {
  const host = useRef<WebViewHostHandle>(null);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <WebViewHost
        ref={host}
        url={WEB_URL}
        onMessage={() => {
          // Handled from T8 onward (session, health sync, push permission).
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, paddingTop: 48, backgroundColor: '#fff' } });
