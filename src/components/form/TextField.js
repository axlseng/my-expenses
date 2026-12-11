import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useId } from 'react';
export function TextField(props) {
    const id = useId();
    return (_jsxs("div", { className: "field", children: [_jsx("label", { htmlFor: id, className: "field-label", children: props.label }), _jsx("input", { id: id, className: "text-input", type: "text", value: props.value, placeholder: props.placeholder, maxLength: props.maxLength, autoFocus: props.autoFocus, autoComplete: "off", enterKeyHint: "done", "aria-invalid": !!props.error, onChange: (e) => props.onChange(e.target.value) }), props.error && _jsx("div", { className: "field-error", children: props.error })] }));
}
