import { describe, expect, it } from 'vitest';
import { formatServerTime, rejectionMessage } from './record-messages';

describe('formatServerTime', () => {
  it('shows server time in KST regardless of device zone', () => {
    expect(formatServerTime('2026-12-07T14:59:59.000Z')).toBe('23:59:59');
    expect(formatServerTime('2026-12-07T15:00:00.000Z')).toBe('00:00:00');
  });
});

describe('rejectionMessage', () => {
  it.each([
    'NOT_PLANNED_DAY',
    'OUT_OF_SLOT',
    'ACCOUNT_SUSPENDED',
    'INVALID_VALUE',
    'MISSION_NOT_FOUND',
    'UNAUTHENTICATED',
  ])('has a Korean message for %s', (code) => {
    expect(rejectionMessage(code)).toMatch(/[가-힣]/);
  });

  it('falls back for unknown codes', () => {
    expect(rejectionMessage('SOMETHING_NEW')).toBe(
      '등록하지 못했어요. 잠시 후 다시 시도해 주세요.',
    );
    expect(rejectionMessage(null)).toBe('등록하지 못했어요. 잠시 후 다시 시도해 주세요.');
  });
});
