/**
 * Hamster scenes (Charlotte's design, 12 Dec). Millie and Penny each sit at a toy; every time the
 * app is opened they move to new random toys. They never share a toy, and they are always at
 * some toy so she can go and find them. Switching tabs never moves them.
 * Only the Home tab has toys so far; the other tabs' toys get added to TOYS later.
 */
import { createStore, useStore } from '../ui/store';
export const HAMSTERS = ['millie', 'penny'];
export const TOYS = [
    { id: 'home-wheel', tab: 'home' },
    { id: 'home-coin', tab: 'home' },
    { id: 'home-hideout', tab: 'home' },
];
/** Picks a different random toy for each hamster. */
export function shuffle(rand = Math.random, toys = TOYS) {
    const pool = toys.map((t) => t.id);
    const out = {};
    for (const h of HAMSTERS) {
        const i = Math.min(pool.length - 1, Math.floor(rand() * pool.length));
        out[h] = pool[i];
        pool.splice(i, 1);
    }
    return out;
}
const store = createStore(shuffle());
export function usePlacement() {
    return useStore(store);
}
export function reshuffle() {
    store.set(shuffle());
}
/** Coming back to the app counts as opening it again (a glance of under 5 s doesn't). */
export const RESUME_AFTER_MS = 5000;
let hiddenAt = null;
if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden')
            hiddenAt = Date.now();
        else if (hiddenAt !== null) {
            if (Date.now() - hiddenAt >= RESUME_AFTER_MS)
                reshuffle();
            hiddenAt = null;
        }
    });
}
/** For automated checks and screenshots only. */
export function setPlacement(p) {
    store.set(p);
}
if (typeof window !== 'undefined')
    window.__scene = { set: setPlacement, reshuffle };
