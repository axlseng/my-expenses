/**
 * Tiny hash router. URLs look like ".../#/expenses?month=2026-12".
 * Hash URLs always load index.html, so reloading any screen works on static hosting.
 */
import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

/**
 * How the screen change should look. 'forward' slides the new screen in from the right,
 * 'back' from the left, 'fade' cross-fades (tab switches), 'none' changes instantly.
 * 'month-forward' / 'month-back' slide only the content: the title, tabs, month arrows
 * (and on Transactions the search and filters) stay still.
 */
export type NavTransition = 'forward' | 'back' | 'fade' | 'none' | 'month-forward' | 'month-back';

type VTDocument = Document & { startViewTransition?: (cb: () => void) => unknown };

/** Scroll position of each screen in the history stack, so going back returns to the same spot. */
const scrollByDepth = new Map<number, number>();
if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
function currentDepth(): number {
  return ((window.history.state ?? {}) as { depth?: number }).depth ?? 0;
}

/** Runs a screen change inside a short View Transition when the browser supports it. */
function withTransition(kind: NavTransition, inner: () => void) {
  const change = () => {
    const before = shownDepth;
    scrollByDepth.set(before, window.scrollY);
    inner();
    const after = currentDepth();
    // A new screen starts at the top; going back restores where you were.
    if (after > before) window.scrollTo(0, 0);
    else if (after < before) window.scrollTo(0, scrollByDepth.get(after) ?? 0);
  };
  const doc = document as VTDocument;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (kind === 'none' || reduce || typeof doc.startViewTransition !== 'function' || document.visibilityState !== 'visible') {
    flushSync(change);
    return;
  }
  document.documentElement.dataset.nav = kind;
  try {
    const t = doc.startViewTransition(() => flushSync(change)) as { finished?: Promise<void> };
    t.finished?.finally(() => {
      if (document.documentElement.dataset.nav === kind) delete document.documentElement.dataset.nav;
    });
  } catch {
    flushSync(change);
  }
}

export interface Location {
  path: string;
  query: URLSearchParams;
  /** Arbitrary state attached when navigating (e.g. where to return to). */
  state: unknown;
  /** Position in this tab's navigation history (for "can go back" checks). */
  depth: number;
}

function parse(): { path: string; search: string } {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const q = raw.indexOf('?');
  return q === -1 ? { path: raw, search: '' } : { path: raw.slice(0, q), search: raw.slice(q + 1) };
}

let cached: Location | null = null;
let cachedKey = '';

function snapshot(): Location {
  const { path, search } = parse();
  const hs = (window.history.state ?? {}) as { appState?: unknown; depth?: number };
  const key = `${path}?${search}#${hs.depth ?? 0}`;
  if (!cached || key !== cachedKey || cached.state !== hs.appState) {
    cachedKey = key;
    cached = { path, query: new URLSearchParams(search), state: hs.appState, depth: hs.depth ?? 0 };
  }
  return cached;
}

const listeners = new Set<() => void>();
function emit() {
  for (const l of listeners) l();
}
let shownDepth = ((window.history.state ?? {}) as { depth?: number }).depth ?? 0;
function onPopState(e: PopStateEvent) {
  const depth = currentDepth();
  const kind: NavTransition =
    // Safari's own edge-swipe already animated the change; don't animate twice.
    (e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition ? 'none' : depth < shownDepth ? 'back' : 'forward';
  withTransition(kind, () => {
    emit();
    shownDepth = depth;
  });
}
function subscribe(l: () => void) {
  listeners.add(l);
  if (listeners.size === 1) {
    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', emit);
  }
  return () => {
    listeners.delete(l);
    if (listeners.size === 0) {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', emit);
    }
  };
}

export function useLocation(): Location {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** Guards (e.g. "discard unsaved changes?") that can veto navigation. */
type Guard = () => boolean;
const guards = new Set<Guard>();
export function addNavigationGuard(g: Guard): () => void {
  guards.add(g);
  return () => guards.delete(g);
}
function allowed(): boolean {
  for (const g of guards) if (!g()) return false;
  return true;
}

export function navigate(
  to: string,
  opts: { replace?: boolean; state?: unknown; force?: boolean; transition?: NavTransition } = {},
): boolean {
  if (!opts.force && !allowed()) return false;
  const current = (window.history.state ?? {}) as { depth?: number };
  const depth = (current.depth ?? 0) + (opts.replace ? 0 : 1);
  const entry = { appState: opts.state, depth };
  const url = `#${to.startsWith('/') ? to : `/${to}`}`;
  const kind = opts.transition ?? (opts.replace ? 'none' : 'forward');
  withTransition(kind, () => {
    if (opts.replace) window.history.replaceState(entry, '', url);
    else window.history.pushState(entry, '', url);
    shownDepth = depth;
    emit();
  });
  return true;
}

/** Goes back if there is in-app history, otherwise to the fallback path. */
export function goBack(fallback = '/'): void {
  if (!allowed()) return;
  const hs = (window.history.state ?? {}) as { depth?: number };
  if ((hs.depth ?? 0) > 0) window.history.back();
  else navigate(fallback, { replace: true, force: true, transition: 'back' });
}

export function Link(props: {
  to: string;
  children: React.ReactNode;
  className?: string;
  'aria-current'?: 'page' | undefined;
  'aria-label'?: string;
  replace?: boolean;
  state?: unknown;
  transition?: NavTransition;
}) {
  const { to, replace, state, transition, ...rest } = props;
  return (
    <a
      href={`#${to}`}
      {...rest}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        navigate(to, { replace, state, transition });
      }}
    />
  );
}
