import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * The expense fields shared by Log Expense and Edit Expense:
 * amount, category tiles (+ More), payment method, date and remarks.
 * Inline "Add New" opens the same sheets as Settings and keeps everything else as typed.
 */
import { useState } from 'react';
import { MAX_REMARKS_LENGTH } from '../services/transactions';
import { CategorySheet } from './CategorySheet';
import { AmountField } from './form/AmountField';
import { CategoryGrid } from './form/CategoryGrid';
import { DateField } from './form/DateField';
import { PaymentSelect } from './form/PaymentSelect';
import { TextField } from './form/TextField';
import { TimeField } from './form/TimeField';
import { PaymentSheet } from './PaymentSheet';
export function ExpenseForm(props) {
    const { fields, onChange } = props;
    const [sheet, setSheet] = useState(null);
    return (_jsxs(_Fragment, { children: [_jsx(AmountField, { value: fields.amountText, onChange: (amountText) => onChange({ amountText }), showError: props.showAmountError }), _jsxs("div", { className: "field", children: [_jsx("span", { className: "field-label", id: "cat-label", children: "Category" }), _jsx(CategoryGrid, { active: props.activeCategories, selectedId: fields.categoryId, selectedArchived: props.archivedCategory, onSelect: (categoryId) => onChange({ categoryId }), onAddNew: () => setSheet('category') }), props.archivedCategory && props.archivedCategory.id === fields.categoryId && (_jsxs("div", { className: "field-note", children: ["\u201C", props.archivedCategory.name, "\u201D is archived. It is kept for this record."] }))] }), _jsx(PaymentSelect, { active: props.activePaymentMethods, value: fields.paymentMethodId, archivedCurrent: props.archivedPaymentMethod, onChange: (paymentMethodId) => onChange({ paymentMethodId }), onAddNew: () => setSheet('payment'), note: props.paymentNote }), props.hideDate && props.dateSlot, !props.hideDate && (_jsxs("div", { className: props.showTime ? 'field-row' : undefined, children: [_jsx(DateField, { value: fields.date, today: props.today, onChange: (date) => onChange({ date }) }), props.showTime && _jsx(TimeField, { value: fields.time, onChange: (time) => onChange({ time }), error: props.timeError })] })), props.nameField ? (_jsxs("div", { className: "field-row", children: [_jsx(TextField, { label: props.nameField.label, value: props.nameField.value, onChange: props.nameField.onChange, placeholder: "Required", maxLength: props.nameField.maxLength, error: props.nameField.error }), _jsx(TextField, { label: "Remarks", value: fields.remarks, onChange: (remarks) => onChange({ remarks }), placeholder: "Optional", maxLength: MAX_REMARKS_LENGTH })] })) : (_jsx(TextField, { label: "Remarks", value: fields.remarks, onChange: (remarks) => onChange({ remarks }), placeholder: "Optional", maxLength: MAX_REMARKS_LENGTH })), sheet === 'category' && (_jsx(CategorySheet, { category: null, activeCategories: props.activeCategories, onClose: () => setSheet(null), onSaved: (c) => onChange({ categoryId: c.id }) })), sheet === 'payment' && (_jsx(PaymentSheet, { method: null, onClose: () => setSheet(null), onSaved: (p) => onChange({ paymentMethodId: p.id }) }))] }));
}
