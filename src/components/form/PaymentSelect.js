import { jsx as _jsx } from "react/jsx-runtime";
import { CardIcon } from '../icons';
import { Dropdown } from './Dropdown';
export function PaymentSelect(props) {
    const options = [
        ...(props.archivedCurrent ? [{ value: props.archivedCurrent.id, label: props.archivedCurrent.name, hint: '(archived)' }] : []),
        ...props.active.map((p) => ({ value: p.id, label: p.name })),
    ];
    return (_jsx(Dropdown, { label: "Payment Method", value: props.value, options: options, onChange: props.onChange, placeholder: "Choose a payment method", icon: _jsx(CardIcon, {}), action: { label: 'Add New Payment Method', onSelect: props.onAddNew }, note: props.note }));
}
