import { describe, expect, it } from 'vitest';
import { toSessionMessage } from './session-message';

describe('toSessionMessage', () => {
  it('sends only the access token and its expiry', () => {
    expect(
      toSessionMessage({ access_token: 'a.b.c', refresh_token: 'secret', expires_at: 1765100000 }),
    ).toEqual({ type: 'session.set', accessToken: 'a.b.c', expiresAt: 1765100000 });
  });

  it('clears the web session when signed out', () => {
    expect(toSessionMessage(null)).toEqual({ type: 'session.clear' });
  });

  it('clears when the session has no expiry (cannot bound the cookie)', () => {
    expect(toSessionMessage({ access_token: 'a', refresh_token: 'r' })).toEqual({
      type: 'session.clear',
    });
  });
});
