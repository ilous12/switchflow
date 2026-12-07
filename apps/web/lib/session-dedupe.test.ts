import { describe, expect, it } from 'vitest';
import { createSessionDedupe } from './session-dedupe';

describe('createSessionDedupe', () => {
  it('applies the first session and skips an identical repeat', () => {
    const dedupe = createSessionDedupe();
    expect(dedupe.shouldApply(1000)).toBe(true);
    dedupe.applied(1000);
    expect(dedupe.shouldApply(1000)).toBe(false);
  });

  it('applies a refreshed token (new expiry)', () => {
    const dedupe = createSessionDedupe();
    dedupe.applied(1000);
    expect(dedupe.shouldApply(4600)).toBe(true);
  });

  it('applies again after the session was cleared', () => {
    const dedupe = createSessionDedupe();
    dedupe.applied(1000);
    dedupe.cleared();
    expect(dedupe.shouldApply(1000)).toBe(true);
  });
});
