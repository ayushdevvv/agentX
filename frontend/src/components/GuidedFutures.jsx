import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Lock, Pause, Play, RotateCcw, ArrowRight, Sparkles, User } from 'lucide-react';
import { formatINR } from '../api';

const TEMPLATES = {
  hold: { tag: 'Future A', title: 'Maintain Current Offer', sub: 'Traditional negotiation', color: 'amber', steps: [
    ['Seller holds the current offer', ''], ['Buyer compares against budget', 'midpoint acceptance'], ['Buyer rejects and repeats limit', 'potential profit'],
    ['Negotiation risk increases', 'policy validated'], ['Possible safe withdrawal', 'remaining risk'] ] },
  discount: { tag: 'Future B', title: 'Offer a Discount', sub: 'Price-based negotiation', color: 'rose', steps: [
    ['Seller calculates permitted discount', ''], ['Policy Firewall checks price floor', 'midpoint acceptance'], ['Buyer evaluates lower price', 'potential profit'],
    ['Seller margin changes', 'policy validated'], ['Deal closes or counteroffer continues', 'remaining risk'] ] },
  deal: { tag: 'Future C', title: 'Change the Deal', sub: 'Commercial optimisation', color: 'rose', steps: [
    ['AI identifies the buyer’s real need', ''], ['Catalogue and bundles are explored', 'midpoint acceptance'], ['A viable configuration is found', 'potential profit'],
    ['Policy Firewall validates the deal', 'policy validated'], ['Buyer evaluates the alternative', 'remaining risk'] ] },
};

function pick(action, index) {
  const a = String(action || '').toLowerCase();
  if (/hold|maintain|list|current/.test(a)) return TEMPLATES.hold;
  if (/discount|concession|floor|counter|reduce/.test(a)) return TEMPLATES.discount;
  if (/bundle|product|alternative|upsell|add/.test(a)) return TEMPLATES.deal;
  return [TEMPLATES.hold, TEMPLATES.discount, TEMPLATES.deal][index % 3];
}

export default function GuidedFutures({ result, product, onToast }) {
  const futures = useMemo(() => (result?.paths || []).filter((p) => p.unit_price != null).slice(0, 3).map((path, i) => {
    const t = pick(path.action, i);
    const accept = Math.max(0, Math.min(1, Number(path.acceptance_estimate) || 0));
    const cost = Number(product?.cost_price ?? product?.unit_cost ?? 0);
    const margin = cost && path.unit_price ? Math.round(((path.unit_price - cost) / path.unit_price) * 100) : null;
    return { path, t, accept, margin, best: i === 0 && path.policy_valid };
  }), [result, product]);

  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const toasted = useRef(false);

  useEffect(() => { setStep(0); setPlaying(true); toasted.current = false; }, [result]);
  useEffect(() => {
    if (!playing) return undefined;
    const id = window.setInterval(() => setStep((s) => {
      if (s >= 5) { setPlaying(false); return 5; }
      return s + 1;
    }), 1500 / speed);
    return () => window.clearInterval(id);
  }, [playing, speed]);
  useEffect(() => { if (step === 1 && !toasted.current) { toasted.current = true; onToast?.('Three negotiation futures are now evolving in parallel'); } }, [step, onToast]);

  if (!futures.length) return null;
  const finished = step >= 5;
  return (
    <section className="gf-section" aria-label="Simulated futures">
      <header className="gf-head">
        <span className="gf-num">2</span>
        <div><span className="gf-kicker">Simulate possible futures</span><h2>Watch three decisions unfold in parallel</h2></div>
        <label className="gf-preset">Demo preset<select defaultValue=""><option value="" disabled>Choose scenario</option><option>Cooperative buyer</option><option>Hard bargainer</option><option>Extreme anchor</option></select></label>
      </header>
      <div className="gf-grid">
        {futures.map(({ path, t, accept, margin, best }, i) => (
          <article key={path.id} className={`gf-card ${best ? 'is-best' : ''} ${path.policy_valid ? '' : 'is-blocked'} ${t.color}`} style={{ '--delay': `${i * 120}ms` }}>
            <i className="gf-topline" />
            <div className="gf-card-head">
              <span className="gf-tag">{t.tag}</span>{best && <span className="gf-rec">Recommended</span>}
              <h3>{t.title}</h3><p>{t.sub}</p>
            </div>
            <div className="gf-price">
              <span className="gf-end"><Sparkles size={15} />Seller</span>
              <div className="gf-bar"><b>{formatINR(path.unit_price)}</b><div className="gf-track"><i style={{ width: `${Math.min(100, (Math.min(step, 5) / 5) * 100)}%` }} /></div></div>
              <span className="gf-end buyer"><User size={15} />Buyer</span>
            </div>
            <ol className="gf-steps">
              {t.steps.map(([label, note], n) => {
                const state = step > n + 1 || finished ? 'done' : step === n + 1 ? 'active' : 'idle';
                const detail = state !== 'idle' && note ? (note === 'midpoint acceptance' ? `${Math.round(accept * 100 - 8)}% ${note}` : note === 'potential profit' ? `${formatINR(path.gross_profit)} ${note}` : note === 'policy validated' ? (path.policy_valid ? 'Policy validated' : 'Blocked by policy') : `${Math.max(0, 100 - Math.round(accept * 100))}% ${note}`) : '';
                return <li key={label} className={`gf-step ${state}`}><span className="gf-dot">{state === 'done' ? <Check size={13} strokeWidth={3} /> : n + 1}</span><div><strong>{label}</strong>{detail && <small>{detail}</small>}</div></li>;
              })}
            </ol>
            <dl className="gf-stats">
              <div><dt>Acceptance</dt><dd>{Math.round(accept * 100 - 8)}%–{Math.round(accept * 100 + 8)}%</dd></div>
              <div><dt>Seller profit</dt><dd>{formatINR(path.gross_profit)}</dd></div>
              <div><dt>Margin</dt><dd>{margin == null ? '—' : `${margin}%`}</dd></div>
              <div><dt>Policy</dt><dd className={path.policy_valid ? 'ok' : 'bad'}>{path.policy_valid ? 'Passed' : 'Blocked'}</dd></div>
            </dl>
            <div className={`gf-outcome ${finished ? 'show' : ''} ${path.policy_valid ? 'ok' : 'bad'}`}>
              {path.policy_valid ? <Check size={13} /> : <Lock size={13} />}<small>Simulated outcome</small><strong>{path.policy_valid ? 'Likely agreement' : 'Strategy blocked'}</strong>
            </div>
          </article>
        ))}
      </div>
      <footer className="gf-controls">
        <button className="gf-btn" onClick={() => { setPlaying(false); setStep(0); }}><RotateCcw size={14} />Reset</button>
        <button className="gf-btn" onClick={() => { setPlaying(false); setStep((s) => Math.max(0, s - 1)); }}><ArrowRight size={14} className="flip" />Previous</button>
        <button className="gf-btn primary" onClick={() => { if (finished) { setStep(0); } setPlaying((p) => !p || finished); }}>{playing && !finished ? <><Pause size={14} />Pause</> : <><Play size={14} />Replay</>}</button>
        <button className="gf-btn" onClick={() => { setPlaying(false); setStep((s) => Math.min(5, s + 1)); }}><ArrowRight size={14} />Next Step</button>
        <label className="gf-speed">Speed<select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}><option value={0.5}>0.5×</option><option value={1}>1×</option><option value={2}>2×</option></select></label>
        <div className="gf-timeline">{[1, 2, 3, 4, 5].map((n) => <button key={n} className={step >= n ? 'on' : ''} onClick={() => { setPlaying(false); setStep(n); }} aria-label={`Go to step ${n}`}>{n}</button>)}</div>
      </footer>
    </section>
  );
}
