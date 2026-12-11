/** Expenses tab: "This Month" (doughnut + categories) and "All Months" (Phase 4). */
import { useLiveQuery } from 'dexie-react-hooks';
import { Doughnut } from '../components/Doughnut';
import { MonthNav } from '../components/MonthNav';
import { AllMonths } from './AllMonths';
import { ChevronRight } from '../components/icons';
import { yearMonthOf } from '../lib/dates';
import { formatCents } from '../lib/money';
import { navigate, useLocation, type NavTransition } from '../router';
import { formatPercent, monthTransactions, summarise } from '../services/analytics';
import { useDb, useToday } from '../state/AppContext';
import { UNKNOWN_CATEGORY, useLookups } from '../state/lookups';
import { monthFromQuery } from '../state/monthParam';

export function Expenses() {
  const db = useDb();
  const today = useToday();
  const { query } = useLocation();
  const lookups = useLookups();
  const current = yearMonthOf(today);
  const ym = monthFromQuery(query, today);
  const view = query.get('view') === 'all' ? 'all' : 'month';
  const summary = useLiveQuery(async () => summarise(await monthTransactions(db, ym)), [db, ym]);

  const go = (params: { month?: string; view?: string }, transition: NavTransition = 'fade') => {
    const p = new URLSearchParams();
    p.set('month', params.month ?? ym);
    if ((params.view ?? view) === 'all') p.set('view', 'all');
    navigate(`/expenses?${p.toString()}`, { replace: true, transition });
  };

  // Shrink the doughnut as categories grow so "View All Transactions" stays on screen (430×839).
  const nCats = summary?.categories.length ?? 0;
  const doughnutSize = Math.max(140, Math.min(190, 515 - 56 * Math.max(nCats, 1)));

  return (
    <main className={view === 'all' ? 'page' : 'page this-month'}>
      <h1 className="page-title" style={{ marginBottom: 10 }}>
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
      {view === 'all' ? (
        <AllMonths />
      ) : (
        <>
          <MonthNav month={ym} current={current} onChange={(m, t) => go({ month: m }, t)} />
          <div className="doughnut-wrap">
            <Doughnut
              size={doughnutSize}
              total={summary?.total ?? 0}
              segments={(summary?.categories ?? []).map((c) => {
                const cat = lookups.categories.get(c.categoryId) ?? UNKNOWN_CATEGORY;
                return { key: c.categoryId, cents: c.cents, colour: cat.colour, label: cat.name };
              })}
            />
          </div>
          <section aria-labelledby="cat-head">
            <div className="section-head">
              <h2 id="cat-head">Categories</h2>
            </div>
            {summary && summary.categories.length === 0 && <div className="empty">No expenses recorded this month</div>}
            <ul className="plain-list">
              {summary?.categories.map((c) => {
                const cat = lookups.categories.get(c.categoryId) ?? UNKNOWN_CATEGORY;
                return (
                  <li key={c.categoryId}>
                    <button
                      type="button"
                      className="cat-row"
                      onClick={() => navigate(`/expenses/category?cat=${encodeURIComponent(c.categoryId)}&month=${ym}`)}
                    >
                      <span className="cat-row-emoji" aria-hidden="true">
                        {cat.emoji}
                        <span className="dot cat-row-dot" style={{ background: cat.colour }} />
                      </span>
                      <span className="cat-row-main">
                        <span className="cat-row-name">{cat.name}</span>
                        <span className="cat-row-pct">{formatPercent(c.percent)} of total</span>
                      </span>
                      <span className="cat-row-amt">{formatCents(c.cents)}</span>
                      <ChevronRight className="chev" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
          <div className="form-actions tm-actions">
            <button type="button" className="btn btn-secondary" onClick={() => navigate(`/transactions?month=${ym}`)}>
              View All Transactions
            </button>
          </div>
        </>
      )}
    </main>
  );
}
