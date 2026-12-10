import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronLeft, ChevronRight } from '../components/icons';
import { addMonths, formatYearMonth, isValidYearMonth, yearMonthOf } from '../lib/dates';
import { formatCents } from '../lib/money';
import { monthTotalCents } from '../db/queries';
import { navigate, useLocation } from '../router';
import { useDb, useToday } from '../state/AppContext';

/** Expenses tab shell. The doughnut, category list and All Months arrive in Phases 3–4. */
export function Expenses() {
  const db = useDb();
  const today = useToday();
  const { query } = useLocation();
  const current = yearMonthOf(today);
  const requested = query.get('month');
  const ym = requested && isValidYearMonth(requested) && requested <= current ? requested : current;
  const view = query.get('view') === 'all' ? 'all' : 'month';
  const total = useLiveQuery(() => monthTotalCents(db, ym), [db, ym]);

  const go = (params: { month?: string; view?: string }) => {
    const p = new URLSearchParams();
    p.set('month', params.month ?? ym);
    if ((params.view ?? view) === 'all') p.set('view', 'all');
    navigate(`/expenses?${p.toString()}`, { replace: true });
  };

  return (
    <main className="page">
      <h1 className="page-title" style={{ marginBottom: 14 }}>
        Expenses
      </h1>
      <div className="segmented" role="group" aria-label="Range">
        <button type="button" aria-pressed={view === 'month'} onClick={() => go({ view: 'month' })}>
          This Month
        </button>
        <button type="button" aria-pressed={view === 'all'} onClick={() => go({ view: 'all' })}>
          All Months
        </button>
      </div>
      {view === 'month' ? (
        <>
          <div className="month-nav">
            <button type="button" className="icon-btn" aria-label="Previous month" onClick={() => go({ month: addMonths(ym, -1) })}>
              <ChevronLeft />
            </button>
            <span className="label">{formatYearMonth(ym)}</span>
            <button
              type="button"
              className="icon-btn"
              aria-label="Next month"
              disabled={ym >= current}
              onClick={() => go({ month: addMonths(ym, 1) })}
            >
              <ChevronRight size={24} />
            </button>
          </div>
          <div className="card" style={{ textAlign: 'center' }}>
            <div className="placeholder-note">Total expenses</div>
            <div style={{ fontSize: 'var(--fs-xl)', fontWeight: 750, marginTop: 4 }}>
              {total === undefined ? '…' : formatCents(total)}
            </div>
          </div>
          <p className="placeholder-note" style={{ marginTop: 16 }}>
            The doughnut chart and category breakdown are built in Phase 3.
          </p>
        </>
      ) : (
        <p className="placeholder-note">The month comparison chart is built in Phase 4.</p>
      )}
    </main>
  );
}
