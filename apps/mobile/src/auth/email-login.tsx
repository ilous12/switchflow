import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { supabase } from './supabase';

type Mode = 'signIn' | 'signUp';

export function EmailLogin() {
  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setSubmitting(true);
    setError(null);
    const credentials = { email: email.trim(), password };
    const { error: authError } =
      mode === 'signIn'
        ? await supabase.auth.signInWithPassword(credentials)
        : await supabase.auth.signUp(credentials);
    setSubmitting(false);
    if (authError) setError(toKoreanMessage(authError.message));
  }

  const canSubmit = email.includes('@') && password.length >= 8 && !submitting;

  return (
    <View style={styles.root}>
      <Text style={styles.title} accessibilityRole="header">
        {mode === 'signIn' ? '로그인' : '가입하기'}
      </Text>
      <TextInput
        style={styles.input}
        placeholder="이메일"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        value={email}
        onChangeText={setEmail}
        accessibilityLabel="이메일"
      />
      <TextInput
        style={styles.input}
        placeholder="비밀번호 (8자 이상)"
        secureTextEntry
        autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
        textContentType={mode === 'signIn' ? 'password' : 'newPassword'}
        value={password}
        onChangeText={setPassword}
        accessibilityLabel="비밀번호"
      />
      {error && (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      )}
      <Pressable
        style={[styles.button, !canSubmit && styles.buttonDisabled]}
        disabled={!canSubmit}
        onPress={submit}
        accessibilityRole="button"
        accessibilityState={{ disabled: !canSubmit, busy: submitting }}
      >
        {submitting ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>{mode === 'signIn' ? '로그인' : '가입하기'}</Text>
        )}
      </Pressable>
      <Pressable
        onPress={() => {
          setMode(mode === 'signIn' ? 'signUp' : 'signIn');
          setError(null);
        }}
        accessibilityRole="button"
      >
        <Text style={styles.link}>
          {mode === 'signIn' ? '처음이세요? 가입하기' : '이미 계정이 있어요. 로그인'}
        </Text>
      </Pressable>
    </View>
  );
}

function toKoreanMessage(message: string): string {
  if (/invalid login credentials/i.test(message)) return '이메일 또는 비밀번호가 맞지 않아요.';
  if (/already registered/i.test(message)) return '이미 가입된 이메일이에요. 로그인해 주세요.';
  if (/network|fetch/i.test(message))
    return '네트워크에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.';
  return '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.';
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: 24, paddingTop: 96, gap: 12, backgroundColor: '#fff' },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 12, color: '#111827' },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  error: { color: '#b91c1c', fontSize: 14 },
  button: {
    marginTop: 8,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: '#111827',
  },
  buttonDisabled: { backgroundColor: '#9ca3af' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  link: { marginTop: 8, textAlign: 'center', color: '#374151', fontSize: 15 },
});
