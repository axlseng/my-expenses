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

  // One row per selected category that has spending somewhere in the chosen range, in the same
  // order as the chart's stack, so rows stay put while sliding from month to month.
  const rowCats = selectedCats.filter((c) => range.some((ym) => status(ym) !== 'nodata' && (totals.get(ym)?.get(c.id) ?? 0) !== 0));
  const catAverage = (id: string) => {
    const r = averageCompleted(range, totals, new Set([id]), current, trackingStart);
    return r.averageCents === null ? null : Math.round(r.averageCents);
  };
  // Many rows: rows get slimmer and the chart shorter, so chart + rows + average stay on one screen.
  const rowH = rowCats.length <= 8 ? 20 : rowCats.length <= 11 ? 18 : 16;
  const plotHeight = Math.max(90, Math.min(170, 270 - rowCats.length * rowH));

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
            height={plotHeight}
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
        rowHeight={rowH}
        rows={rowCats.map((c) => ({
          cat: c,
          cents: selectedMonth
            ? status(selectedMonth) === 'nodata'
              ? null
              : (totals.get(selectedMonth)?.get(c.id) ?? 0)
            : catAverage(c.id),
        }))}
        total={selectedMonth ? selectedTotal(totals, selectedMonth, selSet) : null}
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

/**
 * Panel under the chart, one category per row in a fixed order.
 * Nothing selected: each category's average per completed month.
 * A month selected (or being slid over): that month's amounts and total, plus the average.
 */
function InfoPanel(props: {
  ym: YearMonth | null;
  status: ReturnType<typeof monthStatus>;
  trackingStart: string | undefined;
  rows: Array<{ cat: { id: string; name: string; colour: string }; cents: number | null }>;
  rowHeight: number;
  total: number | null;
  avgCents: number | null;
  avgSub: string;
  onClose: () => void;
}) {
  const { ym, status } = props;
  const avgText = props.avgCents === null ? '—' : formatCents(Math.round(props.avgCents));
  const sub = !ym
    ? 'Hold and slide on the chart to see a month'
    : status === 'current'
      ? 'Month to date'
      : status === 'partial' && props.trackingStart
        ? `Tracking started ${formatDDMMYYYY(props.trackingStart)}`
        : status === 'nodata'
          ? 'No data: before you started tracking'
          : 'Selected categories';
  return (
    <section className={`card am-panel${ym ? ' am-detail' : ' am-panel-idle'}`} aria-label={ym ? `${formatYearMonth(ym)} breakdown` : 'Monthly averages'} aria-live="polite">
      <div className="am-detail-head">
        <div className="am-detail-title">{ym ? formatYearMonth(ym) : 'Monthly average by category'}</div>
        {ym && status !== 'nodata' && props.total !== null && <div className="am-total">{formatCents(props.total)}</div>}
        {ym && (
          <button type="button" className="am-close" aria-label="Close breakdown" onClick={props.onClose}>
            <CloseIcon width={18} height={18} />
          </button>
        )}
      </div>
      <div className="am-detail-sub">
        <span className="sub">{sub}</span>
        {ym && (
          <button type="button" className="am-breakdown-link" onClick={() => navigate(`/expenses?month=${ym}`)}>
            View Monthly Breakdown ›
          </button>
        )}
      </div>
      {props.rows.length === 0 ? (
        <p className="meta-line">No spending in the selected categories for this period.</p>
      ) : (
        <ul className={`am-lines${props.rowHeight < 20 ? ' compact' : ''}`} style={{ ['--row-h' as string]: `${props.rowHeight}px` }}>
          {props.rows.map((l) => (
            <li key={l.cat.id} className={l.cents ? '' : 'zero'}>
              <span className="dot" style={{ background: l.cat.colour }} aria-hidden="true" />
              <span className="name">{l.cat.name}</span>
              <span className="amt">{l.cents === null ? '—' : formatCents(l.cents)}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="am-avg am-avg-row">
        <div>
          <div className="label">Average monthly spending</div>
          <div className="sub">{props.avgSub}</div>
        </div>
        <div className="amount">{avgText}</div>
      </div>
    </section>
  );
}
