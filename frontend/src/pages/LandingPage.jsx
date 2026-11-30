import React from 'react';

const features = [
  ['Live negotiation', 'Multi-round price and bundle talks with machine buyers.'],
  ['Digital Twin', 'Compare deal futures before you commit to one.'],
  ['Margin guard', 'Every offer checked against cost, margin and stock.'],
  ['Manipulation shield', 'Fake quotes and hidden prompts are ignored.'],
  ['Deal rescue', 'Turn stalled talks into a valid alternative.'],
  ['Benchmarks', 'Run the public evaluator and compare scores.'],
];
const flow = [['Receive', 'Buyer request'], ['Reason', 'Intent and context'], ['Simulate', 'Deal futures'], ['Verify', 'Policy check'], ['Respond', 'Offer or walk away']];
const stats = [['10', 'rounds max'], ['100%', 'offers verified'], ['JSON', 'open protocol'], ['1', 'source of truth']];

export default function LandingPage({ onLaunch, onCreateAccount, onSignIn, user }) {
  return <main className="nx" id="top">
    <header className="nx-nav">
      <a className="nx-brand wordmark" href="#top">NEGOTRIX</a>
      <nav className="nx-links"><a href="#product">Product</a><a href="#how">How it works</a><a href="#trust">Trust</a></nav>
      <div className="nx-right">
        {user ? <span className="nx-user">{user.display_name}</span> : <button className="nx-ghost" onClick={onSignIn}>Sign in</button>}
        <button className="nx-cta" onClick={onLaunch}>{user ? 'Open workspace' : 'Get started'}</button>
      </div>
    </header>

    <section className="nx-hero">
      <div className="nx-hero-copy">
        <span className="nx-tag">Commerce intelligence</span>
        <h1>Sell to machines. Keep every margin.</h1>
        <p>A seller engine that negotiates fast and never breaks your rules.</p>
        <div className="nx-actions"><button className="nx-cta big" onClick={onLaunch}>Launch workspace</button><button className="nx-ghost big" onClick={onCreateAccount}>Create account</button></div>
      </div>
      <div className="nx-demo" aria-label="Decision preview">
        <div className="nx-demo-head"><span>Round 4 of 10</span><b>Decision trace</b></div>
        <p className="nx-quote">“Close today if you improve the bundle price.”</p>
        <div className="nx-opt on"><span>Bundle concession</span><b>Validated</b></div>
        <div className="nx-opt"><span>Hold current price</span><b>Hold</b></div>
        <div className="nx-opt"><span>Alternative product</span><b>Option</b></div>
        <div className="nx-verdict"><span>Price, margin and stock verified</span><b>Approved</b></div>
      </div>
    </section>

    <section className="nx-stats">{stats.map(([n, l]) => <div key={l}><strong>{n}</strong><span>{l}</span></div>)}</section>

    <section className="nx-section" id="product">
      <h2>One engine. Six safeguards.</h2>
      <div className="nx-grid">{features.map(([t, d], i) => <article key={t}><span className="nx-num">{String(i + 1).padStart(2, '0')}</span><h3>{t}</h3><p>{d}</p></article>)}</div>
    </section>

    <section className="nx-section" id="how">
      <h2>From request to verified deal.</h2>
      <div className="nx-flow">{flow.map(([t, d], i) => <div key={t}><span>{i + 1}</span><h3>{t}</h3><p>{d}</p></div>)}</div>
    </section>

    <section className="nx-section nx-trust" id="trust">
      <h2>The model suggests.<br/>Policy decides.</h2>
      <ul><li><b>Catalogue</b><span>Price, cost and stock facts</span></li><li><b>Policy</b><span>Margin, discount and quantity limits</span></li><li><b>Verifier</b><span>Approval before any offer ships</span></li></ul>
    </section>

    <footer className="nx-footer"><a className="wordmark small" href="#top">NEGOTRIX</a><span>Built for autonomous commerce.</span><span>Techfest 2026–27</span></footer>
  </main>;
}
