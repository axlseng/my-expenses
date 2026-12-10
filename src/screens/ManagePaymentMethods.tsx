import { useState } from 'react';
import { PaymentSheet } from '../components/PaymentSheet';
import { ReorderList } from '../components/ReorderList';
import { SubpageHeader } from '../components/SubpageHeader';
import { ChevronRight } from '../components/icons';
import type { PaymentMethod } from '../domain/types';
import { navigate } from '../router';
import { describeError } from '../services/errors';
import { reorderPaymentMethods, restorePaymentMethod } from '../services/labels';
import { useDb } from '../state/AppContext';
import { useLabelLists } from '../state/labelLists';
import { showToast } from '../ui/Toast';

export function ManagePaymentMethods() {
  const db = useDb();
  const lists = useLabelLists();
  const [sheet, setSheet] = useState<{ pm: PaymentMethod | null } | null>(null);
  if (!lists) return <main className="page"><SubpageHeader title="Manage Payment Methods" fallback="/settings" /></main>;
  const active = lists.paymentMethods.active;
  return (
    <main className="page">
      <SubpageHeader title="Manage Payment Methods" fallback="/settings" />
      <button type="button" className="btn btn-primary" onClick={() => setSheet({ pm: null })}>
        ＋ Add New Payment Method
      </button>
      <p className="hint">⠿ Drag and drop to reorder payment methods.</p>
      <div className="list-section-head">
        <span>Payment Methods</span>
        <span className="count">{active.length}</span>
      </div>
      {active.length === 0 && <div className="empty">No payment methods. Add one to start logging.</div>}
      <ReorderList
        items={active}
        getId={(p) => p.id}
        getLabel={(p) => p.name}
        onReorder={(ids) => reorderPaymentMethods(db, ids).catch((e) => showToast({ message: describeError(e), tone: 'error' }))}
        renderRow={(p) => (
          <button type="button" className="label-row" onClick={() => setSheet({ pm: p })} aria-label={`Edit ${p.name}`}>
            <span className="label-name">{p.name}</span>
            <span className="pencil" aria-hidden="true">✎</span>
          </button>
        )}
      />
      <button type="button" className="group-item archived-link" onClick={() => navigate('/settings/payment-methods/archived')}>
        <span className="ico">🗄️</span>
        <span>
          <div className="t">Archived Payment Methods</div>
          <div className="d">{lists.paymentMethods.archived.length} archived</div>
        </span>
        <ChevronRight className="chev" />
      </button>
      {sheet && <PaymentSheet method={sheet.pm} onClose={() => setSheet(null)} />}
    </main>
  );
}

export function ArchivedPaymentMethods() {
  const db = useDb();
  const lists = useLabelLists();
  const archived = lists?.paymentMethods.archived ?? [];
  return (
    <main className="page">
      <SubpageHeader title="Archived Payment Methods" fallback="/settings/payment-methods" />
      <p className="hint">Archived methods are hidden when logging but stay on past expenses and in filters.</p>
      {lists && archived.length === 0 && <div className="empty">No archived payment methods</div>}
      <ul className="plain-list">
        {archived.map((p) => (
          <li key={p.id} className="label-row static">
            <span className="label-name">{p.name}</span>
            <button
              type="button"
              className="small-btn"
              onClick={async () => {
                try {
                  await restorePaymentMethod(db, p.id);
                  showToast({ message: `“${p.name}” restored to the end of your list` });
                } catch (e) {
                  showToast({ message: describeError(e), tone: 'error' });
                }
              }}
            >
              Restore
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
