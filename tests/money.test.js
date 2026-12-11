import { describe, expect, it } from 'vitest';
import { formatCents, parseAmount, sumCents } from '../src/lib/money';
describe('parseAmount', () => {
    it.each([
        ['8', 800],
        ['8.5', 850],
        ['8.50', 850],
        ['.50', 50],
        ['0.01', 1],
        ['8.', 800],
        ['1,234.50', 123450],
        ['S$39.90', 3990],
        [' 12 ', 1200],
        ['99999.99', 9999999],
        ['007.10', 710],
    ])('accepts %s as %i cents', (input, cents) => {
        expect(parseAmount(input)).toEqual({ ok: true, cents });
    });
    it.each([
        ['', 'empty'],
        ['   ', 'empty'],
        ['0', 'zero'],
        ['0.00', 'zero'],
        ['-5', 'invalid'],
        ['1e3', 'invalid'],
        ['abc', 'invalid'],
        ['8.505', 'too_many_decimals'],
        ['.', 'invalid'],
        ['1.2.3', 'invalid'],
        ['12,34', 'invalid'],
        ['100000', 'too_large'],
        ['99999999999999999999', 'too_large'],
        ['Infinity', 'invalid'],
        ['NaN', 'invalid'],
    ])('rejects %j (%s)', (input, reason) => {
        expect(parseAmount(input)).toEqual({ ok: false, reason });
    });
});
describe('formatCents', () => {
    it('formats with S$, grouping and two decimals', () => {
        expect(formatCents(0)).toBe('S$0.00');
        expect(formatCents(5)).toBe('S$0.05');
        expect(formatCents(850)).toBe('S$8.50');
        expect(formatCents(124580)).toBe('S$1,245.80');
        expect(formatCents(123456789)).toBe('S$1,234,567.89');
    });
    it('sums integer cents exactly (no floating point drift)', () => {
        // 0.1 + 0.2 style trap
        expect(formatCents(sumCents([10, 20]))).toBe('S$0.30');
        expect(sumCents([48500, 33500, 22500, 12500, 7580])).toBe(124580);
    });
});
