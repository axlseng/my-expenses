/**
 * Single source of "now" for the whole app.
 * Tests replace it with a fixed time so date rules can be checked deterministically.
 */
let nowFn = () => Date.now();
export function now() {
    return nowFn();
}
/** Test helper: freeze or override the clock. Pass undefined to restore the real clock. */
export function setClock(fn) {
    nowFn = fn ?? (() => Date.now());
}
