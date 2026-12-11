import { afterEach, describe, expect, it } from 'vitest';
import { setClock } from '../src/lib/clock';
import { addDays, addMonths, dateOfTimestamp, daysInMonth, diffDays, formatDayHeading, formatPurchaseDateTime, formatRelativeTimestamp, formatTime12, isValidDate, today, weekdayOf, } from '../src/lib/dates';
/** Builds a timestamp from a Singapore wall-clock time (UTC+8, no daylight saving). */
const sg = (y, mo, d, h = 12, mi = 0) => Date.UTC(y, mo - 1, d, h - 8, mi);
afterEach(() => setClock(undefined));
describe('Singapore calendar', () => {
    it('uses Singapore date, not UTC, near midnight', () => {
        // 00:30 on 1 Jan 2027 in Singapore is still 31 Dec 2026 in UTC.
        expect(dateOfTimestamp(sg(2027, 1, 1, 0, 30))).toBe('2027-01-01');
        // 23:59 on 31 Dec 2026 in Singapore.
        expect(dateOfTimestamp(sg(2026, 12, 31, 23, 59))).toBe('2026-12-31');
    });
    it('today() follows the injected clock', () => {
        setClock(() => sg(2026, 12, 13, 9, 0));
        expect(today()).toBe('2026-12-13');
    });
    it('handles leap years and month lengths', () => {
        expect(daysInMonth(2028, 2)).toBe(29);
        expect(daysInMonth(2027, 2)).toBe(28);
        expect(daysInMonth(2100, 2)).toBe(28);
        expect(daysInMonth(2000, 2)).toBe(29);
        expect(isValidDate('2027-02-29')).toBe(false);
        expect(isValidDate('2028-02-29')).toBe(true);
        expect(isValidDate('2026-13-01')).toBe(false);
    });
    it('adds days and months across boundaries', () => {
        expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
        expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
        expect(addMonths('2026-12', 1)).toBe('2027-01');
        expect(addMonths('2026-01', -1)).toBe('2025-12');
        expect(addMonths('2026-12', -12)).toBe('2025-12');
        expect(diffDays('2026-12-06', '2026-12-13')).toBe(7);
    });
    it('knows weekdays', () => {
        expect(weekdayOf('2026-12-13')).toBe('Sunday');
        expect(weekdayOf('2026-12-07')).toBe('Monday');
        expect(weekdayOf('2028-02-29')).toBe('Tuesday');
    });
});
describe('rolling seven-day labels (spec test C)', () => {
    it('Sunday 13 Dec 2026: offsets 0..7', () => {
        setClock(() => sg(2026, 12, 13, 15, 0));
        const labels = [0, 1, 2, 3, 4, 5, 6, 7].map((ago) => formatRelativeTimestamp(sg(2026, 12, 13 - ago, 13, 24)).split(',')[0]);
        expect(labels).toEqual([
            'Today',
            'Yesterday',
            'Friday',
            'Thursday',
            'Wednesday',
            'Tuesday',
            'Monday',
            '06/12/2026',
        ]);
    });
    it('formats 12-hour times correctly', () => {
        expect(formatTime12(sg(2026, 12, 13, 0, 5))).toBe('12:05 AM');
        expect(formatTime12(sg(2026, 12, 13, 12, 0))).toBe('12:00 PM');
        expect(formatTime12(sg(2026, 12, 13, 13, 24))).toBe('1:24 PM');
        expect(formatTime12(sg(2026, 12, 13, 21, 15))).toBe('9:15 PM');
    });
    it('works across a year boundary and right after midnight', () => {
        setClock(() => sg(2027, 1, 1, 0, 1));
        expect(formatRelativeTimestamp(sg(2026, 12, 31, 23, 59))).toBe('Yesterday, 11:59 PM');
        expect(formatRelativeTimestamp(sg(2027, 1, 1, 0, 0))).toBe('Today, 12:00 AM');
        expect(formatRelativeTimestamp(sg(2026, 12, 25, 10, 0))).toBe('25/12/2026, 10:00 AM');
    });
    it('day headings add the year only when needed', () => {
        setClock(() => sg(2026, 12, 9, 10));
        expect(formatDayHeading('2026-12-09')).toBe('Today, 9 December');
        expect(formatDayHeading('2026-12-07')).toBe('Monday, 7 December');
        expect(formatDayHeading('2025-12-07')).toBe('Sunday, 7 December 2025');
    });
});
describe('purchase date/time label', () => {
    it('uses the purchase date, not the logging date', () => {
        setClock(() => sg(2026, 12, 13, 15, 0));
        expect(formatPurchaseDateTime('2026-12-13', '13:24')).toBe('Today, 1:24 PM');
        expect(formatPurchaseDateTime('2026-12-12', '20:42')).toBe('Yesterday, 8:42 PM');
        expect(formatPurchaseDateTime('2026-12-11', '18:30')).toBe('Friday, 6:30 PM');
        expect(formatPurchaseDateTime('2026-12-06', '00:05')).toBe('06/12/2026, 12:05 AM');
        expect(formatPurchaseDateTime('2026-12-07', null)).toBe('Monday');
    });
});
