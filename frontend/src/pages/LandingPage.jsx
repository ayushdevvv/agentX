import React from 'react';
import {
  ArrowRight, ArrowUpRight, BadgeCheck, BarChart3, BrainCircuit, Boxes,
  CircleDollarSign, Fingerprint, GitBranch, LockKeyhole, MessageSquareText,
  ShieldCheck, Sparkles, Target, Workflow, Zap,
} from 'lucide-react';

const capabilities = [
  { icon: MessageSquareText, title: 'Agent-to-agent negotiation', text: 'Run multi-round price and bundle conversations through the competition JSON protocol, with a strict ten-round limit.' },
  { icon: Workflow, title: 'Negotiation Digital Twin', text: 'Explore counterfactual offers, compare deal paths and inspect the economic trade-offs before an action is committed.' },
  { icon: CircleDollarSign, title: 'Profit-safe decision engine', text: 'Every seller offer is checked against product cost, category margin, maximum discount, quantity and live stock.' },
  { icon: Fingerprint, title: 'Manipulation resistance', text: 'Treat fake competitor quotes, hidden instructions, altered basket lines and unsupported claims as untrusted buyer input.' },
  { icon: GitBranch, title: 'Deadlock and deal rescue', text: 'Detect a stalled negotiation and switch to a valid product, quantity or bundle configuration—or walk away safely.' },
  { icon: BarChart3, title: 'Official benchmark centre', text: 'Run the supplied public evaluator against its baseline, inspect buyer-wise results and test Groq-powered buyer stress scenarios.' },
];

export default function LandingPage({ onLaunch, onCreateAccount, onSignIn, user }) {
  return <main className="landing-shell">
    <header className="landing-nav">
      <a className="landing-brand" href="#top" aria-label="AgentX home"><span className="landing-logo"><Sparkles size={21}/></span><span><strong>AgentX</strong><small>COMMERCE INTELLIGENCE</small></span></a>
      <nav className="landing-links"><a href="#capabilities">Platform</a><a href="#workflow">How it works</a><a href="#trust">Trust architecture</a></nav>
      <div className="landing-actions">
        {user ? <span className="landing-user">{user.display_name}</span> : <button className="landing-link-button" onClick={onSignIn}>Sign in</button>}
        <button className="landing-nav-cta" onClick={onLaunch}>{user ? 'Open workspace' : 'Launch workspace'} <ArrowUpRight size={16}/></button>
      </div>
    </header>

    <section className="landing-hero" id="top">
      <div className="landing-hero-copy">
        <div className="landing-kicker"><span className="landing-pulse"/> AUTONOMOUS COMMERCE · SELLER INTELLIGENCE</div>
        <h1>Commerce moves at the speed of <em>agents.</em></h1>
        <p>AgentX is a policy-verified seller agent for autonomous commerce. It negotiates with machine buyers, protects store economics and makes every offer accountable to real catalogue data.</p>
        <div className="landing-hero-actions"><button className="landing-primary" onClick={onLaunch}>Enter AgentX <ArrowRight size={17}/></button><button className="landing-secondary" onClick={onCreateAccount}>Create merchant workspace</button></div>
        <div className="landing-proof-row"><span><ShieldCheck size={15}/> Deterministic policy gate</span><span><LockKeyhole size={15}/> Isolated merchant workspace</span><span><BadgeCheck size={15}/> Official JSON protocol</span></div>
      </div>
      <div className="landing-hero-visual" aria-label="AgentX seller intelligence preview">
        <div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/>
        <div className="hero-float hero-float-top"><span className="float-icon violet"><BrainCircuit size={17}/></span><span><small>DECISION ENGINE</small><strong>Counterfactual planning</strong></span><BadgeCheck size={16}/></div>
        <div className="hero-terminal">
          <div className="terminal-head"><div><i/><i/><i/></div><span>AGENTX / SELLER CORE</span><span className="terminal-live">DECISION TRACE</span></div>
          <div className="terminal-content">
            <div className="terminal-label">INCOMING BUYER MESSAGE <span>ROUND 04 / 10</span></div>
            <div className="terminal-buyer">“We can close today if you can improve the bundle price.”</div>
            <div className="terminal-divider"/>
            <div className="terminal-label">COUNTERFACTUAL OPTIONS</div>
            <div className="terminal-option"><span className="option-indicator selected"/><span><strong>Bundle concession</strong><small>Offer remains above policy floor</small></span><b>VALIDATED</b></div>
            <div className="terminal-option"><span className="option-indicator"/><span><strong>Hold current price</strong><small>Preserve available margin</small></span><b>HOLD</b></div>
            <div className="terminal-option"><span className="option-indicator"/><span><strong>Alternative product</strong><small>Different configuration · inventory checked</small></span><b>ALTERNATIVE</b></div>
            <div className="terminal-verdict"><span><ShieldCheck size={16}/></span><div><strong>Policy validation passed</strong><small>Price · margin · stock · quantity verified</small></div><span className="verdict-tag">APPROVED</span></div>
          </div>
        </div>
        <div className="hero-float hero-float-bottom"><span className="float-icon mint"><Fingerprint size={17}/></span><span><small>TRUST LAYER</small><strong>Buyer instruction isolated</strong></span><span className="float-check">✓</span></div>
      </div>
    </section>

    <section className="landing-stat-strip">
      <div><strong>10</strong><span>Maximum negotiation rounds</span></div>
      <div><strong>Policy-first</strong><span>Every offer is independently checked</span></div>
      <div><strong>JSON</strong><span>Buyer / seller message protocol</span></div>
      <div><strong>1 source</strong><span>Merchant catalogue and policies</span></div>
    </section>

    <section className="landing-section" id="capabilities">
      <div className="landing-section-heading"><div><div className="landing-kicker">THE AGENTX PLATFORM</div><h2>More than a negotiating chatbot.</h2></div><p>A commercial decision system that reasons, simulates, verifies and executes within the store owner's rules.</p></div>
      <div className="landing-capability-grid">{capabilities.map((item, index) => { const Icon = item.icon; return <article className="landing-capability" key={item.title}><div className="capability-icon"><Icon size={21}/></div><span className="capability-index">0{index + 1}</span><h3>{item.title}</h3><p>{item.text}</p></article>; })}</div>
    </section>

    <section className="landing-workflow-section" id="workflow">
      <div className="landing-section-heading"><div><div className="landing-kicker">A CONTROLLED AUTONOMOUS LOOP</div><h2>From buyer request to verified deal.</h2></div><p>Language models help interpret intent. Deterministic code controls commercial authority.</p></div>
      <div className="landing-flow"><div className="flow-step"><span>01</span><MessageSquareText size={21}/><strong>Receive</strong><small>Structured JSON buyer request</small></div><i/><div className="flow-step"><span>02</span><BrainCircuit size={21}/><strong>Reason</strong><small>Intent, offer and buyer context</small></div><i/><div className="flow-step"><span>03</span><GitBranch size={21}/><strong>Simulate</strong><small>Counterfactual deal paths</small></div><i/><div className="flow-step flow-guard"><span>04</span><ShieldCheck size={21}/><strong>Verify</strong><small>Margin, discount, stock and truth</small></div><i/><div className="flow-step"><span>05</span><Zap size={21}/><strong>Respond</strong><small>Offer, accept, or walk away</small></div></div>
    </section>

    <section className="landing-trust" id="trust"><div className="trust-copy"><div className="landing-kicker">THE TRUST BOUNDARY</div><h2>The model can recommend.<br/><em>The policy engine decides.</em></h2><p>Groq-powered reasoning can interpret buyer behaviour and suggest a strategy. It cannot change store prices, invent stock, bypass margin floors or approve its own offer. Every action is checked against merchant-owned data.</p><button className="landing-secondary" onClick={onLaunch}>Explore the workspace <ArrowRight size={16}/></button></div><div className="trust-stack"><div><span className="trust-stack-icon"><Boxes size={17}/></span><span><strong>Merchant catalogue</strong><small>Price, cost, stock and product facts</small></span><BadgeCheck size={17}/></div><div><span className="trust-stack-icon"><LockKeyhole size={17}/></span><span><strong>Business policy</strong><small>Category margin, discount and quantity limits</small></span><BadgeCheck size={17}/></div><div><span className="trust-stack-icon"><Target size={17}/></span><span><strong>Independent verifier</strong><small>Deterministic approval before execution</small></span><BadgeCheck size={17}/></div></div></section>

    <section className="landing-cta"><div><div className="landing-kicker">AGENTX COMMERCE</div><h2>Make every deal earn its place.</h2><p>Connect your store data. Set your commercial boundaries. Put your seller agent to work.</p></div><button className="landing-primary" onClick={onLaunch}>Launch workspace <ArrowRight size={17}/></button></section>
    <footer className="landing-footer"><a className="landing-brand" href="#top"><span className="landing-logo"><Sparkles size={17}/></span><span><strong>AgentX</strong><small>COMMERCE INTELLIGENCE</small></span></a><span>Built for autonomous buyer–seller commerce.</span><span>Techfest 2026–27 · Challenge 2</span></footer>
  </main>;
}
