import { describe, expect, it } from 'vitest';
import { classifyDbError } from '../src/db/open';
describe('database error classification (never treated as empty data)', () => {
    it.each([
        [{ name: 'VersionError' }, 'newer_version'],
        [{ name: 'OpenFailedError', inner: { name: 'VersionError' } }, 'newer_version'],
        [{ name: 'BlockedError' }, 'blocked'],
        [{ name: 'QuotaExceededError' }, 'quota'],
        [{ name: 'OpenFailedError', inner: { name: 'QuotaExceededError' } }, 'quota'],
        [{ name: 'MissingAPIError' }, 'unavailable'],
        [{ name: 'Weird' }, 'unknown'],
    ])('%j -> %s', (err, kind) => {
        const r = classifyDbError(err);
        expect(r.kind).toBe(kind);
        expect(r.message).not.toMatch(/reset|erase/i);
    });
});
