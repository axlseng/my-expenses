import { useId } from 'react';
import { parseAmount, parseErrorMessage } from '../../lib/money';

/** Large amount box. Opens the decimal keypad on iPhone. Stores the typed text; parent parses. */
export function AmountField(props: {
  value: string;
  onChange: (text: string) => void;
  label?: string;
  showError: boolean;
  autoFocus?: boolean;
}) {
  const id = useId();
  const parsed = parseAmount(props.value);
  const error = props.showError && !parsed.ok && props.value.trim() !== '' ? parseErrorMessage(parsed.reason) : null;
  return (
    <div className="amount-card">
      <label htmlFor={id} className="amount-label">
        {props.label ?? 'Amount'}
      </label>
      <div className="amount-input-wrap">
        <span className="amount-prefix" aria-hidden="true">
          S$
        </span>
        <input
          id={id}
          className="amount-input"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="done"
          placeholder="0.00"
          value={props.value}
          autoFocus={props.autoFocus}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-err` : undefined}
          onChange={(e) => props.onChange(e.target.value.replace(/[^\d.,]/g, ''))}
          onBlur={() => {
            const p = parseAmount(props.value);
            if (p.ok) props.onChange((p.cents / 100).toFixed(2));
          }}
        />
      </div>
      {error && (
        <div id={`${id}-err`} className="field-error">
          {error}
        </div>
      )}
    </div>
  );
}
