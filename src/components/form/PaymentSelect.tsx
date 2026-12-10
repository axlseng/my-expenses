/** Payment method dropdown, ending with "+ Add New Payment Method". */
import type { PaymentMethod } from '../../domain/types';
import { CardIcon } from '../icons';
import { Dropdown } from './Dropdown';

export function PaymentSelect(props: {
  active: PaymentMethod[];
  value: string | null;
  /** Archived method already assigned to an old record, shown so it isn't silently changed. */
  archivedCurrent?: PaymentMethod | null;
  onChange: (id: string) => void;
  onAddNew: () => void;
  note?: string | null;
}) {
  const options = [
    ...(props.archivedCurrent ? [{ value: props.archivedCurrent.id, label: props.archivedCurrent.name, hint: '(archived)' }] : []),
    ...props.active.map((p) => ({ value: p.id, label: p.name })),
  ];
  return (
    <Dropdown
      label="Payment Method"
      value={props.value}
      options={options}
      onChange={props.onChange}
      placeholder="Choose a payment method"
      icon={<CardIcon />}
      action={{ label: 'Add New Payment Method', onSelect: props.onAddNew }}
      note={props.note}
    />
  );
}
