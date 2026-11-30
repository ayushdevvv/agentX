import React from 'react';

const features = [
  ['Live negotiation', 'Multi round price and bundle talks with machine buyers.'],
  ['Digital Twin', 'Compare deal futures before you commit to one.'],
  ['Margin guard', 'Every offer checked against cost, margin and stock.'],
  ['Manipulation shield', 'Fake quotes and hidden prompts are ignored.'],
  ['Deal rescue', 'Turn stalled talks into a valid alternative.'],
  ['Benchmarks', 'Run the public evaluator and compare scores.'],
];
const flow = [['Receive', 'Buyer request'], ['Reason', 'Intent and context'], ['Simulate', 'Deal futures'], ['Verify', 'Policy check'], ['Respond', 'Offer or walk away']];
const stats = [['10', 'rounds max'], ['100%', 'offers verified'], ['JSON', 'open protocol'], ['1', 'source of truth']];

const twinPreview = [
  { rank: 'RECOMMENDED', lines: ['Accept Buyer', 'Offer'], price: '₹986', accept: 82, ev: '₹873', best: true },
  { rank: 'RANK 2', lines: ['Strategic', 'Concession'], price: '₹997', accept: 63, ev: '₹665' },
  { rank: 'RANK 3', lines: ['Best Permitted', 'Price'], price: '₹787', accept: 97, ev: '₹661' },
];

// Static, decorative preview of the Negotiation Twin decision graph (same visual language as the workspace).
function TwinPreview() {
  const width = 600, rootW = 250, rootH = 84, rootX = width / 2, rootY = 16, nodeY = 160, nodeH = 156, height = nodeY + nodeH + 14;
  const slot = (width - 40) / twinPreview.length, nodeW = 172, barW = nodeW - 44;
  const edge = (cx) => `M ${rootX} ${rootY + rootH} C ${rootX} ${rootY + rootH + 52}, ${cx} ${nodeY - 52}, ${cx} ${nodeY}`;
  return <div className="nx-demo nx-twin" aria-label="Negotiation Twin preview">
    <div className="nx-demo-head"><span>Negotiation Twin</span><b>5 futures modelled</b></div>
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Counterfactual decision graph preview">
      {twinPreview.map((n, i) => { const cx = 20 + slot * (i + 0.5); return <g key={n.rank}><path className={`tg-edge ${i === 0 ? 'active' : ''}`} d={edge(cx)} />{i === 0 && <path className="tg-flow" d={edge(cx)} />}</g>; })}
      <rect className="tg-root-halo" x={rootX - rootW / 2 - 10} y={rootY - 10} width={rootW + 20} height={rootH + 20} rx="30" />
      <rect className="tg-root-box" x={rootX - rootW / 2} y={rootY} width={rootW} height={rootH} rx="22" />
      <text className="tg-root-label" x={rootX} y={rootY + 25}>SCENARIO · ROUND 2</text>
      <text className="tg-root-price" x={rootX} y={rootY + 53}>₹1,049</text>
      <text className="tg-root-meta" x={rootX} y={rootY + 72}>2 of 2 units modelled</text>
      {twinPreview.map((n, i) => { const cx = 20 + slot * (i + 0.5), left = cx - nodeW / 2; return <g key={n.rank} className={`tg-node ${n.best ? 'best selected' : ''}`} style={{ animation: `riseIn .6s ${0.3 + i * 0.15}s both` }}>
        <rect className="tg-node-box" x={left} y={nodeY} width={nodeW} height={nodeH} rx="20" />
        <rect className="tg-node-accent" x={left + 22} y={nodeY} width={nodeW - 44} height="4" rx="2" />
        <circle className="tg-dot" cx={cx} cy={nodeY} r="5" />
        <text className="tg-rank" x={cx} y={nodeY + 30}>{n.rank}</text>
        <text className="tg-action" x={cx} y={nodeY + 52}>{n.lines.map((l, k) => <tspan key={l} x={cx} dy={k === 0 ? 0 : 15}>{l}</tspan>)}</text>
        <text className="tg-price" x={cx} y={nodeY + 92}>{n.price}</text>
        <text className="tg-meta" x={cx} y={nodeY + 112}>{`${n.accept}% accept`}</text>
        <text className="tg-meta" x={cx} y={nodeY + 127}>{`${n.ev} EV`}</text>
        <rect className="tg-bar-bg" x={cx - barW / 2} y={nodeY + 138} width={barW} height="6" rx="3" />
        <rect className="tg-bar-fg" x={cx - barW / 2} y={nodeY + 138} width={barW * n.accept / 100} height="6" rx="3" />
      </g>; })}
    </svg>
    <div className="nx-verdict"><span>Recommended path passed price, margin and stock checks</span><b>Approved</b></div>
  </div>;
}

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
      <TwinPreview />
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
