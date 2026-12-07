import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/** service-role(secret) 키를 쓰는 서버 전용 클라이언트. 클라이언트 앱에 절대 두지 않는다. */
export abstract class SupabaseAdmin {
  abstract readonly client: SupabaseClient;
}

export class SupabaseAdminClient extends SupabaseAdmin {
  readonly client: SupabaseClient;
  constructor(url: string, secretKey: string) {
    super();
    this.client = createClient(url, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
}
