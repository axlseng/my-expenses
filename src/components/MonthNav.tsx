import { addMonths, formatYearMonth, type YearMonth } from '../lib/dates';
import { ChevronLeft, ChevronRight } from './icons';

export function MonthNav(props: { month: YearMonth; current: YearMonth; onChange: (m: YearMonth, transition: 'month-forward' | 'month-back') => void }) {
  return (
    <div className="month-nav">
      <button type="button" className="icon-btn" aria-label="Previous month" onClick={() => props.onChange(addMonths(props.month, -1), 'month-back')}>
        <ChevronLeft />
      </button>
      <span className="label" aria-live="polite">
        {formatYearMonth(props.month)}
      </span>
      <button
        type="button"
        className="icon-btn"
        aria-label="Next month"
        disabled={props.month >= props.current}
        onClick={() => props.onChange(addMonths(props.month, 1), 'month-forward')}
      >
        <ChevronRight size={24} />
      </button>
    </div>
  );
}
