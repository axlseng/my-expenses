import { Component, type ReactNode } from 'react';

/** Catches unexpected screen errors so the app shows a recovery message instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="status-screen" role="alert">
        <h1 style={{ margin: 0, fontSize: 'var(--fs-lg)' }}>Something went wrong</h1>
        <p>This screen hit an unexpected error. Your saved data has not been deleted.</p>
        <button type="button" className="btn btn-primary" onClick={() => window.location.replace('#/')}>
          Go to Home
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => window.location.reload()}>
          Reload app
        </button>
        <details>
          <summary>Technical details</summary>
          {this.state.error.name}: {this.state.error.message}
        </details>
      </div>
    );
  }
}
