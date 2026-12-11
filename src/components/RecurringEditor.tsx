/**
 * The one recurring-expense form, used by Log → Recurring (Monthly) and by
 * Settings → Add / Edit Recurring Expense, so both behave identically.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import type { RecurringSchedule, ScheduleRule, Transaction } from '../domain/types';
import { getMeta } from '../db/meta';
import { formatYearMonth, yearMonthOf, type DateOnly } from '../lib/dates';
import { newId } from '../lib/ids';
import { formatCents, parseAmount } from '../lib/money';
import { describeError } from '../services/errors';
import {
  applyEdit,
  createSchedule,
  creationPlan,
  describeNext,
  isValidCustomDay,
  MAX_NAME_LENGTH,
  nextScheduledDate,
  updateSchedule,
  type ScheduleInput,
} from '../services/recurring';
import { useDb, useToday } from '../state/AppContext';
import { useLabelLists } from '../state/labelLists';
import { ExpenseForm, type ExpenseFields } from './ExpenseForm';

export interface RecurringFormState {
  amountText: string;
  categoryId: string | null;
  paymentMethodId: string | null;
  remarks: string;
  /** Whether the user has typed in Remarks (kept for cache compatibility; remarks are never copied from the name). */
  remarksTouched: boolean;
  name: string;
  rule: ScheduleRule;
  dayText: string;
  alsoLog: boolean;
}

export function emptyRecurringState(): RecurringFormState {
  return { amountText: '', categoryId: null, paymentMethodId: null, remarks: '', remarksTouched: false, name: '', rule: 'first', dayText: '', alsoLog: false };
}

export function stateFromSchedule(s: RecurringSchedule): RecurringFormState {
  return {
    amountText: (s.amountCents / 100).toFixed(2),
    categoryId: s.categoryId,
    paymentMethodId: s.paymentMethodId,
    remarks: s.remarks,
    remarksTouched: s.remarks !== s.name,
    name: s.name,
    rule: s.rule,
    dayText: s.customDay ? String(s.customDay) : '',
    alsoLog: false,
  };
}

/** Log-tab form state survives switching tabs (like the New Log draft). */
const cache = new Map<string, RecurringFormState>();
export function clearRecurringCache(key: string) {
  cache.delete(key);
}
export function setRecurringCache(key: string, s: RecurringFormState) {
  cache.set(key, s);
}

const SHORT = (d: DateOnly) => `${Number(d.slice(8))} ${formatYearMonth(yearMonthOf(d)).split(' ')[0]!.slice(0, 3)}`;

export function RecurringEditor(props: {
  mode: 'create' | 'edit';
  schedule?: RecurringSchedule;
  /** Already-handled ledger keys of the schedule (edit mode), for the next-date preview. */
  handled?: Set<string>;
  initial?: RecurringFormState;
  cacheKey?: string;
  saveLabel: string;
  onCreated?: (r: { schedule: RecurringSchedule; generated: Transaction[] }, saved: RecurringFormState) => void;
  onUpdated?: (generated: Transaction[]) => void;
  /** Extra lines under the form (edit mode: last recorded date etc.). */
  children?: React.ReactNode;
}) {
  const db = useDb();
  const today = useToday();
  const lists = useLabelLists();
  const lastPm = useLiveQuery(() => getMeta<string | null>(db, 'lastPaymentMethodId'), [db]);
  const [st, setSt] = useState<RecurringFormState>(
    () => (props.cacheKey && cache.get(props.cacheKey)) || props.initial || (props.schedule ? stateFromSchedule(props.schedule) : emptyRecurringState()),
  );
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const idRef = useRef(newId());

  const update = (patch: Partial<RecurringFormState>) => {
    setError(null);
    setSt((prev) => {
      const next = { ...prev, ...patch };
      if (props.cacheKey) cache.set(props.cacheKey, next);
      return next;
    });
  };

  const activeCats = lists?.categories.active ?? [];
  const activePms = lists?.paymentMethods.active ?? [];
  const archivedCat = lists?.categories.archived.find((c) => c.id === st.categoryId) ?? null;
  const archivedPm = lists?.paymentMethods.archived.find((p) => p.id === st.paymentMethodId) ?? null;
  let paymentId = st.paymentMethodId;
  if (lists && lastPm !== undefined && !paymentId) paymentId = activePms.some((p) => p.id === lastPm) ? lastPm! : (activePms[0]?.id ?? null);

  const amount = parseAmount(st.amountText);
  const day = Number(st.dayText);
  const dayOk = st.rule !== 'custom' || isValidCustomDay(day);
  const customDay = st.rule === 'custom' && dayOk ? day : undefined;
  const nameOk = st.name.trim().length > 0;
  const refsOk = !!st.categoryId && !archivedCat && !!paymentId && !archivedPm;
  const valid = amount.ok && nameOk && dayOk && refsOk;

  // Preview of what saving will do.
  let nextLine = '';
  let plan: ReturnType<typeof creationPlan> | null = null;
  if (dayOk) {
    if (props.mode === 'create') {
      plan = creationPlan(st.rule, customDay, today, st.alsoLog);
      nextLine = plan.isToday ? 'Due today: it will be logged when you save' : `Next: ${describeNext(plan.next, today)}`;
    } else if (props.schedule) {
      if (props.schedule.status === 'paused') nextLine = 'Paused';
      else {
        const input: ScheduleInput = {
          name: st.name || props.schedule.name,
          amountCents: amount.ok ? amount.cents : props.schedule.amountCents,
          categoryId: st.categoryId ?? props.schedule.categoryId,
          paymentMethodId: paymentId ?? props.schedule.paymentMethodId,
          remarks: st.remarks,
          rule: st.rule,
          customDay,
        };
        const after = { ...applyEdit(props.schedule, input, today, 0), needsReview: false, gaps: props.schedule.gaps.map((g) => (g.to === undefined && g.reason === 'blocked' ? { ...g, to: today } : g)) };
        const n = nextScheduledDate(after, props.handled ?? new Set(), today);
        nextLine = n ? `Next: ${describeNext(n, today)}` : '';
      }
    }
  }

  const fields: ExpenseFields = {
    amountText: st.amountText,
    categoryId: st.categoryId,
    paymentMethodId: paymentId,
    date: today,
    time: '',
    remarks: st.remarks,
  };

  const save = async () => {
    if (savingRef.current) return;
    setTouched(true);
    if (!valid || !amount.ok) {
      if (!nameOk) setError('Give this recurring expense a name');
      else if (!dayOk) setError('Enter a day from 1 to 31');
      return;
    }
    savingRef.current = true;
    setSaving(true);
    const input: ScheduleInput = {
      name: st.name,
      amountCents: amount.cents,
      categoryId: st.categoryId!,
      paymentMethodId: paymentId!,
      remarks: st.remarks,
      rule: st.rule,
      customDay,
    };
    try {
      if (props.mode === 'create') {
        const saved = { ...st, paymentMethodId: paymentId };
        const r = await createSchedule(db, input, { alsoLogThisMonth: !!plan?.passed && st.alsoLog, id: idRef.current });
        idRef.current = newId();
        if (props.cacheKey) cache.delete(props.cacheKey);
        setSt({ ...emptyRecurringState(), paymentMethodId: paymentId });
        setTouched(false);
        props.onCreated?.(r, saved);
      } else if (props.schedule) {
        const gen = await updateSchedule(db, props.schedule.id, input);
        props.onUpdated?.(gen);
      }
    } catch (e) {
      setError(describeError(e));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const recursOn = (
    <div className="field recurs-field">
      <div className="field-label-row">
        <span className="field-label" id="recurs-label">
          Recurs On
        </span>
        {st.rule === 'custom' && (
          <label className="day-input-wrap">
            <span>Day</span>
            <input
              className="day-input"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={2}
              value={st.dayText}
              placeholder="1–31"
              aria-label="Day of the month (1 to 31)"
              aria-invalid={touched && !dayOk}
              onChange={(e) => update({ dayText: e.target.value.replace(/\D/g, '').slice(0, 2) })}
            />
          </label>
        )}
      </div>
      <div className="segmented seg-3" role="radiogroup" aria-labelledby="recurs-label">
        {(
          [
            ['first', '1st of month'],
            ['last', 'Last day'],
            ['custom', 'Custom day'],
          ] as const
        ).map(([r, label]) => (
          <button key={r} type="button" role="radio" aria-checked={st.rule === r} aria-pressed={st.rule === r} onClick={() => update({ rule: r })}>
            {label}
          </button>
        ))}
      </div>
      <div className="recurs-note">
        {!dayOk && st.dayText !== '' ? (
          <span className="field-error">Enter a day from 1 to 31</span>
        ) : (
          <>
            <span>{nextLine}</span>
            {st.rule === 'custom' && day >= 29 && day <= 31 && <span className="muted"> · shorter months use their last day</span>}
          </>
        )}
      </div>
      {props.mode === 'create' && plan?.passed && (
        <label className="check-inline">
          <input type="checkbox" checked={st.alsoLog} onChange={(e) => update({ alsoLog: e.target.checked })} />
          <span>
            Also log this month’s expense ({SHORT(plan.thisMonth)})
            <span className="muted"> · existing logs aren’t checked</span>
          </span>
        </label>
      )}
    </div>
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      noValidate
    >
      <ExpenseForm
        fields={fields}
        onChange={(p) =>
          update({
            ...(p.amountText !== undefined ? { amountText: p.amountText } : {}),
            ...(p.categoryId !== undefined ? { categoryId: p.categoryId } : {}),
            ...(p.paymentMethodId !== undefined ? { paymentMethodId: p.paymentMethodId } : {}),
            ...(p.remarks !== undefined ? { remarks: p.remarks, remarksTouched: true } : {}),
          })
        }
        activeCategories={activeCats}
        activePaymentMethods={activePms}
        archivedCategory={archivedCat}
        archivedPaymentMethod={archivedPm}
        today={today}
        showAmountError={touched}
        hideDate
        dateSlot={recursOn}
        nameField={{
          label: 'Name',
          value: st.name,
          maxLength: MAX_NAME_LENGTH,
          error: touched && !nameOk ? 'Required' : null,
          onChange: (name) => update({ name }),
        }}
      />
      {(archivedCat || archivedPm) && <div className="field-note">Choose an active {archivedCat ? 'category' : 'payment method'} to keep this recurring.</div>}
      {amount.ok && <p className="annual-line">{formatCents(amount.cents * 12)} a year (12 monthly payments)</p>}
      {props.children}
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving || !valid}>
          {saving ? 'Saving…' : props.saveLabel}
        </button>
      </div>
    </form>
  );
}
