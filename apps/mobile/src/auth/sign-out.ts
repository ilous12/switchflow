import { supabase } from './supabase';

/**
 * 서버 세션까지 끊는다. 계정 삭제 직후처럼 서버에 세션이 이미 없으면
 * 실패하므로, 그때는 기기의 세션만 지운다.
 */
export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) await supabase.auth.signOut({ scope: 'local' });
}
