/** Time of the purchase. Tapping opens the iPhone time picker. */
import { useId } from 'react';
import { formatTimeOfDay, isValidTime } from '../../lib/dates';
import { ChevronDown } from '../icons';

const ClockIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
);

export function TimeField(props: { value: string; onChange: (t: string) => void; error?: string | null }) {
  const id = useId();
  const shown = isValidTime(props.value) ? formatTimeOfDay(props.value) : 'Choose time';
  return (
    <div className="field">
      <label htmlFor={id} className="field-label">
        Time
      </label>
      <div className={`select-wrap date-wrap${props.error ? ' invalid' : ''}`}>
        <span className="select-icon">
          <ClockIcon />
        </span>
        <span className={`date-display${isValidTime(props.value) ? '' : ' placeholder'}`} aria-hidden="true">
          {shown}
        </span>
        <ChevronDown className="select-chev" />
        <input
          id={id}
          className="date-input-overlay"
          type="time"
          value={props.value}
          aria-label={`Time of purchase: ${shown}`}
          onChange={(e) => props.onChange(e.target.value.slice(0, 5))}
        />
      </div>
      {props.error && <div className="field-error">{props.error}</div>}
    </div>
  );
}
