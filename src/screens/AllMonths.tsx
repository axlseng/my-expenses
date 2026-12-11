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
import { formatDDMMYYYY, formatYearMonth, yearMonthOf, type YearMonth } from '../lib/dates';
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
  if (range.includes(current)) notes.push('* month to date');
  const partial = range.find((ym) => status(ym) === 'partial');
  if (partial && trackingStart)
    notes.push(`† tracking started ${formatDDMMYYYY(trackingStart)}`);
  if (range.some((ym) => status(ym) === 'nodata')) notes.push('dashed = no data yet');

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

      <div className="am-cats" role="group" aria-label="Categories to compare">
        <button
          type="button"
          className={`am-cat am-all${allOn ? ' on' : ''}`}
          aria-label={allOn ? 'Deselect all categories' : 'Select all categories'}
          onClick={() => write({ off: allOn ? new Set(cats.map((c) => c.id)) : new Set() })}
        >
          All
        </button>
        {cats.map((c) => (
          <label key={c.id} className={`am-cat${off.has(c.id) ? '' : ' on'}`}>
            <input type="checkbox" checked={!off.has(c.id)} onChange={() => toggle(c.id)} />
            <span className="dot" style={{ background: c.colour }} aria-hidden="true" />
            <span className="am-cat-name">
              {c.name}
              {c.archived && <span className="dropdown-hint"> (archived)</span>}
            </span>
          </label>
        ))}
      </div>

      <section className="am-chart" aria-labelledby="am-chart-head">
        <div className="am-chart-head">
          <h2 id="am-chart-head">Monthly Spending</h2>
          <span>SGD</span>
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
        {notes.length > 0 && <p className="am-notes">{notes.join('  ·  ')}</p>}
      </section>

      <InfoPanel
        ym={selectedCats.length > 0 ? selectedMonth : null}
        status={selectedMonth ? status(selectedMonth) : 'complete'}
        trackingStart={trackingStart}
        lines={
          selectedMonth
            ? selectedCats.map((c) => ({ cat: c, cents: totals.get(selectedMonth)?.get(c.id) ?? 0 })).filter((l) => l.cents !== 0)
            : []
        }
        total={selectedMonth ? selectedTotal(totals, selectedMonth, selSet) : 0}
        avgCents={selectedCats.length === 0 ? null : avg.averageCents}
        avgSub={
          selectedCats.length === 0
            ? 'No categories selected'
            : avg.averageCents === null
              ? 'No completed months selected'
              : `${avg.monthsUsed} completed ${avg.monthsUsed === 1 ? 'month' : 'months'}${allOn ? ', all categories' : `, ${selectedCats.length} of ${cats.length} categories`}`
        }
        onClose={() => write({ sel: null })}
      />
    </>
  );
}

/** How many category lines fit in the panel (2 columns × 5 rows) before "+N more". */
const MAX_LINES = 10;

/**
 * Fixed-size panel under the chart. Nothing selected: the average and a hint.
 * A month selected (or being slid over): that month's breakdown, its total, the average
 * and View Monthly Breakdown, all in the same space so nothing below the chart moves.
 */
function InfoPanel(props: {
  ym: YearMonth | null;
  status: ReturnType<typeof monthStatus>;
  trackingStart: string | undefined;
  lines: Array<{ cat: { id: string; name: string; colour: string }; cents: number }>;
  total: number;
  avgCents: number | null;
  avgSub: string;
  onClose: () => void;
}) {
  const { ym, status } = props;
  const avgText = props.avgCents === null ? '—' : formatCents(Math.round(props.avgCents));
  if (!ym) {
    return (
      <section className="card am-panel am-panel-idle am-avg" aria-live="polite">
        <div className="label">Average monthly spending</div>
        <div className="amount">{avgText}</div>
        <div className="sub">{props.avgSub}</div>
        <p className="am-hint">Press and hold the chart, then slide to see each month</p>
      </section>
    );
  }
  const sorted = [...props.lines].sort((a, b) => b.cents - a.cents);
  const shown = sorted.length > MAX_LINES ? sorted.slice(0, MAX_LINES - 1) : sorted;
  const rest = sorted.slice(shown.length);
  return (
    <section className="card am-panel am-detail" aria-label={`${formatYearMonth(ym)} breakdown`} aria-live="polite">
      <div className="am-detail-head">
        <div className="am-detail-title">{formatYearMonth(ym)}</div>
        {status !== 'nodata' && <div className="am-total">{formatCents(props.total)}</div>}
        <button type="button" className="am-close" aria-label="Close breakdown" onClick={props.onClose}>
          <CloseIcon width={18} height={18} />
        </button>
      </div>
      <div className="sub am-detail-sub">
        {status === 'current'
          ? 'Month to date'
          : status === 'partial' && props.trackingStart
            ? `Tracking started ${formatDDMMYYYY(props.trackingStart)}`
            : status === 'nodata'
              ? ''
              : 'Selected categories'}
      </div>
      <div className="am-lines-box">
        {status === 'nodata' ? (
          <p className="meta-line">No data. This month is before you started tracking.</p>
        ) : sorted.length === 0 ? (
          <p className="meta-line">No spending in the selected categories.</p>
        ) : (
          <ul className="am-lines">
            {shown.map((l) => (
              <li key={l.cat.id}>
                <span className="dot" style={{ background: l.cat.colour }} aria-hidden="true" />
                <span className="name">{l.cat.name}</span>
                <span className="amt">{formatCents(l.cents)}</span>
              </li>
            ))}
            {rest.length > 0 && (
              <li className="more">
                <span className="name">+{rest.length} more</span>
                <span className="amt">{formatCents(rest.reduce((a, l) => a + l.cents, 0))}</span>
              </li>
            )}
          </ul>
        )}
      </div>
      <div className="am-avg am-avg-line">
        <span className="label">Avg monthly</span> <span className="amount">{avgText}</span>
        <span className="sub"> · {props.avgSub}</span>
      </div>
      <button type="button" className="btn btn-secondary am-breakdown-btn" onClick={() => navigate(`/expenses?month=${ym}`)}>
        View Monthly Breakdown
      </button>
    </section>
  );
}
