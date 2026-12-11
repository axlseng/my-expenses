/** Settings → Manage Favourite Expenses (reorderable list, add and edit pages). */
import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { ExpenseForm, type ExpenseFields } from '../components/ExpenseForm';
import { ReorderList } from '../components/ReorderList';
import { SubpageHeader } from '../components/SubpageHeader';
import { TransactionRow } from '../components/TransactionRow';
import type { Favourite } from '../domain/types';
import { getMeta } from '../db/meta';
import { formatCents, parseAmount } from '../lib/money';
import { goBack, navigate, useLocation } from '../router';
import { describeError } from '../services/errors';
import {
  addFavourite,
  deleteFavourite,
  favouriteProblem,
  listFavourites,
  MAX_FAVOURITE_NAME,
  reorderFavourites,
  updateFavourite,
} from '../services/favourites';
import { timeOfTimestamp } from '../lib/dates';
import { now } from '../lib/clock';
import { useDb, useToday } from '../state/AppContext';
import { useLabelLists } from '../state/labelLists';
import { UNKNOWN_CATEGORY, UNKNOWN_PAYMENT, useLookups } from '../state/lookups';
import { confirmDialog } from '../ui/Dialog';
import { showToast } from '../ui/Toast';

export function ManageFavourites() {
  const db = useDb();
  const lookups = useLookups();
  const favs = useLiveQuery(() => listFavourites(db), [db]);
  return (
    <main className="page">
      <SubpageHeader title="Manage Favourite Expenses" fallback="/settings" />
      <button type="button" className="btn btn-primary" onClick={() => navigate('/settings/favourites/new')}>
        ＋ Add Favourite Expense
      </button>
      <p className="hint">⠿ Drag and drop to reorder. Log → Favourites uses the same order.</p>
      {favs && favs.length === 0 && <div className="empty">No favourites yet. Save the expenses you log often, like your MRT ride or lunch.</div>}
      {favs && (
        <ReorderList
          items={favs}
          getId={(f) => f.id}
          getLabel={(f) => f.name}
          onReorder={(ids) => reorderFavourites(db, ids).catch((e) => showToast({ message: describeError(e), tone: 'error' }))}
          renderRow={(f) => {
            const cat = lookups.categories.get(f.categoryId) ?? UNKNOWN_CATEGORY;
            const pm = lookups.paymentMethods.get(f.paymentMethodId) ?? UNKNOWN_PAYMENT;
            const problem = favouriteProblem(f, lookups);
            return (
              <button type="button" className="sched-row" onClick={() => navigate(`/settings/favourites/edit?id=${encodeURIComponent(f.id)}`)} aria-label={`Edit ${f.name}`}>
                <span className="tx-emoji" aria-hidden="true">
                  {cat.emoji || '•'}
                </span>
                <span className="sched-main">
                  <span className="sched-name">{f.name}</span>
                  <span className="tx-sub">{cat.name}</span>
                  <span className="tx-sub muted">{pm.name}</span>
                  {problem && <span className="fav-flag">⚠ Needs review</span>}
                </span>
                <span className="sched-right">
                  <span className="tx-amount">{formatCents(f.amountCents)}</span>
                  <span className="pencil" aria-hidden="true">
                    ✎
                  </span>
                </span>
              </button>
            );
          }}
        />
      )}
    </main>
  );
}

interface FavState {
  name: string;
  amountText: string;
  categoryId: string | null;
  paymentMethodId: string | null;
  remarks: string;
  remarksTouched: boolean;
}

function FavouriteForm(props: { favourite?: Favourite; initial?: Partial<FavState>; title: string }) {
  const db = useDb();
  const today = useToday();
  const lists = useLabelLists();
  const lookups = useLookups();
  const lastPm = useLiveQuery(() => getMeta<string | null>(db, 'lastPaymentMethodId'), [db]);
  const f = props.favourite;
  const [st, setSt] = useState<FavState>(() => ({
    name: f?.name ?? '',
    amountText: f ? (f.amountCents / 100).toFixed(2) : '',
    categoryId: f?.categoryId ?? null,
    paymentMethodId: f?.paymentMethodId ?? null,
    remarks: f?.remarks ?? '',
    remarksTouched: f ? f.remarks !== f.name : false,
    ...props.initial,
  }));
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  if (!lists) return null;
  const activeCats = lists.categories.active;
  const activePms = lists.paymentMethods.active;
  const archivedCat = lists.categories.archived.find((c) => c.id === st.categoryId) ?? null;
  const archivedPm = lists.paymentMethods.archived.find((p) => p.id === st.paymentMethodId) ?? null;
  let paymentId = st.paymentMethodId;
  if (!paymentId && lastPm !== undefined) paymentId = activePms.some((p) => p.id === lastPm) ? lastPm! : (activePms[0]?.id ?? null);
  const amount = parseAmount(st.amountText);
  const nameOk = st.name.trim() !== '';
  const valid = amount.ok && nameOk && !!st.categoryId && !archivedCat && !!paymentId && !archivedPm;

  const fields: ExpenseFields = { amountText: st.amountText, categoryId: st.categoryId, paymentMethodId: paymentId, date: today, time: '', remarks: st.remarks };
  const set = (p: Partial<FavState>) => {
    setError(null);
    setSt((s) => ({ ...s, ...p }));
  };

  const save = async () => {
    if (savingRef.current) return;
    setTouched(true);
    if (!valid || !amount.ok) return;
    savingRef.current = true;
    setSaving(true);
    const input = { name: st.name, amountCents: amount.cents, categoryId: st.categoryId!, paymentMethodId: paymentId!, remarks: st.remarks };
    try {
      if (f) {
        await updateFavourite(db, f.id, input);
        showToast({ message: 'Favourite saved. Past expenses are unchanged.' });
      } else {
        await addFavourite(db, input);
        showToast({ message: `“${input.name.trim()}” added to favourites` });
      }
      goBack('/settings/favourites');
    } catch (e) {
      setError(describeError(e));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  // Sample of how a logged expense will look (not stored).
  const sample =
    amount.ok && st.categoryId && paymentId
      ? {
          id: 'preview',
          amountCents: amount.cents,
          categoryId: st.categoryId,
          paymentMethodId: paymentId,
          transactionDate: today,
          transactionTime: timeOfTimestamp(now()),
          loggedAt: now(),
          updatedAt: now(),
          remarks: st.remarks.trim(),
          source: 'favourite' as const,
        }
      : null;

  return (
    <main className="page">
      <SubpageHeader
        title={props.title}
        fallback="/settings/favourites"
        right={
          f ? (
            <button
              type="button"
              className="header-danger"
              onClick={async () => {
                const ok = await confirmDialog({
                  title: `Delete “${f.name}”?`,
                  message: 'Only the favourite is removed. Expenses you logged with it stay.',
                  confirmLabel: 'Delete Favourite Expense',
                  danger: true,
                });
                if (!ok) return;
                try {
                  await deleteFavourite(db, f.id);
                  showToast({ message: `“${f.name}” deleted` });
                  goBack('/settings/favourites');
                } catch (e) {
                  showToast({ message: describeError(e), tone: 'error' });
                }
              }}
            >
              Delete
            </button>
          ) : undefined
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
          onChange={(p) =>
            set({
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
          nameField={{
            label: 'Name',
            value: st.name,
            maxLength: MAX_FAVOURITE_NAME,
            error: touched && !nameOk ? 'Required' : null,
            onChange: (name) => set(st.remarksTouched ? { name } : { name, remarks: name }),
          }}
        />
        {(archivedCat || archivedPm) && <div className="field-note">Choose an active {archivedCat ? 'category' : 'payment method'} to use this favourite.</div>}
        {sample && (
          <div className="fav-preview" aria-label="Preview of a logged expense">
            <span className="annual-line">Preview (not saved)</span>
            <div className="fav-preview-row" aria-hidden="true">
              <TransactionRow tx={sample} lookups={lookups} today={today} onOpen={() => {}} />
            </div>
          </div>
        )}
        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={!valid || saving}>
            {saving ? 'Saving…' : f ? 'Save Changes' : 'Save Favourite'}
          </button>
        </div>
      </form>
    </main>
  );
}

export function AddFavourite() {
  const db = useDb();
  const { query } = useLocation();
  const fromTx = query.get('fromTx');
  const tx = useLiveQuery(async () => (fromTx ? ((await db.transactions.get(fromTx)) ?? null) : null), [db, fromTx]);
  if (fromTx && tx === undefined) return null;
  const initial: Partial<FavState> | undefined = tx
    ? {
        name: tx.remarks,
        amountText: (tx.amountCents / 100).toFixed(2),
        categoryId: tx.categoryId,
        paymentMethodId: tx.paymentMethodId,
        remarks: tx.remarks,
        remarksTouched: false,
      }
    : undefined;
  return <FavouriteForm key={fromTx ?? 'new'} title="Add Favourite Expense" initial={initial} />;
}

export function EditFavourite() {
  const db = useDb();
  const { query } = useLocation();
  const id = query.get('id') ?? '';
  const f = useLiveQuery(async () => (await db.favourites.get(id)) ?? null, [db, id]);
  if (f === undefined) return null;
  if (!f)
    return (
      <main className="page">
        <SubpageHeader title="Edit Favourite Expense" fallback="/settings/favourites" />
        <div className="empty">This favourite no longer exists.</div>
      </main>
    );
  return <FavouriteForm key={f.id} title="Edit Favourite Expense" favourite={f} />;
}
