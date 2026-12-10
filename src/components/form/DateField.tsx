/** Purchase date. Shows "Today" etc.; tapping opens the iPhone date picker. No future dates. */
import { useId } from 'react';
import { formatPickerDate, isValidDate, type DateOnly } from '../../lib/dates';
import { CalendarIcon, ChevronDown } from '../icons';

export function DateField(props: { value: DateOnly; today: DateOnly; onChange: (d: DateOnly) => void; label?: string }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id} className="field-label">
        {props.label ?? 'Date'}
      </label>
      <div className="select-wrap date-wrap">
        <CalendarIcon className="select-icon" />
        <span className="date-display" aria-hidden="true">
          {formatPickerDate(props.value, props.today)}
        </span>
        <ChevronDown className="select-chev" />
        <input
          id={id}
          className="date-input-overlay"
          type="date"
          max={props.today}
          value={props.value}
          aria-label={`${props.label ?? 'Date'}: ${formatPickerDate(props.value, props.today)}`}
          onChange={(e) => {
            const v = e.target.value;
            // Clearing the picker or choosing a future day falls back to today.
            if (!v || !isValidDate(v)) props.onChange(props.today);
            else props.onChange(v > props.today ? props.today : v);
          }}
        />
      </div>
    </div>
  );
}
