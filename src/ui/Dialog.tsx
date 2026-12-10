/** Promise-based confirmation dialog: `if (await confirmDialog({...})) { ... }` */
import { createStore, useStore } from './store';
import { Sheet } from './Sheet';

interface DialogData {
  title: string;
  message: React.ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  resolve: (ok: boolean) => void;
}

const store = createStore<DialogData | null>(null);

export function confirmDialog(opts: {
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}): Promise<boolean> {
  return new Promise((resolve) => {
    store.get()?.resolve(false);
    store.set({ confirmLabel: 'OK', cancelLabel: 'Cancel', ...opts, resolve });
  });
}

export function DialogHost() {
  const d = useStore(store);
  if (!d) return null;
  const close = (ok: boolean) => {
    store.set(null);
    d.resolve(ok);
  };
  return (
    <Sheet title={d.title} onClose={() => close(false)}>
      <div className="dialog-msg">{d.message}</div>
      <div className="stack">
        <button type="button" className={`btn ${d.danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => close(true)}>
          {d.confirmLabel}
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => close(false)}>
          {d.cancelLabel}
        </button>
      </div>
    </Sheet>
  );
}
