/**
 * Hamster scenes (Charlotte's design, 12 Dec). Millie and Penny each sit at a toy; every time the
 * app is opened they move to new random toys. They never share a toy, and they are always at
 * some toy so she can go and find them. Switching tabs never moves them.
 * Home has the shelf (wheel, coin, hideout); Expenses has the cage corner (sand bath, coco peat
 * jar, water bowl); Log has the foraging corner (forage plants, food bowl, cork bark).
 * Settings toys get added to TOYS later.
 */
import { createStore, useStore } from '../ui/store';

export type HamsterId = 'millie' | 'penny';
export type Tab = 'home' | 'expenses' | 'log' | 'settings';
export interface Toy {
  id: string;
  tab: Tab;
}
export const HAMSTERS: HamsterId[] = ['millie', 'penny'];
export const TOYS: Toy[] = [
  { id: 'home-wheel', tab: 'home' },
  { id: 'home-coin', tab: 'home' },
  { id: 'home-hideout', tab: 'home' },
  { id: 'exp-bath', tab: 'expenses' },
  { id: 'exp-jar', tab: 'expenses' },
  { id: 'exp-bowl', tab: 'expenses' },
  { id: 'log-plants', tab: 'log' },
  { id: 'log-bowl', tab: 'log' },
  { id: 'log-cork', tab: 'log' },
];
export type Placement = Record<HamsterId, string>;

/** Picks a different random toy for each hamster. */
export function shuffle(rand: () => number = Math.random, toys: Toy[] = TOYS): Placement {
  const pool = toys.map((t) => t.id);
  const out = {} as Placement;
  for (const h of HAMSTERS) {
    const i = Math.min(pool.length - 1, Math.floor(rand() * pool.length));
    out[h] = pool[i]!;
    pool.splice(i, 1);
  }
  return out;
}

const store = createStore<Placement>(shuffle());
export function usePlacement(): Placement {
  return useStore(store);
}
export function reshuffle(): void {
  store.set(shuffle());
}

/** Coming back to the app counts as opening it again (a glance of under 5 s doesn't). */
export const RESUME_AFTER_MS = 5000;
let hiddenAt: number | null = null;
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') hiddenAt = Date.now();
    else if (hiddenAt !== null) {
      if (Date.now() - hiddenAt >= RESUME_AFTER_MS) reshuffle();
      hiddenAt = null;
    }
  });
}

/** For automated checks and screenshots only. */
export function setPlacement(p: Placement): void {
  store.set(p);
}
if (typeof window !== 'undefined') (window as unknown as { __scene?: unknown }).__scene = { set: setPlacement, reshuffle, get: () => store.get() };
