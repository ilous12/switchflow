/** KST(UTC+9) 달력 날짜. 'YYYY-MM-DD'. 한국은 서머타임이 없어 오프셋이 고정이다. */
export type KstDate = string & { readonly __brand: 'KstDate' };

/** 1=월 … 7=일 */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** 문자열을 검증해 KstDate로 만든다. 형식이 틀리거나 없는 날짜면 RangeError. */
export function kstDate(value: string): KstDate {
  const m = DATE_RE.exec(value);
  if (m) {
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const t = new Date(Date.UTC(y, mo - 1, d));
    if (t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d) {
      return value as KstDate;
    }
  }
  throw new RangeError(`Invalid KST date: ${JSON.stringify(value)}`);
}

/** 시각이 속한 KST 날짜. 판정에는 서버 시각만 넘긴다. */
export function toKstDate(instant: Date): KstDate {
  return new Date(instant.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10) as KstDate;
}

/** KST 자정부터 지난 분(0–1439). */
export function kstMinuteOfDay(instant: Date): number {
  const shifted = new Date(instant.getTime() + KST_OFFSET_MS);
  return shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
}

function toUtcMidnight(date: KstDate): number {
  return Date.parse(`${date}T00:00:00Z`);
}

export function kstWeekday(date: KstDate): Weekday {
  const sundayZero = new Date(toUtcMidnight(date)).getUTCDay();
  return (sundayZero === 0 ? 7 : sundayZero) as Weekday;
}

export function addDays(date: KstDate, days: number): KstDate {
  return new Date(toUtcMidnight(date) + days * DAY_MS).toISOString().slice(0, 10) as KstDate;
}
