import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { SubpageHeader } from '../components/SubpageHeader';
/** Temporary screen for parts scheduled in later phases. */
export function Placeholder(props) {
    return (_jsxs("main", { className: "page", children: [_jsx(SubpageHeader, { title: props.title, fallback: props.fallback }), _jsxs("p", { className: "placeholder-note", children: ["This screen is built in Phase ", props.phase, "."] })] }));
}
