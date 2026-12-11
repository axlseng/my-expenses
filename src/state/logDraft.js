import { newId } from '../lib/ids';
const KEY = 'my-expenses.logDraft.v1';
export function freshDraft(paymentMethodId = null) {
    return { id: newId(), amountText: '', categoryId: null, paymentMethodId, date: null, time: '', remarks: '' };
}
function load() {
    try {
        const raw = sessionStorage.getItem(KEY);
        if (!raw)
            return null;
        const d = JSON.parse(raw);
        return typeof d?.id === 'string' ? { ...d, time: typeof d.time === 'string' ? d.time : '' } : null;
    }
    catch {
        return null;
    }
}
let current = (typeof sessionStorage !== 'undefined' && load()) || freshDraft();
export function getDraft() {
    return current;
}
export function setDraft(d) {
    current = d;
    try {
        sessionStorage.setItem(KEY, JSON.stringify(d));
    }
    catch {
        /* storage full or unavailable: the in-memory draft still works */
    }
}
/** True if the user has typed or chosen anything worth keeping. */
export function isDraftModified(d) {
    return d.amountText.trim() !== '' || d.categoryId !== null || d.remarks.trim() !== '' || d.date !== null;
}
