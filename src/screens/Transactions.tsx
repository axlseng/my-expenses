/**
 * All transactions in a month, with search and Category / Payment / Date filters.
 * Filters live in the address, so opening an expense and coming back keeps them.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { DayGroupedList } from '../components/DayGroupedList';
import { DateFilterSheet, MultiSelectSheet } from '../components/FilterSheets';
import { MonthNav } from '../components/MonthNav';
import { SubpageHeader } from '../components/SubpageHeader';
import { ChevronDown } from '../components/icons';
import { formatDDMMYYYY, formatYearMonth, yearMonthOf, type YearMonth } from '../lib/dates';
import { formatCents } from '../lib/money';
import { navigate, useLocation, type NavTransition } from '../router';
import { monthTransactions } from '../services/analytics';
import {
  applyFilters,
  dateRange,
  filtersFromParams,
  filtersToParams,
  isFiltered,
  NO_FILTERS,
  type Filters,
} from '../services/filters';
import { useDb, useToday } from '../state/AppContext';
import { useLabelLists } from '../state/labelLists';
import { useLookups } from '../state/lookups';
import { currentAddress, monthFromQuery } from '../state/monthParam';

const DATE_LABELS = { all: 'Date', today: 'Today', yesterday: 'Yesterday', last7: 'Last 7 days' } as const;

export function Transactions() {
  const db = useDb();
  const today = useToday();
  const { query } = useLocation();
  const lookups = useLookups();
  const lists = useLabelLists();
  const current = yearMonthOf(today);
  const ym = monthFromQuery(query, today);
  const filters = filtersFromParams(query);
  const [search, setSearch] = useState(filters.search);
  const [sheet, setSheet] = useState<'cat' | 'pm' | 'date' | null>(null);

  const rows = useLiveQuery(() => monthTransactions(db, ym), [db, ym]);

  const write = (f: Filters, month: YearMonth = ym, transition: NavTransition = 'none') => {
    const p = new URLSearchParams();
    p.set('month', month);
    filtersToParams(f, p);
    navigate(`/transactions?${p.toString()}`, { replace: true, force: true, transition });
  };

  // Debounce search into the address.
  useEffect(() => {
    if (search === filters.search) return;
    const t = window.setTimeout(() => write({ ...filters, search }), 200);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const matching = rows ? applyFilters(rows, { ...filters, search }, lookups, today) : [];
  const monthTotal = (rows ?? []).reduce((a, t) => a + t.amountCents, 0);
  const matchTotal = matching.reduce((a, t) => a + t.amountCents, 0);
  const filtered = isFiltered({ ...filters, search });

  // Is the chosen date filter (partly) outside the month being viewed?
  const range = dateRange(filters.date, today);
  const outside = range && (range.to < `${ym}-01` || range.from > `${ym}-31`);
  const partly = range && !outside && (range.from < `${ym}-01` || range.to > `${ym}-31`);

  const allCats = lists ? [...lists.categories.active, ...lists.categories.archived] : [];
  const usedCatIds = new Set((rows ?? []).map((t) => t.categoryId));
  const catOptions = allCats
    .filter((c) => !c.archived || usedCatIds.has(c.id) || filters.categoryIds.includes(c.id))
    .map((c) => ({ id: c.id, label: c.name, prefix: <span aria-hidden="true">{c.emoji}</span>, hint: c.archived ? '(archived)' : undefined }));
  const usedPmIds = new Set((rows ?? []).map((t) => t.paymentMethodId));
  const pmOptions = (lists ? [...lists.paymentMethods.active, ...lists.paymentMethods.archived] : [])
    .filter((p) => !p.archived || usedPmIds.has(p.id) || filters.paymentMethodIds.includes(p.id))
    .map((p) => ({ id: p.id, label: p.name, hint: p.archived ? '(archived)' : undefined }));

  const chipLabel = (base: string, ids: string[], names: Map<string, { name: string }>) =>
    ids.length === 0 ? base : ids.length === 1 ? names.get(ids[0]!)?.name ?? base : `${base} (${ids.length})`;
  const d = filters.date;
  const dateChip =
    d.kind === 'date' ? formatDDMMYYYY(d.date).slice(0, 5) : d.kind === 'range' ? `${formatDDMMYYYY(d.from).slice(0, 5)}–${formatDDMMYYYY(d.to).slice(0, 5)}` : DATE_LABELS[d.kind];

  return (
    <main className="page">
      <SubpageHeader title="Transactions" fallback={`/expenses?month=${ym}`} />
      <MonthNav month={ym} current={current} onChange={(m, t) => write({ ...filters, search }, m, t)} />

      <div className="search-box">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" />
          <path d="m20 20-4.2-4.2" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          className="search-input"
          placeholder="Search transactions"
          aria-label="Search transactions"
          value={search}
          enterKeyHint="search"
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="chips" role="group" aria-label="Filters">
        <button type="button" className={`chip${filters.categoryIds.length ? ' on' : ''}`} onClick={() => setSheet('cat')}>
          {chipLabel('Category', filters.categoryIds, lookups.categories)} <ChevronDown width={16} height={16} />
        </button>
        <button type="button" className={`chip${filters.paymentMethodIds.length ? ' on' : ''}`} onClick={() => setSheet('pm')}>
          {chipLabel('Payment', filters.paymentMethodIds, lookups.paymentMethods)} <ChevronDown width={16} height={16} />
        </button>
        <button type="button" className={`chip${d.kind !== 'all' ? ' on' : ''}`} onClick={() => setSheet('date')}>
          {dateChip} <ChevronDown width={16} height={16} />
        </button>
      </div>
      {filtered && (
        <button
          type="button"
          className="link-btn clear-filters"
          onClick={() => {
            setSearch('');
            write(NO_FILTERS);
          }}
        >
          Clear filters
        </button>
      )}
      {(outside || partly) && (
        <div className="field-note">
          {outside
            ? `The chosen date is outside ${formatYearMonth(ym)}. Use the month arrows to view that month.`
            : `Only the days within ${formatYearMonth(ym)} are shown.`}
        </div>
      )}

      <section className="card total-strip" aria-live="polite">
        {filtered ? (
          <>
            <div className="label">Total of filtered transactions</div>
            <div className="amount">{formatCents(matchTotal)}</div>
            <div className="sub">
              {matching.length} matching · month total {formatCents(monthTotal)}
            </div>
          </>
        ) : (
          <>
            <div className="label">Total expenses</div>
            <div className="amount">{formatCents(monthTotal)}</div>
            <div className="sub">{formatYearMonth(ym)}</div>
          </>
        )}
      </section>

      {rows && rows.length === 0 && <div className="empty">No expenses in {formatYearMonth(ym)}</div>}
      {rows && rows.length > 0 && matching.length === 0 && (
        <div className="empty">
          No transactions match.{' '}
          <button
            type="button"
            className="inline-link"
            onClick={() => {
              setSearch('');
              write(NO_FILTERS);
            }}
          >
            Clear filters
          </button>
        </div>
      )}
      {rows && (
        <DayGroupedList
          rows={matching}
          lookups={lookups}
          today={today}
          onOpen={(t) => navigate(`/edit/${t.id}`, { state: { from: currentAddress() } })}
        />
      )}

      {sheet === 'cat' && (
        <MultiSelectSheet
          title="Category"
          allLabel="All categories"
          options={catOptions}
          selected={filters.categoryIds}
          onApply={(ids) => write({ ...filters, search, categoryIds: ids })}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'pm' && (
        <MultiSelectSheet
          title="Payment Method"
          allLabel="All methods"
          options={pmOptions}
          selected={filters.paymentMethodIds}
          onApply={(ids) => write({ ...filters, search, paymentMethodIds: ids })}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'date' && (
        <DateFilterSheet value={filters.date} today={today} onApply={(date) => write({ ...filters, search, date })} onClose={() => setSheet(null)} />
      )}
    </main>
  );
}
