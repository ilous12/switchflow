import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';

export interface AuthUser {
  id: string;
  /** Supabase authenticator assurance level: 'aal1' | 'aal2'. */
  aal: string;
  email: string | null;
}

/** Supabase access token(JWT)을 검증한다. 실패하면 throw. */
export abstract class JwtVerifier {
  abstract verify(token: string): Promise<AuthUser>;
}

export class JoseJwtVerifier extends JwtVerifier {
  constructor(
    private readonly keys: JWTVerifyGetKey,
    private readonly issuer: string,
  ) {
    super();
  }

  static forSupabase(supabaseUrl: string): JoseJwtVerifier {
    const issuer = `${supabaseUrl.replace(/\/$/, '')}/auth/v1`;
    return new JoseJwtVerifier(
      createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`)),
      issuer,
    );
  }

  async verify(token: string): Promise<AuthUser> {
    const { payload } = await jwtVerify(token, this.keys, {
      issuer: this.issuer,
      audience: 'authenticated',
    });
    if (typeof payload.sub !== 'string') throw new Error('token has no subject');
    return {
      id: payload.sub,
      aal: typeof payload['aal'] === 'string' ? payload['aal'] : 'aal1',
      email: typeof payload['email'] === 'string' ? payload['email'] : null,
    };
  }
}
