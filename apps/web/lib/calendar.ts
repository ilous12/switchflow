/** 월요일부터 시작하는 7칸 주들로 나눈다. 빈 칸은 null. */
export function calendarWeeks<T extends { weekday: number }>(days: T[]): Array<Array<T | null>> {
  const cells: Array<T | null> = [
    ...Array<null>(days[0] ? days[0].weekday - 1 : 0).fill(null),
    ...days,
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: Array<Array<T | null>> = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** 'YYYY-MM'을 n달 옮긴다. */
export function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y!, m! - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}
