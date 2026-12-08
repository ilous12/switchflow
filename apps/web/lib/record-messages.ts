const kstTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Seoul',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/** 서버 시각을 KST 시:분:초로. 기기 시간대와 무관하다. */
export function formatServerTime(iso: string): string {
  return kstTime.format(new Date(iso));
}

const MESSAGES: Record<string, string> = {
  NOT_PLANNED_DAY: '오늘은 이 미션을 하기로 한 날이 아니에요.',
  OUT_OF_SLOT: '지금은 체크할 수 있는 구간이 아니에요.',
  ACCOUNT_SUSPENDED: '계정이 정지되어 기록할 수 없어요.',
  INVALID_VALUE: '기록할 수 없는 값이에요.',
  MISSION_NOT_FOUND: '미션을 찾을 수 없어요. 화면을 새로고침해 주세요.',
  UNAUTHENTICATED: '로그인이 필요해요. 앱을 다시 열어 주세요.',
};

export function rejectionMessage(code: string | null): string {
  return (code && MESSAGES[code]) || '등록하지 못했어요. 잠시 후 다시 시도해 주세요.';
}
