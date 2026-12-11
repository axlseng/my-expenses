import { useLiveQuery } from 'dexie-react-hooks';
import { HamsterBuddy } from '../components/HamsterBuddy';
import { TransactionRow } from '../components/TransactionRow';
import { ChevronRight, PlusCircleIcon } from '../components/icons';
import { formatYearMonth, yearMonthOf } from '../lib/dates';
import { formatCents } from '../lib/money';
import { navigate } from '../router';
import { useDb, useToday } from '../state/AppContext';
import { UNKNOWN_CATEGORY, useLookups } from '../state/lookups';
import type { Transaction } from '../domain/types';
import { latestTransactions } from '../services/ordering';

export function Home() {
  const db = useDb();
  const today = useToday();
  const ym = yearMonthOf(today);
  const lookups = useLookups();

  const month = useLiveQuery(async () => {
    const rows = await db.transactions.where('transactionDate').between(`${ym}-01`, `${ym}-31`, true, true).toArray();
    const byCat = new Map<string, number>();
    let total = 0;
    for (const t of rows) {
      total += t.amountCents;
      byCat.set(t.categoryId, (byCat.get(t.categoryId) ?? 0) + t.amountCents);
    }
    const top = [...byCat.entries()]
      .filter(([, cents]) => cents > 0)
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
      .slice(0, 3);
    return { total, top };
  }, [db, ym]);

  // Latest five by purchase date and time (latest first), not by when they were typed in.
  const recent = useLiveQuery(() => latestTransactions(db, 5), [db]);

  const openTx = (tx: Transaction) => navigate(`/edit/${tx.id}`, { state: { from: '/' } });
  const largest = month?.top[0]?.[1] ?? 0;

  return (
    <main className="page home">
      <h1 className="page-title">My Expenses</h1>
      <p className="page-subtitle">{formatYearMonth(ym)}</p>

      <section className="card total-card" aria-label="This month">
        <div className="total-row">
          <div className="total-text">
            <div className="label">Total spent this month</div>
            <div className="amount">{month ? formatCents(month.total) : '…'}</div>
          </div>
          <HamsterBuddy />
        </div>
        <button type="button" className="btn btn-primary" onClick={() => navigate('/log', { state: { returnTo: '/' } })}>
          <PlusCircleIcon size={20} /> Log Expense
        </button>
      </section>

      <section className="section" aria-labelledby="top-cats">
        <div className="section-head">
          <h2 id="top-cats">Top Categories</h2>
          <button type="button" className="link-btn" onClick={() => navigate('/expenses')}>
            View all <ChevronRight />
          </button>
        </div>
        {month && month.top.length === 0 && <div className="empty">No expenses recorded this month</div>}
        {month?.top.map(([catId, cents]) => {
          const cat = lookups.categories.get(catId) ?? UNKNOWN_CATEGORY;
          // Bars are relative to the largest category (largest = full width).
          const pct = largest > 0 ? (cents / largest) * 100 : 0;
          return (
            <button
              type="button"
              className="cat-bar-row"
              key={catId}
              onClick={() => navigate(`/expenses/category?cat=${encodeURIComponent(catId)}&month=${ym}`)}
            >
              <div className="top">
                <span className="name">
                  <span aria-hidden="true">{cat.emoji}</span> {cat.name}
                </span>
                <span className="amt">{formatCents(cents)}</span>
              </div>
              <div className="bar-track" aria-hidden="true">
                <div className="bar-fill" style={{ width: `${pct}%`, background: cat.colour }} />
              </div>
            </button>
          );
        })}
      </section>

      <hr className="divider" />

      <section className="section" aria-labelledby="recent">
        <div className="section-head">
          <h2 id="recent">Recent Expenses</h2>
          <button type="button" className="link-btn" onClick={() => navigate(`/transactions?month=${ym}`)}>
            See all <ChevronRight />
          </button>
        </div>
        {recent && recent.length === 0 && <div className="empty">No expenses logged yet</div>}
        {recent?.map((tx) => (
          <TransactionRow key={tx.id} tx={tx} lookups={lookups} today={today} onOpen={openTx} />
        ))}
      </section>
    </main>
  );
}
