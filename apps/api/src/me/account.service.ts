import { Injectable } from '@nestjs/common';
import { SupabaseAdmin } from '../supabase/supabase-admin.js';

@Injectable()
export class AccountService {
  constructor(private readonly supabase: SupabaseAdmin) {}

  /**
   * 계정 삭제. auth 사용자를 지우면 모든 사용자 데이터가 FK cascade로 함께 지워진다
   * (append-only 기록도 이 경로로만 지워진다 — supabase/migrations core 참고).
   */
  async deleteAccount(userId: string): Promise<void> {
    const { error } = await this.supabase.client.auth.admin.deleteUser(userId);
    if (error) throw error;
  }
}
