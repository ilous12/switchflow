/**
 * Remembers only the expiry (not the token) of the last applied session, so a
 * repeated session.set cannot trigger another cookie write + refresh.
 */
export function createSessionDedupe() {
  let lastExpiresAt: number | null = null;
  return {
    shouldApply: (expiresAt: number) => expiresAt !== lastExpiresAt,
    applied: (expiresAt: number) => {
      lastExpiresAt = expiresAt;
    },
    cleared: () => {
      lastExpiresAt = null;
    },
  };
}
