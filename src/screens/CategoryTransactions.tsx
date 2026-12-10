/** All expenses of one category in one month, grouped by purchase day. */
import { useLiveQuery } from 'dexie-react-hooks';
import { DayGroupedList } from '../components/DayGroupedList';
import { SubpageHeader } from '../components/SubpageHeader';
import { formatYearMonth } from '../lib/dates';
import { formatCents } from '../lib/money';
import { navigate, useLocation } from '../router';
import { formatPercent, monthTransactions } from '../services/analytics';
import { useDb, useToday } from '../state/AppContext';
import { UNKNOWN_CATEGORY, useLookups } from '../state/lookups';
import { currentAddress, monthFromQuery } from '../state/monthParam';

export function CategoryTransactions() {
  const db = useDb();
  const today = useToday();
  const { query } = useLocation();
  const lookups = useLookups();
  const ym = monthFromQuery(query, today);
  const catId = query.get('cat') ?? '';
  const cat = lookups.categories.get(catId) ?? UNKNOWN_CATEGORY;
  const data = useLiveQuery(async () => {
    const all = await monthTransactions(db, ym);
    const rows = all.filter((t) => t.categoryId === catId);
    const monthTotal = all.reduce((a, t) => a + t.amountCents, 0);
    const total = rows.reduce((a, t) => a + t.amountCents, 0);
    return { rows, total, percent: monthTotal > 0 ? (total / monthTotal) * 100 : 0 };
  }, [db, ym, catId]);

  return (
    <main className="page">
      <SubpageHeader title={`${cat.emoji} ${cat.name}`} fallback={`/expenses?month=${ym}`} />
      <p className="page-subtitle" style={{ marginTop: -4 }}>
        {formatYearMonth(ym)}
      </p>
      <section className="card summary-card">
        <div className="label">Total spent on {cat.name}</div>
        <div className="amount">{formatCents(data?.total ?? 0)}</div>
        <div className="bar-track" aria-hidden="true">
          <div className="bar-fill" style={{ width: `${Math.min(100, data?.percent ?? 0)}%`, background: cat.colour }} />
        </div>
        <div className="pct">{formatPercent(data?.percent ?? 0)} of monthly expenses</div>
      </section>
      <div className="section-head" style={{ marginTop: 14 }}>
        <h2>Transactions</h2>
      </div>
      {data && data.rows.length === 0 && <div className="empty">No {cat.name} expenses in {formatYearMonth(ym)}</div>}
      {data && (
        <DayGroupedList
          rows={data.rows}
          lookups={lookups}
          today={today}
          onOpen={(t) => navigate(`/edit/${t.id}`, { state: { from: currentAddress() } })}
        />
      )}
    </main>
  );
}
