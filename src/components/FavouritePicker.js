import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * Log → Favourites: pick a saved template (selecting never logs), then Confirm Expense
 * logs it once for today. "Edit before logging" copies it into New Log for a one-off change.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { newId } from '../lib/ids';
import { formatCents } from '../lib/money';
import { navigate } from '../router';
import { describeError } from '../services/errors';
import { favouriteProblem, listFavourites, logFavourite } from '../services/favourites';
import { useDb } from '../state/AppContext';
import { UNKNOWN_CATEGORY, UNKNOWN_PAYMENT, useLookups } from '../state/lookups';
export function FavouritePicker(props) {
    const db = useDb();
    const lookups = useLookups();
    const favs = useLiveQuery(() => listFavourites(db), [db]);
    const [selected, setSelected] = useState(null);
    const [error, setError] = useState(null);
    const [saving, setSaving] = useState(false);
    const savingRef = useRef(false);
    const draftId = useRef(newId());
    if (!favs)
        return null;
    const sel = favs.find((f) => f.id === selected) ?? null;
    const selProblem = sel ? favouriteProblem(sel, lookups) : null;
    const confirm = async () => {
        if (!sel || selProblem || savingRef.current)
            return;
        savingRef.current = true;
        setSaving(true);
        setError(null);
        try {
            const r = await logFavourite(db, sel.id, draftId.current);
            draftId.current = newId();
            setSelected(null);
            props.onLogged(r, sel);
        }
        catch (e) {
            setError(describeError(e));
        }
        finally {
            savingRef.current = false;
            setSaving(false);
        }
    };
    return (_jsxs("div", { className: "fav-picker", children: [_jsxs("div", { className: "section-head fav-head", children: [_jsx("h2", { children: "Your Favourites" }), _jsx("button", { type: "button", className: "link-btn", onClick: () => navigate('/settings/favourites'), children: "Manage" })] }), favs.length === 0 ? (_jsxs("div", { className: "empty", children: ["No favourites yet.", ' ', _jsx("button", { type: "button", className: "inline-link", onClick: () => navigate('/settings/favourites/new'), children: "Add one" })] })) : (_jsx("ul", { className: "fav-list", role: "radiogroup", "aria-label": "Your Favourites", children: favs.map((f) => {
                    const cat = lookups.categories.get(f.categoryId) ?? UNKNOWN_CATEGORY;
                    const pm = lookups.paymentMethods.get(f.paymentMethodId) ?? UNKNOWN_PAYMENT;
                    const problem = favouriteProblem(f, lookups);
                    const on = selected === f.id;
                    return (_jsx("li", { children: _jsxs("button", { type: "button", role: "radio", "aria-checked": on, className: `fav-card${on ? ' on' : ''}${problem ? ' flagged' : ''}`, onClick: () => setSelected(on ? null : f.id), children: [_jsx("span", { className: "radio-dot", "aria-hidden": "true" }), _jsx("span", { className: "tx-emoji", "aria-hidden": "true", children: cat.emoji || '•' }), _jsxs("span", { className: "fav-main", children: [_jsx("span", { className: "fav-name", children: f.name }), _jsxs("span", { className: "tx-sub", children: [cat.name, " \u00B7 ", pm.name] }), problem && _jsx("span", { className: "fav-flag", children: "\u26A0 Needs review" })] }), _jsx("span", { className: "tx-amount", children: formatCents(f.amountCents) })] }) }, f.id));
                }) })), sel && (_jsx("div", { className: "fav-summary", children: _jsxs("span", { children: [formatCents(sel.amountCents), " \u00B7 Date: ", _jsx("strong", { children: "Today" })] }) })), selProblem && (_jsxs("div", { className: "field-note", children: [selProblem, ' ', _jsx("button", { type: "button", className: "inline-link", onClick: () => navigate(`/settings/favourites/edit?id=${encodeURIComponent(sel.id)}`), children: "Edit favourite" })] })), error && (_jsx("div", { className: "form-error", role: "alert", children: error })), _jsxs("div", { className: "form-actions fav-actions", children: [_jsx("button", { type: "button", className: "btn btn-primary", disabled: !sel || !!selProblem || saving, onClick: () => void confirm(), children: saving ? 'Saving…' : 'Confirm Expense' }), _jsx("button", { type: "button", className: "btn btn-secondary", disabled: !sel, onClick: () => sel && props.onEditBeforeLogging(sel), children: "Edit before logging" })] })] }));
}
