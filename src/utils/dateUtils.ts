/**
 * Local-timezone calendar date utilities so attendance dates always match
 * the user's real device calendar without UTC off-by-one shifts.
 */

export function formatLocalDateStr(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getLocalTodayDateStr(): string {
  return formatLocalDateStr(new Date());
}

export function parseLocalDateStr(dateStr: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return new Date();
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return new Date(year, month, day);
}

export function shiftIsoDate(dateStr: string, offsetDays: number): string {
  const d = parseLocalDateStr(dateStr);
  d.setDate(d.getDate() + offsetDays);
  return formatLocalDateStr(d);
}

export function isSundayDate(dateStr: string): boolean {
  return parseLocalDateStr(dateStr).getDay() === 0;
}

export function formatAttendanceDateLabel(dateStr: string, todayStr: string = getLocalTodayDateStr()): string {
  const target = parseLocalDateStr(dateStr);
  const formatted = target.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  if (dateStr === todayStr) return `Today: ${formatted}`;
  if (dateStr === shiftIsoDate(todayStr, -1)) return `Yesterday: ${formatted}`;
  if (dateStr === shiftIsoDate(todayStr, 1)) return `Tomorrow: ${formatted}`;
  return formatted;
}
