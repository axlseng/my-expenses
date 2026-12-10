/** Transactions grouped by purchase day: heading with the day's subtotal, then rows, thin separators. */
import type { Transaction } from '../domain/types';
import { formatDayHeading, type DateOnly } from '../lib/dates';
import { formatCents } from '../lib/money';
import { groupByDay } from '../services/filters';
import type { Lookups } from '../state/lookups';
import { TransactionRow } from './TransactionRow';

export function DayGroupedList(props: {
  rows: Transaction[];
  lookups: Lookups;
  today: DateOnly;
  onOpen: (tx: Transaction) => void;
}) {
  const groups = groupByDay(props.rows);
  return (
    <div className="day-groups">
      {groups.map((g) => (
        <section key={g.date} className="day-group" aria-label={formatDayHeading(g.date, props.today)}>
          <div className="day-head">
            <span>{formatDayHeading(g.date, props.today)}</span>
            <span className="day-total">{formatCents(g.total)}</span>
          </div>
          {g.items.map((t) => (
            <TransactionRow key={t.id} tx={t} lookups={props.lookups} today={props.today} onOpen={props.onOpen} />
          ))}
        </section>
      ))}
    </div>
  );
}
