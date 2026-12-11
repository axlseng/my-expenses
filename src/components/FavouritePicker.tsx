/**
 * Log → Favourites: pick a saved template (selecting never logs), then Confirm Expense
 * logs it once for today. "Edit before logging" copies it into New Log for a one-off change.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import type { Favourite } from '../domain/types';
import { newId } from '../lib/ids';
import { formatCents } from '../lib/money';
import { navigate } from '../router';
import { describeError } from '../services/errors';
import { favouriteProblem, listFavourites, logFavourite } from '../services/favourites';
import type { SaveResult } from '../services/transactions';
import { useDb } from '../state/AppContext';
import { UNKNOWN_CATEGORY, UNKNOWN_PAYMENT, useLookups } from '../state/lookups';

export function FavouritePicker(props: { onLogged: (r: SaveResult, fav: Favourite) => void; onEditBeforeLogging: (fav: Favourite) => void }) {
  const db = useDb();
  const lookups = useLookups();
  const favs = useLiveQuery(() => listFavourites(db), [db]);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const draftId = useRef(newId());

  if (!favs) return null;
  const sel = favs.find((f) => f.id === selected) ?? null;
  const selProblem = sel ? favouriteProblem(sel, lookups) : null;

  const confirm = async () => {
    if (!sel || selProblem || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      const r = await logFavourite(db, sel.id, draftId.current);
      draftId.current = newId();
      setSelected(null);
      props.onLogged(r, sel);
    } catch (e) {
      setError(describeError(e));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="fav-picker">
      <div className="section-head fav-head">
        <h2>Your Favourites</h2>
        <button type="button" className="link-btn" onClick={() => navigate('/settings/favourites')}>
          Manage
        </button>
      </div>
      {favs.length === 0 ? (
        <div className="empty">
          No favourites yet.{' '}
          <button type="button" className="inline-link" onClick={() => navigate('/settings/favourites/new')}>
            Add one
          </button>
        </div>
      ) : (
        <ul className="fav-list" role="radiogroup" aria-label="Your Favourites">
          {favs.map((f) => {
            const cat = lookups.categories.get(f.categoryId) ?? UNKNOWN_CATEGORY;
            const pm = lookups.paymentMethods.get(f.paymentMethodId) ?? UNKNOWN_PAYMENT;
            const problem = favouriteProblem(f, lookups);
            const on = selected === f.id;
            return (
              <li key={f.id}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={on}
                  className={`fav-card${on ? ' on' : ''}${problem ? ' flagged' : ''}`}
                  onClick={() => setSelected(on ? null : f.id)}
                >
                  <span className="radio-dot" aria-hidden="true" />
                  <span className="tx-emoji" aria-hidden="true">
                    {cat.emoji || '•'}
                  </span>
                  <span className="fav-main">
                    <span className="fav-name">{f.name}</span>
                    <span className="tx-sub">
                      {cat.name} · {pm.name}
                    </span>
                    {problem && <span className="fav-flag">⚠ Needs review</span>}
                  </span>
                  <span className="tx-amount">{formatCents(f.amountCents)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {sel && (
        <div className="fav-summary">
          <span>
            {formatCents(sel.amountCents)} · Date: <strong>Today</strong>
          </span>
        </div>
      )}
      {selProblem && (
        <div className="field-note">
          {selProblem}{' '}
          <button type="button" className="inline-link" onClick={() => navigate(`/settings/favourites/edit?id=${encodeURIComponent(sel!.id)}`)}>
            Edit favourite
          </button>
        </div>
      )}
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      <div className="form-actions fav-actions">
        <button type="button" className="btn btn-primary" disabled={!sel || !!selProblem || saving} onClick={() => void confirm()}>
          {saving ? 'Saving…' : 'Confirm Expense'}
        </button>
        <button type="button" className="btn btn-secondary" disabled={!sel} onClick={() => sel && props.onEditBeforeLogging(sel)}>
          Edit before logging
        </button>
      </div>
    </div>
  );
}
