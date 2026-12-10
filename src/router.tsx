/**
 * Tiny hash router. URLs look like ".../#/expenses?month=2026-12".
 * Hash URLs always load index.html, so reloading any screen works on static hosting.
 */
import { useSyncExternalStore } from 'react';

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
function subscribe(l: () => void) {
  listeners.add(l);
  if (listeners.size === 1) {
    window.addEventListener('popstate', emit);
    window.addEventListener('hashchange', emit);
  }
  return () => {
    listeners.delete(l);
    if (listeners.size === 0) {
      window.removeEventListener('popstate', emit);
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

export function navigate(to: string, opts: { replace?: boolean; state?: unknown; force?: boolean } = {}): boolean {
  if (!opts.force && !allowed()) return false;
  const current = (window.history.state ?? {}) as { depth?: number };
  const depth = (current.depth ?? 0) + (opts.replace ? 0 : 1);
  const entry = { appState: opts.state, depth };
  const url = `#${to.startsWith('/') ? to : `/${to}`}`;
  if (opts.replace) window.history.replaceState(entry, '', url);
  else window.history.pushState(entry, '', url);
  emit();
  return true;
}

/** Goes back if there is in-app history, otherwise to the fallback path. */
export function goBack(fallback = '/'): void {
  if (!allowed()) return;
  const hs = (window.history.state ?? {}) as { depth?: number };
  if ((hs.depth ?? 0) > 0) window.history.back();
  else navigate(fallback, { replace: true, force: true });
}

export function Link(props: {
  to: string;
  children: React.ReactNode;
  className?: string;
  'aria-current'?: 'page' | undefined;
  'aria-label'?: string;
  replace?: boolean;
  state?: unknown;
}) {
  const { to, replace, state, ...rest } = props;
  return (
    <a
      href={`#${to}`}
      {...rest}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        navigate(to, { replace, state });
      }}
    />
  );
}
