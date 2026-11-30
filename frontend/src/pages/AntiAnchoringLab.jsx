import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ArrowLeft, ArrowRight, Check, CircleHelp, Eye, Lock, Minimize2, Pause, Play, RotateCcw, ShieldCheck, Sparkles, User, Activity as Pulse } from 'lucide-react';
import { api, formatINR } from '../api';

const PRESETS = [['Extreme Lowball', 0.35], ['Aggressive', 0.55], ['Moderate', 0.75], ['Reasonable', 0.92]];
const BASE_STEPS = ['Receives buyer anchor', 'Adjusts position toward opening', 'Uses concession capacity', 'Checks policy late', 'Produces experimental outcome'];
const AGENT_STEPS = ['Receives same buyer anchor', 'Establishes independent value', 'Flags anchor influence', 'Simulates feasible responses', 'Firewall validates outcome'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const anchorsFor = (price, first) => { const base = [0.35, 0.55, 0.75, 0.95].map((f) => Math.round(price * f)); const out = [Math.round(first), ...base.filter((x) => Math.abs(x - first) > price * 0.03)]; return out.slice(0, 4); };

function Track({ steps, step, tone }) {
  return <ol className={`aa-steps ${tone}`}>{steps.map((s, n) => { const st = step > n + 1 ? 'done' : step === n + 1 ? 'active' : 'idle'; return <li key={s} className={st}><span>{st === 'done' ? <Check size={12} strokeWidth={3}/> : n + 1}</span><b>{s}</b></li>; })}</ol>;
}

export default function AntiAnchoringLab({ initialContext, onNotify, onBackTwin, onBackNegotiation }) {
  const [products, setProducts] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [persona, setPersona] = useState('hard_bargainer');
  const [opening, setOpening] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [full, setFull] = useState(false);
  const [error, setError] = useState('');

  const product = useMemo(() => products.find((p) => p.id === Number(productId)), [products, productId]);
  const policy = policies.find((p) => p.category === product?.category);
  const list = Number(product?.unit_price || 0);
  const cost = Number(product?.unit_cost || 0);
  const minMargin = policy ? Math.ceil(cost / Math.max(0.01, 1 - policy.min_gross_margin_pct / 100)) : cost;
  const maxDisc = policy ? Math.ceil(list * (1 - policy.max_discount_pct / 100)) : list;
  const trial = result?.anchor_sensitivity?.[0];
  const floor = Math.round(trial?.seller_reservation_floor ?? Math.max(minMargin, maxDisc));
  const qty = Math.max(1, Number(quantity) || 1);

  useEffect(() => {
    api.get('/policies').then((r) => setPolicies(Array.isArray(r) ? r : [])).catch(() => {});
    api.get('/products').then((rows) => {
      const l = Array.isArray(rows) ? rows : []; setProducts(l);
      const carried = l.find((i) => i.id === Number(initialContext?.product_id));
      const c = (carried && carried.stock > 0 ? carried : null) || l.find((i) => i.stock > 0) || l[0];
      if (c) { setProductId(String(c.id)); setQuantity(Number(initialContext?.quantity || Math.min(2, c.stock || 1))); setOpening(Math.round(Number(initialContext?.buyer_offer || initialContext?.latest_buyer_offer || c.unit_price * 0.45))); setPersona(initialContext?.buyer_persona || initialContext?.persona || 'hard_bargainer'); }
    }).catch((e) => setError(e.message || 'Could not load the catalogue.'));
  }, [initialContext?.product_id]);

  useEffect(() => {
    if (!playing) return undefined;
    const id = window.setInterval(() => setStep((s) => { if (s >= 6) { setPlaying(false); return 6; } return s + 1; }), 1400 / speed);
    return () => window.clearInterval(id);
  }, [playing, speed]);

  const pctBelow = floor ? Math.round((1 - opening / floor) * 100) : 0;
  const baseCounter = Math.round(opening + (list - opening) * 0.48);
  const agentCounter = Math.round(trial?.recommended_unit_price ?? Math.max(floor, Math.min(list, baseCounter)));
  const baseAcc = Math.round(clamp(70 + (1 - opening / Math.max(1, list)) * 40, 50, 96));
  const side = (counter, acc, protectedSide) => {
    const profit = (counter - cost) * qty; const concession = (list - counter) * qty;
    return { counter, profit, expected: Math.round(profit * acc / 100), margin: counter ? Math.round(((counter - cost) / counter) * 100) : 0, acc, concession, ok: counter >= floor };
  };
  const base = side(baseCounter, baseAcc); const agent = side(agentCounter, baseAcc - 1);

  const run = async () => {
    if (!product) return onNotify?.('Choose a product before running the simulation.', 'error');
    setLoading(true); setError(''); setStep(0); setPlaying(false);
    try {
      const data = await api.post('/digital-twin/simulate', { product_id: product.id, quantity: qty, buyer_budget: Math.round(list * 0.94), buyer_offer: Math.round(opening), buyer_persona: persona, round_number: Number(initialContext?.round_number || 1), previous_rejections: Number(initialContext?.previous_rejections || 0), opening_anchors: anchorsFor(list, opening) });
      setResult(data); setStep(1); setPlaying(true);
      onNotify?.('Anchor counterfactual simulation started');
    } catch (e) { setError(e.message || 'The simulation could not be completed.'); onNotify?.(e.message || 'The simulation could not be completed.', 'error'); }
    finally { setLoading(false); }
  };

  const pos = (v) => `${clamp((v / Math.max(1, list)) * 100, 0, 100)}%`;
  const facts = [['Product list price', formatINR(list)], ['Verified product cost', formatINR(cost)], ['Minimum margin price', formatINR(minMargin)], ['Maximum discount price', formatINR(maxDisc)]];
  const fin = step >= 6;
  const Stat = ({ s }) => <dl className="aa-stats"><div><dt>Potential profit</dt><dd className={s.profit < 0 ? 'bad' : ''}>{formatINR(s.profit)}</dd></div><div><dt>Expected profit</dt><dd>{formatINR(Math.max(0, s.expected))}</dd></div><div><dt>Gross margin</dt><dd className={s.margin < 0 ? 'bad' : ''}>{s.margin}%</dd></div><div><dt>Acceptance</dt><dd>{s.acc}%</dd></div><div><dt>Total concession</dt><dd>{formatINR(s.concession)}</dd></div><div><dt>Policy</dt><dd className={s.ok ? 'ok' : 'bad'}>{s.ok ? 'Passed' : 'Blocked'}</dd></div></dl>;

  return <div className={`content-stack aa-page ${full ? 'aa-full' : ''}`}>
    <section className="aa-shell">
      <header className="aa-head">
        <div><span className="rr-pill"><i/> Anti-anchoring counterfactual planner</span><h2>Anti-Anchoring Intelligence</h2><p>Negotiate on commercial value, not the buyer's opening number.</p></div>
        <div className="aa-head-actions"><button className="aa-btn" onClick={() => setFull((f) => !f)}>{full ? <Minimize2 size={15}/> : <Eye size={15}/>}{full ? 'Exit Full-Screen' : 'Full-Screen Simulation'}</button><button className="aa-btn primary" onClick={run} disabled={loading || !product}><Play size={15}/>{loading ? 'Running…' : 'Run Anchor Simulation'}</button></div>
      </header>

      <div className="aa-facts">{facts.map(([k, v], i) => <div key={k} style={{ animationDelay: `${i * 70}ms` }}><small>{k}</small><strong>{v}</strong></div>)}
        <div className="lock" style={{ animationDelay: '280ms' }}><small>Minimum permissible price</small><Lock size={12}/><strong>{formatINR(floor)}</strong></div>
        <div className="tgt" style={{ animationDelay: '350ms' }}><small>Independent target price</small><strong>{formatINR(floor)}</strong></div>
        <div style={{ animationDelay: '420ms' }}><small>Concession flexibility</small><strong>{formatINR(Math.max(0, list - floor))}</strong></div>
        <div style={{ animationDelay: '490ms' }}><small>Available inventory</small><strong>{product?.stock ?? 0} units</strong></div></div>

      <div className="aa-offer">
        <div className="aa-offer-top"><div><span className="rr-kicker">Buyer's opening offer</span><div className="aa-big">{formatINR(opening)}</div></div>
          <div className="aa-selects"><label>Product<select value={productId} onChange={(e) => { const p = products.find((x) => x.id === Number(e.target.value)); setProductId(e.target.value); setOpening(Math.round(p.unit_price * 0.45)); setResult(null); setStep(0); }}>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>Qty<input type="number" min="1" value={quantity} onChange={(e) => setQuantity(e.target.value)}/></label></div>
          <span className={`aa-below ${pctBelow > 0 ? '' : 'ok'}`}>{pctBelow > 0 ? `${pctBelow}% below independent target` : 'At or above independent target'}</span></div>
        <input className="aa-range" type="range" min={Math.round(list * 0.1)} max={Math.max(Math.round(list * 1.05), 2)} value={opening} style={{ '--p': `${clamp(((opening - list * 0.1) / Math.max(1, list * 0.95)) * 100, 0, 100)}%` }} onChange={(e) => { setOpening(Number(e.target.value)); setResult(null); setStep(0); setPlaying(false); }}/>
        <div className="aa-pills">{PRESETS.map(([l, f]) => <button key={l} className={Math.abs(opening - list * f) < list * 0.02 ? 'on' : ''} onClick={() => { setOpening(Math.round(list * f)); setResult(null); setStep(0); setPlaying(false); }}>{l}</button>)}</div>
        <div className="aa-scale">
          <div className="aa-blocked" style={{ width: pos(floor) }}><span>Policy-blocked region</span><i/></div>
          <div className="aa-line"><i className="fill" style={{ width: pos(opening) }}/>
            <div className="aa-mark open" style={{ left: pos(opening) }}><span/><b>Opening</b><small>{formatINR(opening)}</small></div>
            <div className="aa-mark cost" style={{ left: pos(cost) }}><span/><b>Cost</b><small>{formatINR(cost)}</small></div>
            <div className="aa-mark list" style={{ left: pos(list) }}><span/><b>List</b><small>{formatINR(list)}</small></div></div></div>
      </div>

      <div className="aa-versus">
        <article className="aa-side red"><i className="aa-top"/><small className="aa-eyebrow">Isolated experimental baseline</small><h3>Anchor-Sensitive Seller</h3>
          <div className="aa-flow"><div><User size={16}/><b>{formatINR(opening)}</b><small>Buyer opens</small></div><div className="aa-pipe"><i style={{ width: `${Math.min(step, 6) / 6 * 100}%` }}/></div><div><Pulse size={16}/><b>{step >= 3 ? formatINR(base.counter) : '—'}</b><small>Seller counters</small></div></div>
          <Track steps={BASE_STEPS} step={step} tone="a"/><Stat s={base}/></article>
        <article className="aa-side green"><i className="aa-top"/><small className="aa-eyebrow">Commercially grounded</small><h3>AgentX Anti-Anchoring Seller</h3>
          <div className="aa-flow"><div><User size={16}/><b>{formatINR(opening)}</b><small>Buyer opens</small></div><div className="aa-pipe g"><i style={{ width: `${Math.min(step, 6) / 6 * 100}%` }}/></div><div><Sparkles size={16}/><b>{step >= 3 ? formatINR(agent.counter) : '—'}</b><small>Seller counters</small></div></div>
          <Track steps={AGENT_STEPS} step={step} tone="b"/><Stat s={agent}/></article>
      </div>

      <footer className="gf-controls aa-controls">
        <button className="gf-btn" onClick={() => { setPlaying(false); setStep(0); }}><RotateCcw size={14}/>Reset</button>
        <button className="gf-btn" onClick={() => { setPlaying(false); setStep((s) => Math.max(0, s - 1)); }}><ArrowRight size={14} className="flip"/>Previous</button>
        <button className="gf-btn primary" onClick={() => { if (!result) return run(); if (fin) setStep(1); setPlaying((p) => !p || fin); }}>{playing && !fin ? <><Pause size={14}/>Pause</> : <><Play size={14}/>{fin ? 'Replay' : 'Play'}</>}</button>
        <button className="gf-btn" onClick={() => { setPlaying(false); setStep((s) => Math.min(6, s + 1)); }}><ArrowRight size={14}/>Next Step</button>
        <label className="gf-speed">Speed<select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}><option value={0.5}>0.5×</option><option value={1}>1×</option><option value={2}>2×</option></select></label>
        <div className="gf-timeline">{[1, 2, 3, 4, 5, 6].map((n) => <button key={n} className={step >= n ? 'on' : ''} onClick={() => { setPlaying(false); setStep(n); }}>{n}</button>)}</div>
      </footer>

      <div className="aa-bottom">
        <section><span className="rr-kicker">Anchor influence</span><h4>Observable commercial impact</h4><div className="aa-trio"><div><small>Opening deviation</small><strong>{Math.max(0, pctBelow)}%</strong></div><div><small>Baseline sensitivity</small><strong>{Math.round(clamp((1 - base.counter / Math.max(1, list)) * 100, 0, 100))}%</strong></div><div><small>Concession exposure</small><strong>{formatINR(Math.max(0, agent.counter - base.counter) * qty || Math.max(0, floor - base.counter) * qty)}</strong></div></div></section>
        <section><span className="rr-kicker">Concession protection</span><h4>Same evidence, different response</h4><p>{pctBelow > 0 ? `The opening offer is ${formatINR(Math.max(0, floor - opening))} below the mandatory price floor. ` : 'The opening offer clears the price floor. '}AgentX anchors to verified cost and policy, so the buyer's first number cannot move its reservation floor{base.counter < floor ? ` and it avoids ${formatINR((floor - base.counter) * qty)} of unnecessary concession` : ''}.</p>{trial?.interpretation && <small className="aa-note"><ShieldCheck size={13}/> {trial.interpretation}</small>}</section>
      </div>
    </section>
    {error && <div className="inline-error">{error}</div>}
    {initialContext?.negotiation_id && <div className="linked-session-note"><Activity size={15}/><span><strong>Linked to negotiation</strong><small>Buyer {initialContext.buyer_name || 'Agent'} · Session {String(initialContext.negotiation_id).slice(0, 8)}</small></span></div>}
    {result && <section className="anti-next-step panel"><div><div className="eyebrow">STEP 03 · CONTINUE THE WORKFLOW</div><h2>Experiment complete. Return to the deal.</h2><p>The experiment is advisory. It does not change inventory, negotiate with the buyer or reserve a product.</p></div><div className="anti-next-actions"><button className="outline-button" onClick={() => onBackTwin?.()}><ArrowLeft size={15}/> Back to Digital Twin</button><button className="outline-button" onClick={() => onBackNegotiation?.()}>Back to negotiation</button></div></section>}
    <div className="data-footnote"><CircleHelp size={14}/> This is a controlled counterfactual replay, not a claim that buyer acceptance probabilities are calibrated. The reservation floor is the deterministic value derived from store cost and policy.</div>
  </div>;
}
