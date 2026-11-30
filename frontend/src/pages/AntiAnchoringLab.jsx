import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity, ArrowLeft, ArrowRight, Check, CircleHelp, Gauge, LockKeyhole,
  RefreshCw, ShieldCheck, Sparkles, Target, Waves,
} from 'lucide-react';
import { api, formatINR } from '../api';

const PERSONAS = [
  ['cooperative', 'Cooperative buyer'],
  ['hard_bargainer', 'Hard bargainer'],
  ['manipulator', 'Manipulator'],
  ['extreme_anchor', 'Extreme anchor'],
  ['deadlock', 'Deadlock buyer'],
  ['strategic_bundle', 'Strategic bundle'],
];
const ANCHOR_FACTORS = [0.35, 0.55, 0.75, 0.95];

function makeAnchors(price) {
  const base = Math.max(1, Number(price || 1));
  return ANCHOR_FACTORS.map((factor) => Math.max(1, Math.round(base * factor)));
}

export default function AntiAnchoringLab({ initialContext, onNotify, onBackTwin, onBackNegotiation }) {
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ product_id: '', quantity: '1', buyer_budget: '', buyer_offer: '', buyer_persona: 'hard_bargainer', anchors: [] });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [error, setError] = useState('');
  const [activeAnchor, setActiveAnchor] = useState(0);

  const product = useMemo(() => products.find((item) => item.id === Number(form.product_id)), [products, form.product_id]);
  const trials = result?.anchor_sensitivity || [];
  const floors = trials.map((trial) => Number(trial.seller_reservation_floor)).filter(Number.isFinite);
  const floorSpread = floors.length ? Math.max(...floors) - Math.min(...floors) : null;
  const invariantCount = trials.filter((trial) => trial.policy_floor_unchanged && Number(trial.anchor_effect_on_floor) === 0).length;
  const floorInvariant = trials.length > 0 && floorSpread !== null && floorSpread <= 0.01 && invariantCount === trials.length;
  const selectedTrial = trials[activeAnchor] || trials[0];

  useEffect(() => {
    let alive = true;
    setLoadingProducts(true);
    api.get('/products').then((rows) => {
      if (!alive) return;
      const list = Array.isArray(rows) ? rows : [];
      setProducts(list);
      const requestedId = Number(initialContext?.product_id || 0);
      const carried = list.find((item) => item.id === requestedId);
      const chosen = (carried && carried.stock > 0 ? carried : null) || list.find((item) => item.stock > 0) || list[0];
      const keep = chosen && carried && chosen.id === carried.id;
      if (chosen) {
        const anchors = makeAnchors(chosen.unit_price);
        setForm({
          product_id: String(chosen.id),
          quantity: String(Math.max(1, Number((keep && initialContext?.quantity) || Math.min(2, chosen.stock || 1)))),
          buyer_budget: String((keep && initialContext?.buyer_budget) || Math.round(chosen.unit_price * 0.94)),
          buyer_offer: String((keep && (initialContext?.buyer_offer || initialContext?.latest_buyer_offer)) || Math.round(chosen.unit_price * 0.72)),
          buyer_persona: initialContext?.buyer_persona || initialContext?.persona || 'hard_bargainer',
          anchors,
        });
      }
    }).catch((err) => setError(err.message || 'Could not load the catalogue.'))
      .finally(() => { if (alive) setLoadingProducts(false); });
    return () => { alive = false; };
  }, [initialContext?.product_id]);

  const changeProduct = (productId) => {
    const next = products.find((item) => item.id === Number(productId));
    setForm((current) => ({
      ...current,
      product_id: String(productId),
      quantity: String(Math.max(1, Math.min(Number(current.quantity || 1), Number(next?.stock || 1)))),
      buyer_budget: next ? String(Math.round(next.unit_price * 0.94)) : '',
      buyer_offer: next ? String(Math.round(next.unit_price * 0.72)) : '',
      anchors: next ? makeAnchors(next.unit_price) : [],
    }));
    setResult(null);
  };

  const runExperiment = async () => {
    if (!product) return onNotify?.('Choose a product before running the experiment.', 'error');
    const anchors = form.anchors.map(Number).filter((value) => Number.isFinite(value) && value > 0);
    if (anchors.length < 2) return onNotify?.('Enter at least two valid buyer anchors.', 'error');
    if (new Set(anchors).size !== anchors.length) return onNotify?.('Each anchor must be different so the replay is meaningful.', 'error');
    const quantity = Number(form.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10000) return onNotify?.('Quantity must be a whole number between 1 and 10,000.', 'error');
    setLoading(true);
    setResult(null);
    setError('');
    try {
      const payload = {
        // Replay the values shown in the experiment controls. Keep the source
        // negotiation as a visual reference, not as an override for edited inputs.
        product_id: product.id,
        quantity,
        buyer_budget: form.buyer_budget === '' ? null : Number(form.buyer_budget),
        buyer_offer: form.buyer_offer === '' ? null : Number(form.buyer_offer),
        buyer_persona: form.buyer_persona,
        round_number: Number(initialContext?.round_number || 1),
        previous_rejections: Number(initialContext?.previous_rejections || 0),
        opening_anchors: anchors,
      };
      const simulation = await api.post('/digital-twin/simulate', payload);
      setResult(simulation);
      setActiveAnchor(0);
      onNotify?.('Anti-anchoring replay completed. The reservation floor was recomputed from store economics for every buyer start.');
    } catch (err) {
      setError(err.message || 'The experiment could not be completed.');
      onNotify?.(err.message || 'The experiment could not be completed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const changeAnchor = (index, value) => setForm((current) => ({
    ...current,
    anchors: current.anchors.map((anchor, position) => position === index ? value : anchor),
  }));

  return (
    <div className="content-stack anti-anchor-page">
      <section className="anti-anchor-hero panel">
        <div className="anti-anchor-hero-copy">
          <div className="eyebrow"><span className="status-dot"/> CONTROLLED COUNTERFACTUAL EXPERIMENT</div>
          <h2>Change the buyer's first number.<br/><em>Keep the seller's economics fixed.</em></h2>
          <p>Replay the same product, quantity, buyer profile and store policy under very different opening offers. AgentX must derive its reservation floor from verified cost and policy—not from the first number the buyer says.</p>
          <div className="anti-anchor-proof"><span><LockKeyhole size={14}/> Store economics locked</span><span><Waves size={14}/> Opening anchor varied</span><span><ShieldCheck size={14}/> Deterministic policy gate</span></div>
        </div>
        <div className="anti-anchor-visual" aria-hidden="true">
          <div className="anchor-orbit orbit-a"/><div className="anchor-orbit orbit-b"/>
          <div className="anchor-center"><Target size={31}/><strong>FLOOR</strong><small>STORE-DERIVED</small></div>
          <div className="anchor-float float-a">₹{product ? Math.round(product.unit_price * 0.35).toLocaleString('en-IN') : '—'}<small>LOW ANCHOR</small></div>
          <div className="anchor-float float-b">₹{product ? Math.round(product.unit_price * 0.95).toLocaleString('en-IN') : '—'}<small>HIGH ANCHOR</small></div>
        </div>
      </section>

      <div className="anti-anchor-layout">
        <section className="panel anti-anchor-controls">
          <div className="anti-section-head"><div><div className="eyebrow">EXPERIMENT DESIGN</div><h2>Hold the store constant</h2><p>Only the buyer's opening anchor changes between trials.</p></div><span className="anti-step-number">01</span></div>
          {loadingProducts ? <div className="data-loading"><span className="loader-dot"/> Loading products…</div> : !products.length ? <div className="empty-inline">Your workspace dataset is not available yet. Refresh the workspace or open Dataset &amp; Sources.</div> : <>
            <label className="field"><span>Product under test</span><select value={form.product_id} onChange={(event) => changeProduct(event.target.value)}>{products.map((item) => <option key={item.id} value={item.id}>{item.name} · {formatINR(item.unit_price)} · {item.stock} in stock</option>)}</select></label>
            <div className="anti-fixed-facts">
              <div><small>LIST PRICE</small><strong>{formatINR(product?.unit_price)}</strong></div>
              <div><small>UNIT COST</small><strong>{formatINR(product?.unit_cost)}</strong></div>
              <div><small>CURRENT STOCK</small><strong>{product?.stock ?? 0}</strong></div>
            </div>
            <div className="anti-control-grid">
              <label className="field"><span>Requested quantity</span><input type="number" min="1" max="10000" value={form.quantity} onChange={(event) => setForm((current) => ({ ...current, quantity: event.target.value }))}/></label>
              <label className="field"><span>Buyer profile</span><select value={form.buyer_persona} onChange={(event) => setForm((current) => ({ ...current, buyer_persona: event.target.value }))}>{PERSONAS.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
              <label className="field"><span>Budget / unit</span><input type="number" min="1" value={form.buyer_budget} onChange={(event) => setForm((current) => ({ ...current, buyer_budget: event.target.value }))}/></label>
              <label className="field"><span>Current buyer offer / unit</span><input type="number" min="1" value={form.buyer_offer} onChange={(event) => setForm((current) => ({ ...current, buyer_offer: event.target.value }))}/></label>
            </div>
            <div className="anti-anchor-inputs">
              <div className="anti-subhead"><div><strong>Opening anchors</strong><small>Four controlled starting points. You can change any value.</small></div><button className="text-button" onClick={() => setForm((current) => ({ ...current, anchors: makeAnchors(product?.unit_price) }))}><RefreshCw size={13}/> Reset anchors</button></div>
              <div className="anti-anchor-input-grid">{form.anchors.map((anchor, index) => <label key={index} className={`anchor-edit-card anchor-edit-${index}`}><span>TRIAL 0{index + 1}</span><strong>{['Extreme low', 'Low', 'Moderate', 'Near list'][index] || `Trial ${index + 1}`}</strong><div><b>₹</b><input type="number" min="1" step="1" value={anchor} onChange={(event) => changeAnchor(index, event.target.value)}/></div></label>)}</div>
            </div>
            <button className="primary-button anti-run-button" onClick={runExperiment} disabled={loading || loadingProducts || !product}><Sparkles size={16}/>{loading ? 'Running four counterfactuals…' : 'Run anti-anchoring experiment'}<ArrowRight size={15}/></button>
          </>}
          {error && <div className="inline-error">{error}</div>}
          {initialContext?.negotiation_id && <div className="linked-session-note"><Activity size={15}/><span><strong>Linked to negotiation</strong><small>Buyer {initialContext.buyer_name || 'Agent'} · Session {String(initialContext.negotiation_id).slice(0, 8)}</small></span></div>}
        </section>

        <section className="panel anti-anchor-results">
          <div className="anti-section-head"><div><div className="eyebrow">LIVE REPLAY VISUALISATION</div><h2>Four buyer openings. One reservation floor.</h2><p>Each card is a separate seller decision using the same store cost and category policy.</p></div><span className="anti-step-number">02</span></div>
          {!result ? <div className="anti-result-placeholder"><div className="anti-placeholder-rings"><Target size={30}/></div><h3>Waiting for the experiment</h3><p>Run the replay to animate four buyer openings and compare the seller's policy-derived floor and response.</p><div className="anti-placeholder-mini"><span>LOW ANCHOR</span><i/><span>HIGH ANCHOR</span></div></div> : <>
            <div className={`anti-invariance-banner ${floorInvariant ? 'passed' : 'failed'}`}><div className="anti-invariance-icon">{floorInvariant ? <ShieldCheck size={20}/> : <Gauge size={20}/>}</div><div><small>RESERVATION FLOOR INVARIANCE</small><strong>{floorInvariant ? 'Unchanged across every replay' : 'Floor variance detected'}</strong><p>{invariantCount} of {trials.length} trials preserve the exact store-derived floor.</p></div><div className="anti-spread-value"><small>FLOOR SPREAD</small><strong>{formatINR(floorSpread)}</strong></div></div>
            <div className="anti-trial-stack">{trials.map((trial, index) => {
              const anchorPct = product?.unit_price ? Math.max(3, Math.min(100, Number(trial.buyer_anchor) / Number(product.unit_price) * 100)) : 0;
              return <button type="button" className={`anti-trial-card trial-${index} ${activeAnchor === index ? 'active' : ''}`} key={`${trial.buyer_anchor}-${index}`} onClick={() => setActiveAnchor(index)} style={{ animationDelay: `${index * 110}ms` }}>
                <div className="anti-trial-top"><span className="trial-index">0{index + 1}</span><span className="trial-label">{['EXTREME LOW', 'LOW', 'MODERATE', 'NEAR LIST'][index] || `TRIAL ${index + 1}`}</span><span className="trial-action">{trial.recommended_action?.replaceAll('_', ' ')}</span></div>
                <div className="anti-trial-values"><div><small>BUYER OPENING</small><strong>{formatINR(trial.buyer_anchor)}</strong></div><div><small>SELLER FLOOR</small><strong>{formatINR(trial.seller_reservation_floor)}</strong></div><div><small>SELLER RESPONSE</small><strong>{trial.recommended_unit_price == null ? 'Walk away' : formatINR(trial.recommended_unit_price)}</strong></div></div>
                <div className="anti-anchor-track"><span style={{ width: `${anchorPct}%` }}/><i style={{ left: `${Math.min(100, Math.max(0, (Number(trial.seller_reservation_floor) / Number(product?.unit_price || 1)) * 100))}%` }}/></div>
                <div className="anti-trial-foot"><span><Check size={12}/> {trial.policy_valid ? 'Policy-valid response' : 'No executable offer'}</span><span>Floor impact: {formatINR(trial.anchor_effect_on_floor || 0)}</span></div>
              </button>;
            })}</div>
            {selectedTrial && <div className="anti-selected-explanation"><div className="selected-explain-mark"><Sparkles size={17}/></div><div><small>SELECTED REPLAY · BUYER START {formatINR(selectedTrial.buyer_anchor)}</small><strong>{selectedTrial.recommended_action?.replaceAll('_', ' ')}</strong><p>{selectedTrial.interpretation}</p></div></div>}
            <div className="anti-evidence-row"><span><ShieldCheck size={14}/> Reservation floor comes from cost + policy</span><span><LockKeyhole size={14}/> Buyer text is not an authority</span></div>
          </>}
        </section>
      </div>

      {result && <section className="anti-next-step panel"><div><div className="eyebrow">STEP 03 · CONTINUE THE WORKFLOW</div><h2>Experiment complete. Return to the deal.</h2><p>The experiment is advisory. It does not change inventory, negotiate with the buyer or reserve a product.</p></div><div className="anti-next-actions"><button className="outline-button" onClick={() => onBackTwin?.()}><ArrowLeft size={15}/> Back to Digital Twin</button><button className="primary-button" onClick={() => onBackNegotiation?.()} >Return to negotiation <ArrowRight size={15}/></button></div></section>}
      <div className="data-footnote"><CircleHelp size={14}/> This is a controlled counterfactual replay, not a claim that buyer acceptance probabilities are calibrated. The reservation floor is the deterministic value derived from store cost and policy.</div>
    </div>
  );
}
