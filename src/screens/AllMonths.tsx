/**
 * Expenses → All Months: compare spending across a chosen range of the last 13 months.
 * Range, unticked categories and the selected bar are kept in the address, so coming back
 * from a monthly breakdown restores the same view.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { MonthlyBars } from '../components/MonthlyBars';
import { RangeSlider } from '../components/RangeSlider';
import { CloseIcon } from '../components/icons';
import { formatDDMMYYYY, formatYearMonth, monthName, parseYearMonth, yearMonthOf, type YearMonth } from '../lib/dates';
import { formatCents } from '../lib/money';
import { navigate, useLocation } from '../router';
import {
  aggregateByMonth,
  averageCompleted,
  comparisonCategories,
  monthStatus,
  normaliseRange,
  selectedTotal,
  windowMonths,
  windowTransactions,
} from '../services/allMonths';
import { useDb, useToday } from '../state/AppContext';
import { useLabelLists } from '../state/labelLists';

export function AllMonths() {
  const db = useDb();
  const today = useToday();
  const { query } = useLocation();
  const lists = useLabelLists();
  const current = yearMonthOf(today);
  const months = windowMonths(current);

  const rows = useLiveQuery(() => windowTransactions(db, current), [db, current]);
  const trackingStart = useLiveQuery(async () => (await db.meta.get('trackingStartDate'))?.value as string | undefined, [db]);

  const saved = normaliseRange(query.get('from'), query.get('to'), current);
  const off = new Set((query.get('off') ?? '').split(',').filter(Boolean));
  const savedSel = query.get('sel');
  const [dragRange, setDragRange] = useState<{ from: number; to: number } | null>(null);
  const [scrubSel, setScrubSel] = useState<YearMonth | null>(null);

  const fromIdx = dragRange?.from ?? months.indexOf(saved.from);
  const toIdx = dragRange?.to ?? months.indexOf(saved.to);
  const range = months.slice(fromIdx, toIdx + 1);
  const selectedMonth = scrubSel ?? (savedSel && range.includes(savedSel) ? savedSel : null);

  const write = (p: { from?: YearMonth; to?: YearMonth; off?: Set<string>; sel?: YearMonth | null }) => {
    const q = new URLSearchParams();
    q.set('view', 'all');
    q.set('from', p.from ?? saved.from);
    q.set('to', p.to ?? saved.to);
    const o = p.off ?? off;
    if (o.size) q.set('off', [...o].join(','));
    const s = p.sel === undefined ? selectedMonth : p.sel;
    if (s) q.set('sel', s);
    navigate(`/expenses?${q.toString()}`, { replace: true });
  };

  if (!rows || !lists) return <p className="meta-line">Loading…</p>;

  const totals = aggregateByMonth(rows);
  const cats = comparisonCategories(lists.categories.active, lists.categories.archived, totals);
  const selectedCats = cats.filter((c) => !off.has(c.id));
  const selSet = new Set(selectedCats.map((c) => c.id));
  const status = (ym: YearMonth) => monthStatus(ym, current, trackingStart);
  const avg = averageCompleted(range, totals, selSet, current, trackingStart);
  const allOn = selectedCats.length === cats.length;

  const toggle = (id: string) => {
    const next = new Set(off);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    write({ off: next });
  };

  const notes: string[] = [];
  if (range.includes(current)) notes.push(`* ${monthName(parseYearMonth(current).month)}: month to date, not in the average`);
  const partial = range.find((ym) => status(ym) === 'partial');
  if (partial && trackingStart)
    notes.push(`† ${monthName(parseYearMonth(partial).month)}: tracking started ${formatDDMMYYYY(trackingStart)}, not in the average`);
  if (range.some((ym) => status(ym) === 'nodata')) notes.push('No data: before you started tracking');

  return (
    <>
      <RangeSlider
        months={months}
        from={fromIdx}
        to={toIdx}
        onChange={(f, t) => setDragRange({ from: f, to: t })}
        onCommit={(f, t) => {
          setDragRange(null);
          write({ from: months[f]!, to: months[t]! });
        }}
      />

      <section className="am-cats" aria-labelledby="am-cats-head">
        <div className="section-head">
          <h2 id="am-cats-head">Categories</h2>
          <button type="button" className="link-btn" onClick={() => write({ off: allOn ? new Set(cats.map((c) => c.id)) : new Set() })}>
            {allOn ? 'Deselect all' : 'Select all'}
          </button>
        </div>
        <div className="am-cat-grid">
          {cats.map((c) => (
            <label key={c.id} className="check-row am-cat">
              <input type="checkbox" checked={!off.has(c.id)} onChange={() => toggle(c.id)} />
              <span className="check-box" aria-hidden="true" />
              <span className="dot" style={{ background: c.colour }} aria-hidden="true" />
              <span className="am-cat-name">
                {c.name}
                {c.archived && <span className="dropdown-hint"> (archived)</span>}
              </span>
            </label>
          ))}
        </div>
      </section>

      <section className="am-chart" aria-labelledby="am-chart-head">
        <div className="section-head">
          <h2 id="am-chart-head">Monthly Spending</h2>
          <span className="meta-line">SGD</span>
        </div>
        {selectedCats.length === 0 ? (
          <div className="empty">No categories selected. Tick at least one category to see the chart.</div>
        ) : (
          <MonthlyBars
            months={range}
            totals={totals}
            categories={selectedCats}
            status={status}
            selected={selectedMonth}
            onScrub={(ym) => setScrubSel(ym)}
            onSelect={(ym) => {
              setScrubSel(null);
              write({ sel: ym });
            }}
          />
        )}
        {notes.length > 0 && (
          <ul className="am-notes">
            {notes.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        )}
        {selectedCats.length > 0 && !selectedMonth && <p className="am-hint">Press and hold the chart, then slide to see each month</p>}
      </section>

      {selectedMonth && selectedCats.length > 0 && (
        <MonthDetail
          ym={selectedMonth}
          status={status(selectedMonth)}
          trackingStart={trackingStart}
          lines={selectedCats.map((c) => ({ cat: c, cents: totals.get(selectedMonth)?.get(c.id) ?? 0 })).filter((l) => l.cents !== 0)}
          total={selectedTotal(totals, selectedMonth, selSet)}
          onClose={() => write({ sel: null })}
        />
      )}

      <section className="card am-avg" aria-live="polite">
        <div className="label">Average monthly spending</div>
        {avg.averageCents === null || selectedCats.length === 0 ? (
          <>
            <div className="amount">—</div>
            <div className="sub">{selectedCats.length === 0 ? 'No categories selected' : 'No completed months selected'}</div>
          </>
        ) : (
          <>
            <div className="amount">{formatCents(Math.round(avg.averageCents))}</div>
            <div className="sub">
              {avg.monthsUsed} completed {avg.monthsUsed === 1 ? 'month' : 'months'}
              {allOn ? ', all categories' : `, ${selectedCats.length} of ${cats.length} categories`}
            </div>
          </>
        )}
      </section>
    </>
  );
}

function MonthDetail(props: {
  ym: YearMonth;
  status: ReturnType<typeof monthStatus>;
  trackingStart: string | undefined;
  lines: Array<{ cat: { id: string; name: string; colour: string }; cents: number }>;
  total: number;
  onClose: () => void;
}) {
  const { ym, status } = props;
  return (
    <section className="card am-detail" aria-label={`${formatYearMonth(ym)} breakdown`}>
      <div className="am-detail-head">
        <div>
          <div className="am-detail-title">{formatYearMonth(ym)}</div>
          {status === 'current' && <div className="sub">Month to date</div>}
          {status === 'partial' && props.trackingStart && <div className="sub">Tracking started {formatDDMMYYYY(props.trackingStart)}</div>}
        </div>
        <button type="button" className="icon-btn" aria-label="Close breakdown" onClick={props.onClose}>
          <CloseIcon />
        </button>
      </div>
      {status === 'nodata' ? (
        <p className="meta-line">No data. This month is before you started tracking.</p>
      ) : (
        <>
          {props.lines.length === 0 ? (
            <p className="meta-line">No spending in the selected categories.</p>
          ) : (
            <ul className="am-lines">
              {props.lines.map((l) => (
                <li key={l.cat.id}>
                  <span className="dot" style={{ background: l.cat.colour }} aria-hidden="true" />
                  <span className="name">{l.cat.name}</span>
                  <span className="amt">{formatCents(l.cents)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="am-total">
            <span>Total</span>
            <span>{formatCents(props.total)}</span>
          </div>
        </>
      )}
      <button
        type="button"
        className="btn btn-secondary"
        onClick={() => navigate(`/expenses?month=${ym}`)}
      >
        View Monthly Breakdown
      </button>
    </section>
  );
}
