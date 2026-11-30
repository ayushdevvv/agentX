import React from 'react';
import { AlertTriangle, ArrowLeft, RefreshCw } from 'lucide-react';

export default class PageErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error(`[NEGOTRIX] ${this.props.pageName || 'Workspace page'} render failed`, error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <section className="page-render-error panel" role="alert">
        <div className="page-render-error-icon"><AlertTriangle size={24} /></div>
        <div className="page-render-error-copy">
          <div className="eyebrow">WORKSPACE SECTION ERROR</div>
          <h2>{this.props.pageName || 'This section'} could not be opened</h2>
          <p>The rest of NEGOTRIX is still available. Reload the application or return to the workspace overview.</p>
          <details><summary>Technical details</summary><pre>{String(this.state.error?.message || this.state.error)}</pre></details>
          <div className="page-render-error-actions">
            <button className="primary-button" onClick={() => window.location.reload()}><RefreshCw size={15}/> Reload application</button>
            {this.props.onBack && <button className="outline-button" onClick={this.props.onBack}><ArrowLeft size={15}/> Back to overview</button>}
          </div>
        </div>
      </section>
    );
  }
}
