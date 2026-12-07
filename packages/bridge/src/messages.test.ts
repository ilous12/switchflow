import { describe, expect, it } from 'vitest';
import { parseNativeToWeb, parseWebToNative, serialize } from './messages.js';

describe('native -> web', () => {
  it('parses session.set', () => {
    const msg = {
      type: 'session.set',
      accessToken: 'a.b.c',
      expiresAt: 1765100000,
    };
    expect(parseNativeToWeb(serialize(msg))).toEqual(msg);
  });

  it('does not carry a refresh token to the web', () => {
    const parsed = parseNativeToWeb(
      serialize({ type: 'session.set', accessToken: 'a.b.c', refreshToken: 'r', expiresAt: 1 }),
    );
    expect(parsed).not.toHaveProperty('refreshToken');
  });

  it('parses session.clear and app.foreground', () => {
    expect(parseNativeToWeb(serialize({ type: 'session.clear' }))).toEqual({
      type: 'session.clear',
    });
    expect(parseNativeToWeb(serialize({ type: 'app.foreground' }))).toEqual({
      type: 'app.foreground',
    });
  });

  it('parses health.sync.result', () => {
    const ok = { type: 'health.sync.result', requestId: 'x', ok: true, steps: 10234 };
    const denied = {
      type: 'health.sync.result',
      requestId: 'x',
      ok: false,
      reason: 'permission_denied',
    };
    expect(parseNativeToWeb(serialize(ok))).toEqual(ok);
    expect(parseNativeToWeb(serialize(denied))).toEqual(denied);
  });

  it.each([
    ['not json', '{'],
    ['unknown type', serialize({ type: 'evil.run' })],
    ['missing field', serialize({ type: 'session.set', accessToken: 'a' })],
    ['wrong direction', serialize({ type: 'push.permission.request' })],
    [
      'negative steps',
      serialize({ type: 'health.sync.result', requestId: 'x', ok: true, steps: -1 }),
    ],
  ])('rejects %s', (_, raw) => {
    expect(parseNativeToWeb(raw)).toBeNull();
  });
});

describe('web -> native', () => {
  it('parses requests', () => {
    expect(parseWebToNative(serialize({ type: 'health.sync.request', requestId: 'r1' }))).toEqual({
      type: 'health.sync.request',
      requestId: 'r1',
    });
    expect(parseWebToNative(serialize({ type: 'push.permission.request' }))).toEqual({
      type: 'push.permission.request',
    });
    expect(parseWebToNative(serialize({ type: 'auth.logout' }))).toEqual({ type: 'auth.logout' });
    expect(parseWebToNative(serialize({ type: 'session.request' }))).toEqual({
      type: 'session.request',
    });
  });

  it('rejects native-only messages', () => {
    expect(parseWebToNative(serialize({ type: 'session.clear' }))).toBeNull();
  });
});
