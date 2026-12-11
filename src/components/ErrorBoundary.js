import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Component } from 'react';
/** Catches unexpected screen errors so the app shows a recovery message instead of a blank page. */
export class ErrorBoundary extends Component {
    state = { error: null };
    static getDerivedStateFromError(error) {
        return { error };
    }
    render() {
        if (!this.state.error)
            return this.props.children;
        return (_jsxs("div", { className: "status-screen", role: "alert", children: [_jsx("h1", { style: { margin: 0, fontSize: 'var(--fs-lg)' }, children: "Something went wrong" }), _jsx("p", { children: "This screen hit an unexpected error. Your saved data has not been deleted." }), _jsx("button", { type: "button", className: "btn btn-primary", onClick: () => window.location.replace('#/'), children: "Go to Home" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: () => window.location.reload(), children: "Reload app" }), _jsxs("details", { children: [_jsx("summary", { children: "Technical details" }), this.state.error.name, ": ", this.state.error.message] })] }));
    }
}
