/** Edit Expense: same fields as logging, for an existing record. Same ID and logging time are kept. */
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { ExpenseForm, type ExpenseFields } from '../components/ExpenseForm';
import { SubpageHeader } from '../components/SubpageHeader';
import type { Transaction } from '../domain/types';
import { formatRelativeTimestamp, isValidTime } from '../lib/dates';
import { formatCents, parseAmount } from '../lib/money';
import { addNavigationGuard, goBack, navigate, useLocation } from '../router';
import { describeError } from '../services/errors';
import { deleteTransaction, effectiveTime, restoreTransaction, updateTransaction } from '../services/transactions';
import { useDb, useToday } from '../state/AppContext';
import { useLabelLists } from '../state/labelLists';
import { confirmDialog } from '../ui/Dialog';
import { showToast } from '../ui/Toast';

export function EditExpense({ id }: { id: string }) {
  const db = useDb();
  const today = useToday();
  const loc = useLocation();
  const from = (loc.state as { from?: string } | undefined)?.from ?? '/';
  const lists = useLabelLists();
  const original = useLiveQuery(async () => (await db.transactions.get(id)) ?? null, [db, id]);
  const scheduleId = original?.scheduleId;
  const schedule = useLiveQuery(async () => (scheduleId ? ((await db.schedules.get(scheduleId)) ?? null) : null), [db, scheduleId]);
  const [fields, setFields] = useState<ExpenseFields | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadedRef = useRef<Transaction | null>(null);

  useEffect(() => {
    if (original && !loadedRef.current) {
      loadedRef.current = original;
      setFields({
        amountText: (original.amountCents / 100).toFixed(2),
        categoryId: original.categoryId,
        paymentMethodId: original.paymentMethodId,
        date: original.transactionDate,
        time: effectiveTime(original) ?? '',
        remarks: original.remarks,
      });
    }
  }, [original]);

  const base = loadedRef.current;
  const amount = fields ? parseAmount(fields.amountText) : null;
  const changed =
    !!base &&
    !!fields &&
    (!amount?.ok ||
      amount.cents !== base.amountCents ||
      fields.categoryId !== base.categoryId ||
      fields.paymentMethodId !== base.paymentMethodId ||
      fields.date !== base.transactionDate ||
      fields.time !== (effectiveTime(base) ?? '') ||
      fields.remarks.trim() !== base.remarks);

  const changedRef = useRef(false);
  changedRef.current = changed && !saving;
  useEffect(
    () =>
      addNavigationGuard(() =>
        changedRef.current ? window.confirm('Discard your changes to this expense?') : true,
      ),
    [],
  );

  if (original === undefined || !lists) {
    return (
      <main className="page">
        <SubpageHeader title="Edit Expense" fallback={from} />
      </main>
    );
  }
  if (original === null && !loadedRef.current) {
    return (
      <main className="page">
        <SubpageHeader title="Edit Expense" fallback={from} />
        <div className="empty">This expense no longer exists. It may have been deleted.</div>
      </main>
    );
  }
  if (!fields || !base) return null;

  const archivedCategory = lists.categories.archived.find((c) => c.id === base.categoryId) ?? null;
  const archivedPm = lists.paymentMethods.archived.find((p) => p.id === base.paymentMethodId) ?? null;
  const timeOk = fields.time === '' || isValidTime(fields.time);
  const valid = !!amount?.ok && !!fields.categoryId && !!fields.paymentMethodId && timeOk;

  const save = async () => {
    if (!valid || !amount?.ok || saving) return;
    setSaving(true);
    setError(null);
    try {
      await updateTransaction(db, base.id, {
        amountCents: amount.cents,
        categoryId: fields.categoryId!,
        paymentMethodId: fields.paymentMethodId!,
        transactionDate: fields.date,
        transactionTime: fields.time || null,
        remarks: fields.remarks,
      });
      changedRef.current = false;
      showToast({ message: 'Changes saved', durationMs: 3000 });
      goBack(from);
    } catch (e) {
      setError(describeError(e));
      setSaving(false);
    }
  };

  const remove = async () => {
    const cat = lists.categories.active.concat(lists.categories.archived).find((c) => c.id === base.categoryId);
    const ok = await confirmDialog({
      title: 'Delete this expense?',
      message: `${cat?.name ?? 'Expense'} ${formatCents(base.amountCents)} will be removed from all totals. You can undo right after.`,
      confirmLabel: 'Delete Expense',
      danger: true,
    });
    if (!ok) return;
    try {
      const removed = await deleteTransaction(db, base.id);
      changedRef.current = false;
      showToast({
        message: 'Expense deleted',
        actionLabel: 'Undo',
        onAction: async () => {
          try {
            await restoreTransaction(db, removed);
            showToast({ message: 'Expense restored', durationMs: 3000 });
          } catch (e) {
            showToast({ message: describeError(e), tone: 'error' });
          }
        },
      });
      goBack(from);
    } catch (e) {
      setError(describeError(e));
    }
  };

  return (
    <main className="page">
      <SubpageHeader
        title="Edit Expense"
        fallback={from}
        right={
          <span className="header-actions">
            <button
              type="button"
              className="header-link"
              aria-label="Save as Favourite"
              onClick={() => navigate(`/settings/favourites/new?fromTx=${encodeURIComponent(base.id)}`)}
              disabled={saving}
            >
              ☆ Favourite
            </button>
            <button type="button" className="header-danger" onClick={remove} disabled={saving}>
              Delete
            </button>
          </span>
        }
      />
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <ExpenseForm
          fields={fields}
          onChange={(p) => {
            setError(null);
            setFields({ ...fields, ...p });
          }}
          activeCategories={lists.categories.active}
          activePaymentMethods={lists.paymentMethods.active}
          archivedCategory={archivedCategory}
          archivedPaymentMethod={archivedPm}
          today={today}
          showAmountError
          showTime
          timeError={timeOk ? null : 'Choose a valid time'}
        />
        <p className="meta-line">
          Logged {formatRelativeTimestamp(base.loggedAt, today)}
          {base.source === 'recurring' && !schedule ? ' · created automatically by a recurring expense' : ''}
        </p>
        {base.source === 'recurring' && schedule && (
          <p className="meta-line">
            From recurring “{schedule.name}”
            {schedule.status !== 'deleted' ? (
              <>
                {' · '}
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => navigate(`/settings/recurring/edit?id=${encodeURIComponent(schedule.id)}`)}
                >
                  Edit recurring ›
                </button>
              </>
            ) : (
              ' (deleted)'
            )}
          </p>
        )}
        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={!valid || !changed || saving}>
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </form>
    </main>
  );
}
