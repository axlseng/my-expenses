import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useId } from 'react';
import { parseAmount, parseErrorMessage } from '../../lib/money';
/** Large amount box. Opens the decimal keypad on iPhone. Stores the typed text; parent parses. */
export function AmountField(props) {
    const id = useId();
    const parsed = parseAmount(props.value);
    const error = props.showError && !parsed.ok && props.value.trim() !== '' ? parseErrorMessage(parsed.reason) : null;
    return (_jsxs("div", { className: "amount-card", children: [_jsx("label", { htmlFor: id, className: "amount-label", children: props.label ?? 'Amount' }), _jsxs("div", { className: "amount-input-wrap", children: [_jsx("span", { className: "amount-prefix", "aria-hidden": "true", children: "S$" }), _jsx("input", { id: id, className: "amount-input", type: "text", inputMode: "decimal", autoComplete: "off", enterKeyHint: "done", placeholder: "0.00", value: props.value, autoFocus: props.autoFocus, "aria-invalid": !!error, "aria-describedby": error ? `${id}-err` : undefined, onChange: (e) => props.onChange(e.target.value.replace(/[^\d.,]/g, '')), onBlur: () => {
                            const p = parseAmount(props.value);
                            if (p.ok)
                                props.onChange((p.cents / 100).toFixed(2));
                        } })] }), error && (_jsx("div", { id: `${id}-err`, className: "field-error", children: error }))] }));
}
