import { describe, expect, it } from 'vitest';
import {
  isSameOrigin,
  parseSessionBody,
  sessionCookie,
  SESSION_COOKIE,
  shouldUseSecureCookie,
} from './session-cookie';

describe('sessionCookie', () => {
  const now = new Date('2026-12-07T00:00:00Z');

  it('is httpOnly, strict, and expires with the access token', () => {
    const expiresAt = now.getTime() / 1000 + 3600;
    expect(sessionCookie('tok', expiresAt, now, true)).toEqual({
      name: SESSION_COOKIE,
      value: 'tok',
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
      maxAge: 3600,
    });
  });

  it('never sets a negative max-age for an already expired token', () => {
    expect(sessionCookie('tok', now.getTime() / 1000 - 10, now, false).maxAge).toBe(0);
  });
});

describe('isSameOrigin', () => {
  it.each([
    ['http://localhost:3000', 'localhost:3000', true],
    ['https://web.switchflow.app', 'web.switchflow.app', true],
    ['https://evil.test', 'web.switchflow.app', false],
    [null, 'web.switchflow.app', false],
    ['not a url', 'web.switchflow.app', false],
    ['https://web.switchflow.app', null, false],
  ])('%s vs host %s -> %s', (origin, host, expected) => {
    expect(isSameOrigin(origin, host)).toBe(expected);
  });
});

describe('parseSessionBody', () => {
  it('accepts a token and expiry', () => {
    expect(parseSessionBody({ accessToken: 'a.b.c', expiresAt: 1765100000 })).toEqual({
      accessToken: 'a.b.c',
      expiresAt: 1765100000,
    });
  });
  it.each([{}, { accessToken: '', expiresAt: 1 }, { accessToken: 'a', expiresAt: 'x' }, null])(
    'rejects %j',
    (body) => {
      expect(parseSessionBody(body)).toBeNull();
    },
  );
});

describe('shouldUseSecureCookie', () => {
  it.each([
    ['localhost:3000', false],
    ['127.0.0.1:3100', false],
    ['[::1]:3000', false],
    ['web.switchflow.app', true],
    ['localhost.evil.test', true],
    [null, true],
  ])('%s -> %s', (host, secure) => {
    expect(shouldUseSecureCookie(host)).toBe(secure);
  });
});
