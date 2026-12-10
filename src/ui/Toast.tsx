/** Transient message at the bottom (e.g. "Expense saved · Undo"). */
import { useEffect } from 'react';
import { createStore, useStore } from './store';

interface ToastData {
  id: number;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  durationMs: number;
  tone?: 'normal' | 'error';
}

const store = createStore<ToastData | null>(null);
let seq = 0;

export function showToast(t: Omit<ToastData, 'id' | 'durationMs'> & { durationMs?: number }): void {
  store.set({ durationMs: 6000, ...t, id: ++seq });
}

export function hideToast(): void {
  store.set(null);
}

export function ToastHost() {
  const t = useStore(store);
  useEffect(() => {
    if (!t) return;
    const timer = window.setTimeout(() => {
      if (store.get()?.id === t.id) store.set(null);
    }, t.durationMs);
    return () => window.clearTimeout(timer);
  }, [t]);
  if (!t) return null;
  return (
    <div className={`banner toast${t.tone === 'error' ? ' toast-error' : ''}`} role="status" aria-live="polite">
      <span className="msg">{t.message}</span>
      {t.actionLabel && t.onAction && (
        <button
          type="button"
          onClick={() => {
            const fn = t.onAction!;
            store.set(null);
            fn();
          }}
        >
          {t.actionLabel}
        </button>
      )}
    </div>
  );
}
