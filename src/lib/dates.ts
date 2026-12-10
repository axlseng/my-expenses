/**
 * Date helpers. All accounting uses the Singapore calendar (Asia/Singapore),
 * regardless of where the phone currently is.
 *
 * - A "DateOnly" is a 'YYYY-MM-DD' string for the purchase day (no time, no time zone).
 * - A "YearMonth" is 'YYYY-MM'.
 * - A timestamp is epoch milliseconds (when something was logged).
 */
import { now } from './clock';

export const APP_TIME_ZONE = 'Asia/Singapore';

export type DateOnly = string; // YYYY-MM-DD
export type YearMonth = string; // YYYY-MM

const partsFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

interface LocalParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number; // 0-23
  minute: number;
}

/** Breaks a timestamp into Singapore wall-clock parts. */
export function localParts(ts: number): LocalParts {
  const out: Record<string, number> = {};
  for (const p of partsFormatter.formatToParts(new Date(ts))) {
    if (p.type !== 'literal') out[p.type] = Number(p.value);
  }
  return {
    year: out.year!,
    month: out.month!,
    day: out.day!,
    hour: out.hour! % 24,
    minute: out.minute!,
  };
}

const pad2 = (n: number) => String(n).padStart(2, '0');

export function makeDate(year: number, month: number, day: number): DateOnly {
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`;
}

/** Singapore calendar date of a timestamp. */
export function dateOfTimestamp(ts: number): DateOnly {
  const p = localParts(ts);
  return makeDate(p.year, p.month, p.day);
}

/** Today's date in Singapore. */
export function today(): DateOnly {
  return dateOfTimestamp(now());
}

export function currentYearMonth(): YearMonth {
  return today().slice(0, 7);
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const YM_RE = /^(\d{4})-(\d{2})$/;

export function isValidDate(d: unknown): d is DateOnly {
  if (typeof d !== 'string') return false;
  const m = DATE_RE.exec(d);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const day = Number(m[3]);
  return y >= 1900 && y <= 9999 && mo >= 1 && mo <= 12 && day >= 1 && day <= daysInMonth(y, mo);
}

export function isValidYearMonth(ym: unknown): ym is YearMonth {
  if (typeof ym !== 'string') return false;
  const m = YM_RE.exec(ym);
  return !!m && Number(m[2]) >= 1 && Number(m[2]) <= 12;
}

export function parseDate(d: DateOnly): { year: number; month: number; day: number } {
  const m = DATE_RE.exec(d);
  if (!m) throw new Error(`Invalid date: ${d}`);
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}

export function parseYearMonth(ym: YearMonth): { year: number; month: number } {
  const m = YM_RE.exec(ym);
  if (!m) throw new Error(`Invalid month: ${ym}`);
  return { year: Number(m[1]), month: Number(m[2]) };
}

export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  return [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]!;
}

/** Calendar-day serial number (no time zones involved), used for day differences. */
function dayNumber(d: DateOnly): number {
  const { year, month, day } = parseDate(d);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

/** Number of calendar days from a to b (b - a). */
export function diffDays(a: DateOnly, b: DateOnly): number {
  return dayNumber(b) - dayNumber(a);
}

export function addDays(d: DateOnly, n: number): DateOnly {
  const dt = new Date((dayNumber(d) + n) * 86_400_000);
  return makeDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function yearMonthOf(d: DateOnly): YearMonth {
  return d.slice(0, 7);
}

export function addMonths(ym: YearMonth, n: number): YearMonth {
  const { year, month } = parseYearMonth(ym);
  const idx = year * 12 + (month - 1) + n;
  return `${String(Math.floor(idx / 12)).padStart(4, '0')}-${pad2((idx % 12) + 1)}`;
}

/** Months from a to b (b - a). */
export function diffMonths(a: YearMonth, b: YearMonth): number {
  const pa = parseYearMonth(a);
  const pb = parseYearMonth(b);
  return pb.year * 12 + pb.month - (pa.year * 12 + pa.month);
}

export function firstDayOfMonth(ym: YearMonth): DateOnly {
  return `${ym}-01`;
}

export function lastDayOfMonth(ym: YearMonth): DateOnly {
  const { year, month } = parseYearMonth(ym);
  return makeDate(year, month, daysInMonth(year, month));
}

const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function monthName(month: number): string {
  return MONTHS_LONG[month - 1]!;
}
export function monthShort(month: number): string {
  return MONTHS_SHORT[month - 1]!;
}

/** "December 2026" */
export function formatYearMonth(ym: YearMonth): string {
  const { year, month } = parseYearMonth(ym);
  return `${monthName(month)} ${year}`;
}

/** "Dec 2026" */
export function formatYearMonthShort(ym: YearMonth): string {
  const { year, month } = parseYearMonth(ym);
  return `${monthShort(month)} ${year}`;
}

export function weekdayOf(d: DateOnly): string {
  // 1970-01-01 (day 0) was a Thursday (index 4).
  const idx = (((dayNumber(d) + 4) % 7) + 7) % 7;
  return WEEKDAYS[idx]!;
}

/** "DD/MM/YYYY" */
export function formatDDMMYYYY(d: DateOnly): string {
  const { year, month, day } = parseDate(d);
  return `${pad2(day)}/${pad2(month)}/${year}`;
}

/** 12-hour clock, e.g. "1:24 PM". */
export function formatTime12(ts: number): string {
  const { hour, minute } = localParts(ts);
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${pad2(minute)} ${hour < 12 ? 'AM' : 'PM'}`;
}

/**
 * Rolling seven-day label for a logging timestamp:
 * Today / Yesterday / weekday name (2-6 days ago) / DD/MM/YYYY (7+ days ago or future), then the time.
 */
export function formatRelativeTimestamp(ts: number, todayDate: DateOnly = today()): string {
  const d = dateOfTimestamp(ts);
  const ago = diffDays(d, todayDate);
  let label: string;
  if (ago === 0) label = 'Today';
  else if (ago === 1) label = 'Yesterday';
  else if (ago >= 2 && ago <= 6) label = weekdayOf(d);
  else label = formatDDMMYYYY(d);
  return `${label}, ${formatTime12(ts)}`;
}

/**
 * Group heading for a purchase day, e.g. "Today, 9 December", "Monday, 7 December",
 * with the year added when it is not the current year.
 */
export function formatDayHeading(d: DateOnly, todayDate: DateOnly = today()): string {
  const { year, month, day } = parseDate(d);
  const ago = diffDays(d, todayDate);
  const friendly = ago === 0 ? 'Today' : ago === 1 ? 'Yesterday' : weekdayOf(d);
  const yearPart = year !== parseDate(todayDate).year ? ` ${year}` : '';
  return `${friendly}, ${day} ${monthName(month)}${yearPart}`;
}

/** Label for a date picker value: "Today", "Yesterday" or "Mon, 7 Dec 2026". */
export function formatPickerDate(d: DateOnly, todayDate: DateOnly = today()): string {
  const ago = diffDays(d, todayDate);
  if (ago === 0) return 'Today';
  if (ago === 1) return 'Yesterday';
  const { year, month, day } = parseDate(d);
  return `${weekdayOf(d).slice(0, 3)}, ${day} ${monthShort(month)} ${year}`;
}

/** 'HH:MM' (24h) of a timestamp in Singapore time. */
export function timeOfTimestamp(ts: number): string {
  const { hour, minute } = localParts(ts);
  return `${pad2(hour)}:${pad2(minute)}`;
}

export function isValidTime(t: unknown): t is string {
  if (typeof t !== 'string') return false;
  const m = /^(\d{2}):(\d{2})$/.exec(t);
  return !!m && Number(m[1]) <= 23 && Number(m[2]) <= 59;
}

/** "1:24 PM" from 'HH:MM'. */
export function formatTimeOfDay(t: string): string {
  const [h, m] = t.split(':').map(Number) as [number, number];
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad2(m)} ${h < 12 ? 'AM' : 'PM'}`;
}

/** Rolling seven-day label for a calendar date: Today / Yesterday / weekday / DD/MM/YYYY. */
export function relativeDayLabel(d: DateOnly, todayDate: DateOnly = today()): string {
  const ago = diffDays(d, todayDate);
  if (ago === 0) return 'Today';
  if (ago === 1) return 'Yesterday';
  if (ago >= 2 && ago <= 6) return weekdayOf(d);
  return formatDDMMYYYY(d);
}

/** "Yesterday, 8:42 PM" for a purchase date and optional 'HH:MM' time. */
export function formatPurchaseDateTime(d: DateOnly, time: string | null | undefined, todayDate: DateOnly = today()): string {
  const label = relativeDayLabel(d, todayDate);
  return time && isValidTime(time) ? `${label}, ${formatTimeOfDay(time)}` : label;
}
