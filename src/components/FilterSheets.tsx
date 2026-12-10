/** Bottom sheets for the Transactions filters: multi-select lists and the date filter. */
import { useState } from 'react';
import { formatPickerDate, isValidDate, type DateOnly } from '../lib/dates';
import type { DateFilter } from '../services/filters';
import { Sheet } from '../ui/Sheet';

export interface CheckOption {
  id: string;
  label: string;
  prefix?: React.ReactNode;
  hint?: string;
}

export function MultiSelectSheet(props: {
  title: string;
  allLabel: string;
  options: CheckOption[];
  selected: string[];
  onApply: (ids: string[]) => void;
  onClose: () => void;
}) {
  const [sel, setSel] = useState<Set<string>>(new Set(props.selected));
  const toggle = (id: string) => {
    const next = new Set(sel);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSel(next);
  };
  return (
    <Sheet title={props.title} onClose={props.onClose}>
      <div className="check-list" role="group" aria-label={props.title}>
        <label className="check-row">
          <input type="checkbox" checked={sel.size === 0} onChange={() => setSel(new Set())} />
          <span className="check-box" aria-hidden="true" />
          <span>{props.allLabel}</span>
        </label>
        {props.options.map((o) => (
          <label key={o.id} className="check-row">
            <input type="checkbox" checked={sel.has(o.id)} onChange={() => toggle(o.id)} />
            <span className="check-box" aria-hidden="true" />
            {o.prefix}
            <span>
              {o.label}
              {o.hint && <span className="dropdown-hint"> {o.hint}</span>}
            </span>
          </label>
        ))}
      </div>
      <div className="form-actions">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            // Keep the list's order; ticking everything is the same as "all".
            const ids = props.options.map((o) => o.id).filter((id) => sel.has(id));
            props.onApply(ids.length === props.options.length ? [] : ids);
            props.onClose();
          }}
        >
          Apply
        </button>
      </div>
    </Sheet>
  );
}

export function DateFilterSheet(props: { value: DateFilter; today: DateOnly; onApply: (f: DateFilter) => void; onClose: () => void }) {
  const [kind, setKind] = useState<DateFilter['kind']>(props.value.kind);
  const [date, setDate] = useState(props.value.kind === 'date' ? props.value.date : props.today);
  const [from, setFrom] = useState(props.value.kind === 'range' ? props.value.from : props.today);
  const [to, setTo] = useState(props.value.kind === 'range' ? props.value.to : props.today);
  const options: Array<[DateFilter['kind'], string]> = [
    ['all', 'All dates'],
    ['today', 'Today'],
    ['yesterday', 'Yesterday'],
    ['last7', 'Last 7 days'],
    ['date', 'Specific date'],
    ['range', 'Date range'],
  ];
  const dateInput = (label: string, v: string, set: (s: string) => void) => (
    <label className="date-pick">
      <span>{label}</span>
      <span className="select-wrap date-wrap">
        <span className="date-display" style={{ paddingLeft: 14 }}>
          {isValidDate(v) ? formatPickerDate(v, props.today) : 'Choose'}
        </span>
        <input className="date-input-overlay" type="date" max={props.today} value={v} onChange={(e) => e.target.value && set(e.target.value)} />
      </span>
    </label>
  );
  return (
    <Sheet title="Date" onClose={props.onClose}>
      <div className="check-list" role="radiogroup" aria-label="Date filter">
        {options.map(([k, label]) => (
          <label key={k} className="check-row">
            <input type="radio" name="date-filter" checked={kind === k} onChange={() => setKind(k)} />
            <span className="radio-dot" aria-hidden="true" />
            <span>{label}</span>
          </label>
        ))}
      </div>
      {kind === 'date' && <div className="date-picks">{dateInput('Date', date, setDate)}</div>}
      {kind === 'range' && (
        <div className="date-picks field-row">
          {dateInput('From', from, setFrom)}
          {dateInput('To', to, setTo)}
        </div>
      )}
      <p className="meta-line">Dates are purchase dates, within the month you are viewing.</p>
      <div className="form-actions">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            const f: DateFilter =
              kind === 'date'
                ? { kind, date }
                : kind === 'range'
                  ? { kind, from: from <= to ? from : to, to: from <= to ? to : from }
                  : { kind };
            props.onApply(f);
            props.onClose();
          }}
        >
          Apply
        </button>
      </div>
    </Sheet>
  );
}
