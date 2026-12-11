import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * Shared Add / Edit Category sheet (used from Settings and from Log → More → Add New Category).
 */
import { useState } from 'react';
import { formatCents } from '../lib/money';
import { addCategory, archiveCategory, categoryReferences, deleteCategory, moveAndDeleteCategory, updateCategory, } from '../services/labels';
import { describeError } from '../services/errors';
import { useDb } from '../state/AppContext';
import { confirmDialog } from '../ui/Dialog';
import { Sheet } from '../ui/Sheet';
import { showToast } from '../ui/Toast';
import { archivedMessage } from './archivedMessage';
import { Dropdown } from './form/Dropdown';
import { TextField } from './form/TextField';
export const EMOJI_CHOICES = [
    '🍴', '🍜', '☕', '🧋', '🍔', '🚆', '🚕', '🚌', '⛽', '🛍️',
    '👕', '🎮', '🎬', '🎵', '🛒', '🧾', '💡', '📱', '💻', '❤️',
    '💊', '🏋️', '✈️', '🏨', '📚', '🎓', '🐾', '🎁', '🏠', '🛡️',
    '💇', '👶', '🚗', '🧴', '🍺', '📦',
];
export const COLOUR_CHOICES = [
    '#7796C9', '#65B4C1', '#87ADA0', '#8EAE72', '#D6B776',
    '#C6A16F', '#D99574', '#CF8585', '#D18FAE', '#A595BB',
    '#8A86CA', '#AAB0B8', '#62778E', '#B5A28D', '#E0E0E0',
];
export function CategorySheet(props) {
    const db = useDb();
    const editing = props.category;
    const [name, setName] = useState(editing?.name ?? '');
    const [emoji, setEmoji] = useState(editing?.emoji ?? '📦');
    const [colour, setColour] = useState(editing?.colour ?? COLOUR_CHOICES[props.activeCategories.length % COLOUR_CHOICES.length]);
    const [customEmoji, setCustomEmoji] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const [moveTarget, setMoveTarget] = useState(null);
    const save = async () => {
        setBusy(true);
        setError(null);
        try {
            if (editing) {
                await updateCategory(db, editing.id, { name, emoji, colour });
                props.onSaved?.({ ...editing, name, emoji, colour });
            }
            else {
                const cat = await addCategory(db, { name, emoji, colour });
                props.onSaved?.(cat);
            }
            props.onClose();
        }
        catch (e) {
            setError(describeError(e));
        }
        finally {
            setBusy(false);
        }
    };
    const archive = async () => {
        if (!editing)
            return;
        const ok = await confirmDialog({
            title: `Archive “${editing.name}”?`,
            message: 'It will be hidden from logging, but all past expenses keep it and it still shows in history and charts. You can restore it any time from Archived Categories.',
            confirmLabel: 'Archive Category',
        });
        if (!ok)
            return;
        try {
            const affected = await archiveCategory(db, editing.id);
            showToast({ message: archivedMessage(editing.name, affected) });
            props.onClose();
        }
        catch (e) {
            setError(describeError(e));
        }
    };
    const remove = async () => {
        if (!editing)
            return;
        setError(null);
        const refs = await categoryReferences(db, editing.id);
        if (refs.total === 0) {
            const ok = await confirmDialog({
                title: `Delete “${editing.name}”?`,
                message: 'No expenses use this category. This cannot be undone.',
                confirmLabel: 'Delete Category',
                danger: true,
            });
            if (!ok)
                return;
            try {
                await deleteCategory(db, editing.id);
                showToast({ message: `“${editing.name}” deleted` });
                props.onClose();
            }
            catch (e) {
                setError(describeError(e));
            }
            return;
        }
        const others = props.activeCategories.filter((c) => c.id !== editing.id);
        if (others.length === 0) {
            setError('This category is used by expenses and there is no other category to move them to. Archive it instead.');
            return;
        }
        setMoveTarget({ count: refs.total, toId: others[0].id });
    };
    const doMove = async () => {
        if (!editing || !moveTarget)
            return;
        const to = props.activeCategories.find((c) => c.id === moveTarget.toId);
        const ok = await confirmDialog({
            title: 'Move and delete?',
            message: `Everything using “${editing.name}” will move to “${to?.name}”, then “${editing.name}” is deleted. Amounts and dates are not changed. This cannot be undone.`,
            confirmLabel: 'Move & Delete',
            danger: true,
        });
        if (!ok)
            return;
        setBusy(true);
        try {
            const moved = await moveAndDeleteCategory(db, editing.id, moveTarget.toId);
            showToast({ message: `Moved ${moved} expense${moved === 1 ? '' : 's'} to “${to?.name}” and deleted “${editing.name}”` });
            props.onClose();
        }
        catch (e) {
            setError(describeError(e));
        }
        finally {
            setBusy(false);
        }
    };
    const previewName = name.trim() || 'Category';
    const allEmojis = EMOJI_CHOICES.includes(emoji) ? EMOJI_CHOICES : [emoji, ...EMOJI_CHOICES];
    if (moveTarget && editing) {
        return (_jsxs(Sheet, { title: `Delete “${editing.name}”`, onClose: props.onClose, locked: busy, children: [_jsxs("p", { className: "dialog-msg", children: ["\u201C", editing.name, "\u201D is used by ", moveTarget.count, " record", moveTarget.count === 1 ? '' : 's', " (expenses, favourites or recurring expenses). Your history is never deleted, so choose one:"] }), _jsx(Dropdown, { label: "Move them to", value: moveTarget.toId, options: props.activeCategories
                        .filter((c) => c.id !== editing.id)
                        .map((c) => ({ value: c.id, label: `${c.emoji} ${c.name}` })), onChange: (toId) => setMoveTarget({ ...moveTarget, toId }) }), error && _jsx("div", { className: "form-error", children: error }), _jsxs("div", { className: "form-actions", children: [_jsx("button", { type: "button", className: "btn btn-danger", disabled: busy, onClick: doMove, children: "Move & Delete" }), _jsx("button", { type: "button", className: "btn btn-secondary", disabled: busy, onClick: archive, children: "Archive Instead" }), _jsx("button", { type: "button", className: "btn btn-secondary", disabled: busy, onClick: () => setMoveTarget(null), children: "Cancel" })] })] }));
    }
    return (_jsxs(Sheet, { title: editing ? 'Edit Category' : 'New Category', onClose: props.onClose, locked: busy, children: [_jsx(TextField, { label: "Category Name", value: name, onChange: setName, placeholder: "Enter category name", maxLength: 40, autoFocus: !editing }), _jsxs("div", { className: "field", children: [_jsx("span", { className: "field-label", children: "Emoji" }), _jsx("div", { className: "emoji-grid", role: "radiogroup", "aria-label": "Emoji", children: allEmojis.map((e) => (_jsx("button", { type: "button", role: "radio", "aria-checked": emoji === e, "aria-label": e, className: "emoji-btn", onClick: () => setEmoji(e), children: e }, e))) }), _jsx("div", { className: "custom-emoji", children: _jsx("input", { className: "text-input", type: "text", value: customEmoji, placeholder: "Or type any emoji", "aria-label": "Custom emoji", onChange: (ev) => {
                                setCustomEmoji(ev.target.value);
                                const first = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(ev.target.value.trim())][0];
                                if (first)
                                    setEmoji(first.segment);
                            } }) })] }), _jsxs("div", { className: "field", children: [_jsx("span", { className: "field-label", children: "Category Colour" }), _jsxs("div", { className: "colour-grid", role: "radiogroup", "aria-label": "Colour", children: [COLOUR_CHOICES.map((c) => (_jsx("button", { type: "button", role: "radio", "aria-checked": colour.toUpperCase() === c, "aria-label": `Colour ${c}`, className: "colour-btn", style: { background: c }, onClick: () => setColour(c), children: colour.toUpperCase() === c && '✓' }, c))), _jsxs("label", { className: "colour-btn colour-custom", "aria-label": "Custom colour", style: { background: COLOUR_CHOICES.includes(colour.toUpperCase()) ? undefined : colour }, children: [COLOUR_CHOICES.includes(colour.toUpperCase()) ? '＋' : '✓', _jsx("input", { type: "color", value: colour, onChange: (e) => setColour(e.target.value.toUpperCase()) })] })] })] }), _jsxs("div", { className: "field", children: [_jsx("span", { className: "field-label", children: "Preview" }), _jsxs("div", { className: "preview-row", children: [_jsxs("div", { className: "cat-tile", style: { width: 100 }, "aria-hidden": "true", children: [_jsx("span", { className: "cat-emoji", children: emoji }), _jsx("span", { className: "cat-name", children: previewName })] }), _jsxs("div", { className: "preview-chart", "aria-hidden": "true", children: [_jsxs("div", { className: "preview-dot-row", children: [_jsx("span", { className: "dot", style: { background: colour } }), " ", previewName, _jsx("span", { style: { marginLeft: 'auto' }, children: formatCents(15000) })] }), _jsx("div", { className: "bar-track", children: _jsx("div", { className: "bar-fill", style: { width: '70%', background: colour } }) })] })] })] }), error && _jsx("div", { className: "form-error", children: error }), _jsxs("div", { className: "form-actions", children: [_jsx("button", { type: "button", className: "btn btn-primary", disabled: busy || !name.trim(), onClick: save, children: editing ? 'Save Changes' : 'Add Category' }), editing && (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "btn btn-secondary", disabled: busy, onClick: archive, children: "Archive Category" }), _jsx("button", { type: "button", className: "btn btn-danger-text", disabled: busy, onClick: remove, children: "Delete Category" })] }))] })] }));
}
