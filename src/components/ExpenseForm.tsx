/**
 * The expense fields shared by Log Expense and Edit Expense:
 * amount, category tiles (+ More), payment method, date and remarks.
 * Inline "Add New" opens the same sheets as Settings and keeps everything else as typed.
 */
import { useState } from 'react';
import type { Category, PaymentMethod } from '../domain/types';
import type { DateOnly } from '../lib/dates';
import { MAX_REMARKS_LENGTH } from '../services/transactions';
import { CategorySheet } from './CategorySheet';
import { AmountField } from './form/AmountField';
import { CategoryGrid } from './form/CategoryGrid';
import { DateField } from './form/DateField';
import { PaymentSelect } from './form/PaymentSelect';
import { TextField } from './form/TextField';
import { TimeField } from './form/TimeField';
import { PaymentSheet } from './PaymentSheet';

export interface ExpenseFields {
  amountText: string;
  categoryId: string | null;
  paymentMethodId: string | null;
  date: DateOnly;
  /** 'HH:MM' or '' when not chosen. */
  time: string;
  remarks: string;
}

export function ExpenseForm(props: {
  fields: ExpenseFields;
  onChange: (patch: Partial<ExpenseFields>) => void;
  activeCategories: Category[];
  activePaymentMethods: PaymentMethod[];
  archivedCategory?: Category | null;
  archivedPaymentMethod?: PaymentMethod | null;
  paymentNote?: string | null;
  today: DateOnly;
  showAmountError: boolean;
  /** Hide the Date field (recurring templates use "Recurs On" instead). */
  hideDate?: boolean;
  /** Show the Time field (back-dated new logs, and always when editing). */
  showTime?: boolean;
  timeError?: string | null;
  /** Shown instead of the Date field when hideDate is set (e.g. "Recurs On"). */
  dateSlot?: React.ReactNode;
  /** Templates (recurring/favourites): a required Name shown beside Remarks. */
  nameField?: { label: string; value: string; onChange: (v: string) => void; error?: string | null; maxLength: number };
}) {
  const { fields, onChange } = props;
  const [sheet, setSheet] = useState<'category' | 'payment' | null>(null);

  return (
    <>
      <AmountField value={fields.amountText} onChange={(amountText) => onChange({ amountText })} showError={props.showAmountError} />

      <div className="field">
        <span className="field-label" id="cat-label">
          Category
        </span>
        <CategoryGrid
          active={props.activeCategories}
          selectedId={fields.categoryId}
          selectedArchived={props.archivedCategory}
          onSelect={(categoryId) => onChange({ categoryId })}
          onAddNew={() => setSheet('category')}
        />
        {props.archivedCategory && props.archivedCategory.id === fields.categoryId && (
          <div className="field-note">“{props.archivedCategory.name}” is archived. It is kept for this record.</div>
        )}
      </div>

      <PaymentSelect
        active={props.activePaymentMethods}
        value={fields.paymentMethodId}
        archivedCurrent={props.archivedPaymentMethod}
        onChange={(paymentMethodId) => onChange({ paymentMethodId })}
        onAddNew={() => setSheet('payment')}
        note={props.paymentNote}
      />

      {props.hideDate && props.dateSlot}
      {!props.hideDate && (
        <div className={props.showTime ? 'field-row' : undefined}>
          <DateField value={fields.date} today={props.today} onChange={(date) => onChange({ date })} />
          {props.showTime && <TimeField value={fields.time} onChange={(time) => onChange({ time })} error={props.timeError} />}
        </div>
      )}

      {props.nameField ? (
        <div className="field-row">
          <TextField
            label={props.nameField.label}
            value={props.nameField.value}
            onChange={props.nameField.onChange}
            placeholder="Required"
            maxLength={props.nameField.maxLength}
            error={props.nameField.error}
          />
          <TextField
            label="Remarks"
            value={fields.remarks}
            onChange={(remarks) => onChange({ remarks })}
            placeholder="Optional"
            maxLength={MAX_REMARKS_LENGTH}
          />
        </div>
      ) : (
        <TextField
          label="Remarks"
          value={fields.remarks}
          onChange={(remarks) => onChange({ remarks })}
          placeholder="Optional"
          maxLength={MAX_REMARKS_LENGTH}
        />
      )}

      {sheet === 'category' && (
        <CategorySheet
          category={null}
          activeCategories={props.activeCategories}
          onClose={() => setSheet(null)}
          onSaved={(c) => onChange({ categoryId: c.id })}
        />
      )}
      {sheet === 'payment' && (
        <PaymentSheet method={null} onClose={() => setSheet(null)} onSaved={(p) => onChange({ paymentMethodId: p.id })} />
      )}
    </>
  );
}
