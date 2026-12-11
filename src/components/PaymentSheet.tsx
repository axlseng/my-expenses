/** Shared Add / Edit Payment Method sheet. Name is the only field. */
import { useState } from 'react';
import type { PaymentMethod } from '../domain/types';
import {
  addPaymentMethod,
  archivePaymentMethod,
  deletePaymentMethod,
  paymentMethodReferences,
  renamePaymentMethod,
} from '../services/labels';
import { describeError } from '../services/errors';
import { useDb } from '../state/AppContext';
import { confirmDialog } from '../ui/Dialog';
import { Sheet } from '../ui/Sheet';
import { showToast } from '../ui/Toast';
import { archivedMessage } from './archivedMessage';
import { TextField } from './form/TextField';

export function PaymentSheet(props: {
  method: PaymentMethod | null;
  onClose: () => void;
  onSaved?: (pm: PaymentMethod) => void;
}) {
  const db = useDb();
  const editing = props.method;
  const [name, setName] = useState(editing?.name ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      if (editing) {
        await renamePaymentMethod(db, editing.id, name);
        props.onSaved?.({ ...editing, name });
      } else {
        // Note: must not be written as onSaved?.(await add(...)) — optional calls skip their arguments.
        const added = await addPaymentMethod(db, name);
        props.onSaved?.(added);
      }
      props.onClose();
    } catch (e) {
      setError(describeError(e));
    } finally {
      setBusy(false);
    }
  };

  const archive = async () => {
    if (!editing) return;
    const ok = await confirmDialog({
      title: `Archive “${editing.name}”?`,
      message:
        'It will be hidden when logging, but past expenses keep it and it stays in filters. You can restore it from Archived Payment Methods.',
      confirmLabel: 'Archive Payment Method',
    });
    if (!ok) return;
    try {
      const affected = await archivePaymentMethod(db, editing.id);
      showToast({ message: archivedMessage(editing.name, affected) });
      props.onClose();
    } catch (e) {
      setError(describeError(e));
    }
  };

  const remove = async () => {
    if (!editing) return;
    setError(null);
    const refs = await paymentMethodReferences(db, editing.id);
    if (refs.total > 0) {
      const ok = await confirmDialog({
        title: 'Can’t delete this one',
        message: `“${editing.name}” is used by ${refs.total} record${refs.total === 1 ? '' : 's'}. To keep your history intact it can’t be deleted, but you can archive it so it no longer appears when logging.`,
        confirmLabel: 'Archive Instead',
      });
      if (ok) {
        const affected = await archivePaymentMethod(db, editing.id);
        showToast({ message: archivedMessage(editing.name, affected) });
        props.onClose();
      }
      return;
    }
    const ok = await confirmDialog({
      title: `Delete “${editing.name}”?`,
      message: 'No expenses use this payment method. This cannot be undone.',
      confirmLabel: 'Delete Payment Method',
      danger: true,
    });
    if (!ok) return;
    try {
      await deletePaymentMethod(db, editing.id);
      showToast({ message: `“${editing.name}” deleted` });
      props.onClose();
    } catch (e) {
      setError(describeError(e));
    }
  };

  return (
    <Sheet title={editing ? 'Edit Payment Method' : 'New Payment Method'} onClose={props.onClose} locked={busy}>
      <TextField
        label="Payment Method Name"
        value={name}
        onChange={setName}
        placeholder="e.g. UOB Lady's Card"
        maxLength={40}
        autoFocus={!editing}
      />
      <p className="meta-line">Just a label. Never enter card numbers or bank details.</p>
      {error && <div className="form-error">{error}</div>}
      <div className="form-actions">
        <button type="button" className="btn btn-primary" disabled={busy || !name.trim()} onClick={save}>
          {editing ? 'Save Changes' : 'Add Payment Method'}
        </button>
        {editing && (
          <>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={archive}>
              Archive Payment Method
            </button>
            <button type="button" className="btn btn-danger-text" disabled={busy} onClick={remove}>
              Delete Payment Method
            </button>
          </>
        )}
      </div>
    </Sheet>
  );
}
