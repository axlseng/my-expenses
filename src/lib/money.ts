/**
 * Money helpers. All amounts are stored and summed as whole cents (integers),
 * never as floating point dollars.
 */

/** Largest single amount accepted: S$99,999.99 (catches typos with extra zeros). */
export const MAX_AMOUNT_CENTS = 9_999_999;

export type ParseResult =
  | { ok: true; cents: number }
  | { ok: false; reason: 'empty' | 'invalid' | 'zero' | 'too_many_decimals' | 'too_large' };

/**
 * Parses what the user typed into the amount box.
 * Accepts: "8", "8.5", "8.50", ".50", "8.", "1,234.50", "S$8.50", " 8.50 ".
 * Rejects: negatives, scientific notation, letters, more than 2 decimals, zero, too large.
 * Never rounds away extra precision silently.
 */
export function parseAmount(input: string): ParseResult {
  let s = input.trim();
  if (s === '') return { ok: false, reason: 'empty' };
  s = s.replace(/^S\$\s*/i, '').replace(/^\$\s*/, '');
  // Allow grouping commas only in valid positions (1,234 or 12,345,678).
  if (s.includes(',')) {
    if (!/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(s)) return { ok: false, reason: 'invalid' };
    s = s.replace(/,/g, '');
  }
  const m = /^(\d*)(?:\.(\d*))?$/.exec(s);
  if (!m) return { ok: false, reason: 'invalid' };
  const whole = m[1] ?? '';
  const frac = m[2] ?? '';
  if (whole === '' && frac === '') return { ok: false, reason: 'invalid' };
  if (frac.length > 2) return { ok: false, reason: 'too_many_decimals' };
  const wholeTrimmed = whole.replace(/^0+(?=\d)/, '');
  if (wholeTrimmed.length > 7) return { ok: false, reason: 'too_large' };
  const cents = Number(wholeTrimmed || '0') * 100 + Number(frac.padEnd(2, '0') || '0');
  if (!Number.isSafeInteger(cents)) return { ok: false, reason: 'too_large' };
  if (cents === 0) return { ok: false, reason: 'zero' };
  if (cents > MAX_AMOUNT_CENTS) return { ok: false, reason: 'too_large' };
  return { ok: true, cents };
}

export function parseErrorMessage(reason: Exclude<ParseResult, { ok: true }>['reason']): string {
  switch (reason) {
    case 'empty':
      return 'Enter an amount';
    case 'zero':
      return 'Amount must be more than S$0.00';
    case 'too_many_decimals':
      return 'Use at most 2 decimal places';
    case 'too_large':
      return 'Amount is too large (max S$99,999.99)';
    default:
      return 'Enter a valid amount, e.g. 8.50';
  }
}

/** Formats cents as "S$1,245.80". Negative values (never stored) show as "-S$1.00". */
export function formatCents(cents: number): string {
  if (!Number.isSafeInteger(cents)) throw new Error(`Invalid cents value: ${cents}`);
  const neg = cents < 0;
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100);
  const rem = abs % 100;
  const grouped = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${neg ? '-' : ''}S$${grouped}.${String(rem).padStart(2, '0')}`;
}

/** Plain "1245.80" (no symbol, no grouping) for CSV and search matching. */
export function centsToPlain(cents: number): string {
  const abs = Math.abs(cents);
  return `${cents < 0 ? '-' : ''}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

/** Sum a list of cents safely. */
export function sumCents(values: Iterable<number>): number {
  let total = 0;
  for (const v of values) total += v;
  if (!Number.isSafeInteger(total)) throw new Error('Total exceeds safe range');
  return total;
}
