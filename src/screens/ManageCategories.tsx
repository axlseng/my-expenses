import { useState } from 'react';
import { CategorySheet } from '../components/CategorySheet';
import { ReorderList } from '../components/ReorderList';
import { SubpageHeader } from '../components/SubpageHeader';
import { ChevronRight } from '../components/icons';
import type { Category } from '../domain/types';
import { navigate } from '../router';
import { describeError } from '../services/errors';
import { reorderCategories, restoreCategory } from '../services/labels';
import { useDb } from '../state/AppContext';
import { useLabelLists } from '../state/labelLists';
import { showToast } from '../ui/Toast';

const QUICK = 5;

export function ManageCategories() {
  const db = useDb();
  const lists = useLabelLists();
  const [sheet, setSheet] = useState<{ cat: Category | null } | null>(null);
  if (!lists) return <main className="page"><SubpageHeader title="Manage Categories" fallback="/settings" /></main>;
  const active = lists.categories.active;
  const quickCount = Math.min(QUICK, active.length);
  const moreCount = Math.max(0, active.length - QUICK);

  return (
    <main className="page">
      <SubpageHeader title="Manage Categories" fallback="/settings" />
      <button type="button" className="btn btn-primary" onClick={() => setSheet({ cat: null })}>
        ＋ Add New Category
      </button>
      <p className="hint">⠿ Drag and drop to reorder categories.</p>

      <div className="list-section-head">
        <span>Quick Access</span>
        <span className="count">{quickCount} of 5</span>
      </div>
      <p className="list-section-desc">Shown directly on the Log Expense page.</p>
      {active.length === 0 && <div className="empty">No active categories. Add one to start logging.</div>}
      <ReorderList
        items={active}
        getId={(c) => c.id}
        getLabel={(c) => c.name}
        onReorder={(ids) => reorderCategories(db, ids).catch((e) => showToast({ message: describeError(e), tone: 'error' }))}
        separatorAfter={(i, count) =>
          i === QUICK - 1 && count > QUICK ? (
            <li className="list-separator" aria-hidden="false">
              <div className="list-section-head">
                <span>More Categories</span>
                <span className="count">{count - QUICK}</span>
              </div>
              <p className="list-section-desc">Found under the More button.</p>
            </li>
          ) : null
        }
        renderRow={(c) => (
          <button type="button" className="label-row" onClick={() => setSheet({ cat: c })} aria-label={`Edit ${c.name}`}>
            <span className="tx-emoji" aria-hidden="true">{c.emoji}</span>
            <span className="label-name">{c.name}</span>
            <span className="dot lg" style={{ background: c.colour }} aria-hidden="true" />
            <span className="pencil" aria-hidden="true">✎</span>
          </button>
        )}
      />
      {active.length > 0 && moreCount === 0 && (
        <>
          <div className="list-section-head" style={{ marginTop: 18 }}>
            <span>More Categories</span>
            <span className="count">0</span>
          </div>
          <p className="list-section-desc">Categories after the first five appear under the More button.</p>
        </>
      )}

      <button type="button" className="group-item archived-link" onClick={() => navigate('/settings/categories/archived')}>
        <span className="ico">🗄️</span>
        <span>
          <div className="t">Archived Categories</div>
          <div className="d">{lists.categories.archived.length} archived</div>
        </span>
        <ChevronRight className="chev" />
      </button>

      {sheet && (
        <CategorySheet category={sheet.cat} activeCategories={active} onClose={() => setSheet(null)} />
      )}
    </main>
  );
}

export function ArchivedCategories() {
  const db = useDb();
  const lists = useLabelLists();
  const archived = lists?.categories.archived ?? [];
  return (
    <main className="page">
      <SubpageHeader title="Archived Categories" fallback="/settings/categories" />
      <p className="hint">Archived categories are hidden when logging but stay on past expenses, charts and filters.</p>
      {lists && archived.length === 0 && <div className="empty">No archived categories</div>}
      <ul className="plain-list">
        {archived.map((c) => (
          <li key={c.id} className="label-row static">
            <span className="tx-emoji" aria-hidden="true">{c.emoji}</span>
            <span className="label-name">{c.name}</span>
            <button
              type="button"
              className="small-btn"
              onClick={async () => {
                try {
                  await restoreCategory(db, c.id);
                  showToast({ message: `“${c.name}” restored to the end of your list` });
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
