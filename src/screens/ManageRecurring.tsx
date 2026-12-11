/** Settings → Manage Recurring Expenses (list, paused list, add and edit pages). */
import { useLiveQuery } from 'dexie-react-hooks';
import { RecurringEditor } from '../components/RecurringEditor';
import { SubpageHeader } from '../components/SubpageHeader';
import { ChevronRight } from '../components/icons';
import type { RecurringSchedule } from '../domain/types';
import { formatCents } from '../lib/money';
import { goBack, navigate, useLocation } from '../router';
import { describeError } from '../services/errors';
import {
  deleteSchedule,
  describeNext,
  describeNextShort,
  describeRule,
  dueDate,
  listSchedules,
  monthlyScheduledTotal,
  pauseSchedule,
  resumeSchedule,
  undoCreateSchedule,
  type ScheduleView,
} from '../services/recurring';
import { useDb, useToday } from '../state/AppContext';
import { UNKNOWN_CATEGORY, UNKNOWN_PAYMENT, useLookups } from '../state/lookups';
import { confirmDialog } from '../ui/Dialog';
import { showToast } from '../ui/Toast';

function ScheduleRow({ v, onOpen }: { v: ScheduleView; onOpen: () => void }) {
  const lookups = useLookups();
  const today = useToday();
  const s = v.schedule;
  const cat = lookups.categories.get(s.categoryId) ?? UNKNOWN_CATEGORY;
  const pm = lookups.paymentMethods.get(s.paymentMethodId) ?? UNKNOWN_PAYMENT;
  return (
    <button type="button" className="sched-row" onClick={onOpen} aria-label={`Edit ${s.name}`}>
      <span className="tx-emoji" aria-hidden="true">
        {cat.emoji || '•'}
      </span>
      <span className="sched-main">
        <span className="sched-name">{s.name}</span>
        <span className="tx-sub">
          {describeRule(s.rule, s.customDay)}
          {s.status === 'active' && !s.needsReview && v.next && <span className="muted"> · next {describeNextShort(v.next, today)}</span>}
        </span>
        <span className="tx-sub muted">
          {cat.name} · {pm.name}
        </span>
        {s.needsReview && <span className="fav-flag">⚠ Needs review: its category or payment method is archived</span>}
      </span>
      <span className="sched-right">
        <span className="tx-amount">{formatCents(s.amountCents)}</span>
        <span className="pencil" aria-hidden="true">
          ✎
        </span>
      </span>
    </button>
  );
}

export function ManageRecurring() {
  const db = useDb();
  const today = useToday();
  const list = useLiveQuery(() => listSchedules(db, today), [db, today]);
  const active = (list ?? []).filter((v) => v.schedule.status === 'active');
  const paused = (list ?? []).filter((v) => v.schedule.status === 'paused');
  const total = monthlyScheduledTotal(active.map((v) => v.schedule));
  const valid = active.filter((v) => !v.schedule.needsReview).length;
  return (
    <main className="page">
      <SubpageHeader title="Manage Recurring Expenses" fallback="/settings" />
      <button type="button" className="btn btn-primary" onClick={() => navigate('/settings/recurring/new')}>
        ＋ Add Recurring Expense
      </button>
      <section className="card summary-card sched-summary">
        <div className="label">Total recurring expenses per month</div>
        <div className="amount">{formatCents(total)}</div>
        <div className="pct">
          {valid} active recurring expense{valid === 1 ? '' : 's'} · scheduled cost, not actual spending
        </div>
      </section>
      <div className="list-section-head">
        <span>Recurring Expenses</span>
        <span className="count">By scheduled day</span>
      </div>
      {list && active.length === 0 && <div className="empty">No recurring expenses yet. Add one for bills and subscriptions.</div>}
      <ul className="plain-list">
        {active.map((v) => (
          <li key={v.schedule.id}>
            <ScheduleRow v={v} onOpen={() => navigate(`/settings/recurring/edit?id=${encodeURIComponent(v.schedule.id)}`)} />
          </li>
        ))}
      </ul>
      <button type="button" className="group-item archived-link" onClick={() => navigate('/settings/recurring/paused')}>
        <span className="ico">⏸️</span>
        <span>
          <div className="t">Paused Recurring Expenses</div>
          <div className="d">{paused.length} paused</div>
        </span>
        <ChevronRight className="chev" />
      </button>
    </main>
  );
}

export function PausedRecurring() {
  const db = useDb();
  const today = useToday();
  const list = useLiveQuery(() => listSchedules(db, today), [db, today]);
  const paused = (list ?? []).filter((v) => v.schedule.status === 'paused');
  const act = async (fn: () => Promise<unknown>, msg: string) => {
    try {
      await fn();
      showToast({ message: msg });
    } catch (e) {
      showToast({ message: describeError(e), tone: 'error' });
    }
  };
  return (
    <main className="page">
      <SubpageHeader title="Paused Recurring Expenses" fallback="/settings/recurring" />
      <p className="hint">Paused expenses are not logged. Resuming starts from the next scheduled date; paused months are not added.</p>
      {list && paused.length === 0 && <div className="empty">No paused recurring expenses</div>}
      <ul className="plain-list">
        {paused.map((v) => (
          <li key={v.schedule.id} className="paused-item">
            <ScheduleRow v={v} onOpen={() => navigate(`/settings/recurring/edit?id=${encodeURIComponent(v.schedule.id)}`)} />
            <div className="paused-actions">
              <button type="button" className="small-btn" onClick={() => act(() => resumeSchedule(db, v.schedule.id), `“${v.schedule.name}” resumed`)}>
                Resume
              </button>
              <button
                type="button"
                className="small-btn danger"
                onClick={async () => {
                  if (await confirmDelete(v.schedule)) await act(() => deleteSchedule(db, v.schedule.id), `“${v.schedule.name}” deleted`);
                }}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}

function confirmDelete(s: RecurringSchedule) {
  return confirmDialog({
    title: `Delete “${s.name}”?`,
    message: 'It will stop logging from now on. Expenses it already logged stay in your history.',
    confirmLabel: 'Delete Recurring Expense',
    danger: true,
  });
}

export function AddRecurring() {
  const db = useDb();
  const today = useToday();
  return (
    <main className="page">
      <SubpageHeader title="Add Recurring Expense" fallback="/settings/recurring" />
      <RecurringEditor
        mode="create"
        saveLabel="Save Recurring Expense"
        onCreated={(r) => {
          const n = r.generated.length;
          showToast({
            message: n
              ? `Recurring expense saved and ${n === 1 ? 'one expense' : `${n} expenses`} logged`
              : `Recurring expense saved · first one on ${describeNext(dueDate(r.schedule.rule, r.schedule.customDay, r.schedule.startDate.slice(0, 7)), today)}`,
            actionLabel: 'Undo',
            onAction: async () => {
              try {
                await undoCreateSchedule(db, r.schedule.id, r.generated.map((t) => t.id));
                showToast({ message: 'Recurring expense removed' });
              } catch (e) {
                showToast({ message: describeError(e), tone: 'error' });
              }
            },
          });
          goBack('/settings/recurring');
        }}
      />
    </main>
  );
}

export function EditRecurring() {
  const db = useDb();
  const today = useToday();
  const { query } = useLocation();
  const id = query.get('id') ?? '';
  const data = useLiveQuery(async () => {
    const s = await db.schedules.get(id);
    const handled = new Set((await db.occurrences.where('scheduleId').equals(id).toArray()).map((e) => e.key));
    const last = (await db.occurrences.where('scheduleId').equals(id).toArray())
      .filter((e) => e.status === 'generated')
      .map((e) => e.scheduledDate)
      .sort()
      .at(-1);
    return { s: s ?? null, handled, last: last ?? null };
  }, [db, id]);
  if (!data) return <main className="page"><SubpageHeader title="Edit Recurring Expense" fallback="/settings/recurring" /></main>;
  const s = data.s;
  if (!s || s.status === 'deleted')
    return (
      <main className="page">
        <SubpageHeader title="Edit Recurring Expense" fallback="/settings/recurring" />
        <div className="empty">This recurring expense no longer exists.</div>
      </main>
    );
  const run = async (fn: () => Promise<unknown>, msg: string, leave = false) => {
    try {
      await fn();
      showToast({ message: msg });
      if (leave) goBack('/settings/recurring');
    } catch (e) {
      showToast({ message: describeError(e), tone: 'error' });
    }
  };
  return (
    <main className="page">
      <SubpageHeader
        title="Edit Recurring Expense"
        fallback="/settings/recurring"
        right={
          <button
            type="button"
            className="header-danger"
            onClick={async () => {
              if (await confirmDelete(s)) await run(() => deleteSchedule(db, s.id), `“${s.name}” deleted`, true);
            }}
          >
            Delete
          </button>
        }
      />
      {s.needsReview && <div className="field-note">Its category or payment method is archived, so it isn’t logging. Choose active ones and save.</div>}
      <RecurringEditor
        key={s.id + s.updatedAt}
        mode="edit"
        schedule={s}
        handled={data.handled}
        saveLabel="Save Changes"
        onUpdated={(gen) => {
          showToast({ message: gen.length ? 'Changes saved and this month’s expense logged' : 'Changes saved. They apply from now on.' });
          goBack('/settings/recurring');
        }}
      >
        <p className="annual-line">
          Last logged: {data.last ? describeNext(data.last, today) : 'none yet'}
          {s.status === 'paused' && ' · Paused'}
        </p>
        <div className="sched-actions">
          {s.status === 'active' ? (
            <button type="button" className="small-btn" onClick={() => run(() => pauseSchedule(db, s.id), `“${s.name}” paused`)}>
              Pause
            </button>
          ) : (
            <button type="button" className="small-btn" onClick={() => run(() => resumeSchedule(db, s.id), `“${s.name}” resumed`)}>
              Resume
            </button>
          )}
        </div>
      </RecurringEditor>
    </main>
  );
}
