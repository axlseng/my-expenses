/**
 * A short "tick" of haptic feedback.
 *
 * Android/Chrome: the Vibration API. iPhone Safari has no vibration API; the only way a web
 * app can make the Taptic Engine tick is toggling a native switch control
 * (<input type="checkbox" switch>, Safari 17.4+). Safari only allows that during a user
 * gesture (e.g. a finger lifting off the screen), so call this from pointerup/click handlers.
 * If the phone doesn't allow it, nothing happens.
 */
const LABEL_ID = 'haptic-tick';
export function isHapticElement(el) {
    return el instanceof Element && !!el.closest(`#${LABEL_ID}`);
}
export function haptic() {
    try {
        if (typeof navigator.vibrate === 'function') {
            navigator.vibrate(12);
            return;
        }
        let label = document.getElementById(LABEL_ID);
        if (!label) {
            label = document.createElement('label');
            label.id = LABEL_ID;
            label.setAttribute('aria-hidden', 'true');
            label.style.cssText = 'position:fixed;left:-200px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.setAttribute('switch', '');
            input.tabIndex = -1;
            label.appendChild(input);
            document.body.appendChild(label);
        }
        label.click();
    }
    catch {
        // Feedback is a nicety; never let it break the app.
    }
}
