/**
 * Generates due recurring expenses: when the app opens, comes back to the foreground,
 * and when the date changes (midnight). Shows a short note if anything was added.
 */
import { useCallback, useEffect, useRef } from 'react';
import { reconcileRecurring } from '../services/recurring';
import { describeError } from '../services/errors';
import { useDb, useOnResume, useToday } from '../state/AppContext';
import { showToast } from '../ui/Toast';
export function RecurringReconciler() {
    const db = useDb();
    const today = useToday();
    const running = useRef(false);
    const run = useCallback(async () => {
        if (running.current)
            return;
        running.current = true;
        try {
            const r = await reconcileRecurring(db);
            if (r.generated.length > 0)
                showToast({ message: `${r.generated.length} recurring expense${r.generated.length === 1 ? '' : 's'} logged` });
            if (r.flagged > 0)
                showToast({ message: `${r.flagged} recurring expense${r.flagged === 1 ? ' needs' : 's need'} review in Settings` });
        }
        catch (e) {
            showToast({ message: `Recurring expenses couldn’t be updated: ${describeError(e)}`, tone: 'error' });
        }
        finally {
            running.current = false;
        }
    }, [db]);
    useEffect(() => {
        void run();
    }, [run, today]);
    useOnResume(run);
    return null;
}
