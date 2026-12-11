import { isValidYearMonth, yearMonthOf } from '../lib/dates';
/** Reads ?month=YYYY-MM, defaulting to the current month and never going past it. */
export function monthFromQuery(query, today) {
    const current = yearMonthOf(today);
    const m = query.get('month');
    return m && isValidYearMonth(m) && m <= current ? m : current;
}
/** Current hash path + query, used as the "come back here" address for Edit. */
export function currentAddress() {
    return window.location.hash.replace(/^#/, '') || '/';
}
