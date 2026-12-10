/** Time of the purchase. Tapping opens the iPhone time picker. */
import { useId } from 'react';
import { formatTimeOfDay, isValidTime } from '../../lib/dates';

const ClockIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
);

export function TimeField(props: { value: string; onChange: (t: string) => void; error?: string | null }) {
  const id = useId();
  const has = isValidTime(props.value);
  const shown = has ? formatTimeOfDay(props.value) : 'Optional';
  return (
    <div className="field">
      <div className="field-label-row">
        <label htmlFor={id} className="field-label">
          Time
        </label>
        {has && (
          <button type="button" className="clear-btn" onClick={() => props.onChange('')}>
            Clear
          </button>
        )}
      </div>
      <div className={`select-wrap date-wrap${props.error ? ' invalid' : ''}`}>
        <span className="select-icon">
          <ClockIcon />
        </span>
        <span className={`date-display${has ? '' : ' placeholder'}`} aria-hidden="true">
          {shown}
        </span>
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
