/**
 * Places a dropdown list so it always stays on screen: opens downwards when there is room,
 * otherwise upwards, and limits its height to the free space (the list scrolls inside itself).
 * The page itself never needs to scroll to see the list.
 */
import { useLayoutEffect, useState } from 'react';
const ROW = 44;
const MARGIN = 8;
export function usePopoverPlacement(open, anchor, rows) {
    const [style, setStyle] = useState({});
    useLayoutEffect(() => {
        if (!open || !anchor.current)
            return;
        const place = () => {
            const r = anchor.current.getBoundingClientRect();
            // Inside a sheet, the list must stay within the sheet's scroll area (it would be clipped otherwise).
            const box = anchor.current.closest('.sheet-body');
            const nav = document.querySelector('.bottom-nav');
            const bottomLimit = box
                ? box.getBoundingClientRect().bottom - 2
                : (nav ? nav.getBoundingClientRect().top : window.innerHeight) - MARGIN;
            const topLimit = box ? box.getBoundingClientRect().top + 2 : MARGIN;
            const below = bottomLimit - r.bottom - 6;
            const above = r.top - topLimit - 6;
            const wanted = rows * ROW + 10;
            if (wanted <= below || below >= above) {
                setStyle({ top: 'calc(100% + 6px)', bottom: 'auto', maxHeight: Math.max(ROW * 2, Math.min(wanted, below)) });
            }
            else {
                setStyle({ bottom: 'calc(100% + 6px)', top: 'auto', maxHeight: Math.max(ROW * 2, Math.min(wanted, above)) });
            }
        };
        place();
        window.addEventListener('resize', place);
        window.visualViewport?.addEventListener('resize', place);
        return () => {
            window.removeEventListener('resize', place);
            window.visualViewport?.removeEventListener('resize', place);
        };
    }, [open, anchor, rows]);
    return style;
}
