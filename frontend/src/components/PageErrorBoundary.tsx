import React from 'react';

type State = { error: Error | null };

/** Prevents a single page rendering error from leaving the entire workspace blank. */
export class PageErrorBoundary extends React.Component<React.PropsWithChildren, State> {
  state: State = { error: null };
  static getDerivedStateFromError(error: Error): State { return { error }; }
  componentDidCatch(error: Error) { console.error('Page rendering failed:', error); }
  render() {
    if (this.state.error) {
      return <section className="card m-4 p-5 space-y-2" role="alert">
        <h2 className="font-semibold text-red-300">This page could not be displayed</h2>
        <p className="text-sm text-slate-400">{this.state.error.message || 'Unexpected page error'}</p>
        <p className="text-xs text-slate-500">Other dashboard pages remain available. Reload this page after checking the latest deployment.</p>
        <button className="btn btn-primary w-fit" onClick={() => window.location.reload()}>Reload page</button>
      </section>;
    }
    return this.props.children;
  }
}
