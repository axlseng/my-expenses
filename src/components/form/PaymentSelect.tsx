/** Payment method dropdown (native picker on iPhone), ending with "+ Add New Payment Method". */
import { useId } from 'react';
import type { PaymentMethod } from '../../domain/types';
import { CardIcon, ChevronDown } from '../icons';

const ADD = '__add_new__';

export function PaymentSelect(props: {
  active: PaymentMethod[];
  value: string | null;
  /** Archived method already assigned to an old record, shown so it isn't silently changed. */
  archivedCurrent?: PaymentMethod | null;
  onChange: (id: string) => void;
  onAddNew: () => void;
  note?: string | null;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id} className="field-label">
        Payment Method
      </label>
      <div className="select-wrap">
        <CardIcon className="select-icon" />
        <select
          id={id}
          className="select"
          value={props.value ?? ''}
          onChange={(e) => {
            if (e.target.value === ADD) {
              e.target.value = props.value ?? '';
              props.onAddNew();
            } else props.onChange(e.target.value);
          }}
        >
          {!props.value && <option value="">Choose a payment method</option>}
          {props.archivedCurrent && (
            <option value={props.archivedCurrent.id}>{props.archivedCurrent.name} (archived)</option>
          )}
          {props.active.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
          <option value={ADD}>＋ Add New Payment Method</option>
        </select>
        <ChevronDown className="select-chev" />
      </div>
      {props.note && <div className="field-note">{props.note}</div>}
    </div>
  );
}
