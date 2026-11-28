import React, { useEffect, useState } from 'react';
import { Activity, ArrowRight, Check, CircleHelp, GitBranch, Layers3, RefreshCw, ShieldCheck, Sparkles, Target, TrendingUp, X } from 'lucide-react';
import { api, formatINR } from '../api';

export default function DigitalTwin({ onNotify }) {
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ product_id: '', quantity: 2, buyer_budget: 76000, buyer_offer: 69000, buyer_persona: 'cooperative', opening_anchors: [42000, 63000, 80000] });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activePath, setActivePath] = useState(null);
  useEffect(() => { api.get('/products').then((p) => { setProducts(p); if (p.length) setForm((x) => ({ ...x, product_id: String(p[0].id), buyer_budget: p[0].unit_price * .94, buyer_offer: p[0].unit_price * .82, opening_anchors: [p[0].unit_price * .5, p[0].unit_price * .75, p[0].unit_price * .95] })); }).catch((e) => onNotify(e.message, 'error')); }, []);
  const product = products.find((p) => p.id === Number(form.product_id));
  const run = async () => {
    setLoading(true);
    try { const data = await api.post('/digital-twin/simulate', { ...form, product_id: Number(form.product_id), quantity: Number(form.quantity), buyer_budget: Number(form.buyer_budget), buyer_offer: Number(form.buyer_offer) }); setResult(data); setActivePath(data.paths?.[0]?.id); onNotify('Digital Twin completed. All displayed price paths were policy-filtered.'); }
    catch (e) { onNotify(e.message, 'error'); }
    finally { setLoading(false); }
  };
  const chosen = result?.paths?.find((p) => p.id === activePath) || result?.paths?.[0];
  return <div className="content-stack">
    <section className="panel twin-controls">
      <div className="strategy-bar"><div className="eyebrow">SCENARIO INPUTS</div><div className="control-explainer"><CircleHelp size={14}/> Simulated acceptance values are heuristic estimates, not calibrated probabilities.</div></div>
      <div className="twin-form-grid">
        <label className="field product-field"><span>Product</span><select value={form.product_id} onChange={(e) => { const p = products.find((x) => x.id === Number(e.target.value)); setForm({ ...form, product_id: e.target.value, buyer_budget: p?.unit_price * .94, buyer_offer: p?.unit_price * .82, opening_anchors: [p?.unit_price * .5, p?.unit_price * .75, p?.unit_price * .95] }); setResult(null); }}>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label className="field"><span>Quantity</span><input type="number" min="1" max={product?.stock || 999} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })}/></label>
        <label className="field"><span>Buyer budget / unit</span><input type="number" value={form.buyer_budget} onChange={(e) => setForm({ ...form, buyer_budget: e.target.value })}/></label>
        <label className="field"><span>Latest buyer offer / unit</span><input type="number" value={form.buyer_offer} onChange={(e) => setForm({ ...form, buyer_offer: e.target.value })}/></label>
        <label className="field"><span>Buyer behaviour</span><select value={form.buyer_persona} onChange={(e) => setForm({ ...form, buyer_persona: e.target.value })}><option value="cooperative">Cooperative</option><option value="hard_bargainer">Hard bargainer</option><option value="manipulator">Manipulator</option><option value="extreme_anchor">Extreme anchor</option><option value="deadlock">Deadlock</option><option value="strategic_bundle">Strategic bundle</option></select></label>
      </div>
      <div className="twin-controls-footer"><div className="anchor-inputs"><span>Anchor replay (₹)</span>{form.opening_anchors.map((a, i) => <input key={i} type="number" value={Math.round(a)} onChange={(e) => setForm({ ...form, opening_anchors: form.opening_anchors.map((x, j) => j === i ? Number(e.target.value) : x) })}/>)}</div><button className="primary-button" onClick={run} disabled={loading || !product}><Sparkles size={16}/>{loading ? 'Simulating...' : 'Run counterfactual simulation'}</button></div>
    </section>

    {result ? <>
      <section className="recommendation-banner"><div className="recommendation-icon"><Sparkles size={21}/></div><div className="recommendation-copy"><span className="eyebrow">RISK-AWARE RECOMMENDATION · POLICY-FILTERED</span><h2>{result.recommendation.action.replaceAll('_', ' ')}</h2><p>{result.method}</p></div><div className="recommendation-metric"><small>EXPECTED PROFIT ESTIMATE</small><strong>{formatINR(result.recommendation.expected_profit_estimate)}</strong></div><div className="recommendation-metric"><small>ACCEPTANCE ESTIMATE</small><strong>{Math.round((result.recommendation.acceptance_estimate || 0) * 100)}%</strong></div><span className="valid-pill"><ShieldCheck size={13}/> Policy valid</span></section>
      <div className="twin-main-grid">
        <section className="panel future-panel"><div className="panel-heading"><div><div className="eyebrow">MULTI-FUTURE SIMULATOR</div><h2>Counterfactual decision graph</h2><p>Choose a future path to inspect its economics and validation.</p></div><span className="soft-badge">{result.paths.length} futures modelled</span></div>
          <div className="current-state-node"><small>CURRENT STATE · ROUND {result.current_state.round}</small><strong>{formatINR(result.current_state.list_price)}</strong><span>List price / unit</span></div>
          <div className="future-branches"><div className="branch-line"/>{result.paths.map((path, i) => <button key={path.id} onClick={() => setActivePath(path.id)} className={`future-card ${activePath === path.id ? 'selected' : ''} ${!path.policy_valid ? 'blocked' : ''}`}><span className="future-rank">{i === 0 ? 'RECOMMENDED' : `RANK ${i + 1}`}</span><strong>{path.action.replaceAll('_', ' ')}</strong><b>{formatINR(path.unit_price)} <small>/ unit</small></b><div className="future-card-stats"><span>{Math.round(path.acceptance_estimate * 100)}% est. accept</span><span>{formatINR(path.expected_profit)} EV</span></div><em className={path.policy_valid ? 'path-valid' : 'path-blocked'}>{path.policy_valid ? <><Check size={11}/> Policy valid</> : <><X size={11}/> Blocked</>}</em></button>)}</div>
          <div className="selected-path-detail"><div><span className="eyebrow">SELECTED COUNTERFACTUAL</span><strong>{chosen?.action.replaceAll('_', ' ')}</strong><p>{chosen?.rationale}</p></div><div className="selected-path-stats"><div><small>Offer / unit</small><strong>{formatINR(chosen?.unit_price)}</strong></div><div><small>Potential profit</small><strong>{formatINR(chosen?.gross_profit)}</strong></div><div><small>Expected profit</small><strong>{formatINR(chosen?.expected_profit)}</strong></div></div></div>
        </section>
        <section className="panel anchor-panel"><div className="panel-heading"><div><div className="eyebrow">ANTI-ANCHORING INTELLIGENCE</div><h2>Opening anchor replay</h2><p>Compare buyer starts without changing store economics.</p></div><Target size={19} className="muted-icon"/></div>
          <div className="anchor-chart">{result.anchor_sensitivity.map((a, i) => <div className="anchor-row" key={i}><span>{formatINR(a.buyer_anchor)}</span><div className="anchor-track"><i style={{ width: `${Math.min(100, a.buyer_anchor / product.unit_price * 100)}%` }}/></div><div className="anchor-result"><b>Floor {formatINR(a.seller_reservation_floor)}</b><small>{a.recommended_action.replaceAll('_', ' ')}{a.recommended_unit_price != null ? ` · ${formatINR(a.recommended_unit_price)}` : ''}</small></div></div>)}</div>
          <div className="invariance-callout"><ShieldCheck size={17}/><div><strong>Reservation floor invariant</strong><p>Anchor effect on floor: ₹0. The minimum acceptable price is derived from store cost and policy, not the buyer's opening number.</p></div></div>
          <div className="panel-subheading">Value-aware bundle options</div>
          {result.bundle_options?.length ? result.bundle_options.slice(0, 3).map((b) => <div className="bundle-row" key={b.id}><div><strong>{b.name}</strong><small>{b.lines.length} verified lines</small></div><div><b>{formatINR(b.bundle_total)}</b><span>{formatINR(b.gross_profit)} profit</span></div></div>) : <div className="empty-inline">No compatible stocked add-ons found for this product and quantity.</div>}
        </section>
      </div>
    </> : <section className="panel twin-empty"><div className="empty-illustration"><GitBranch size={28}/><Sparkles size={16}/></div><h2>Model possible negotiation futures</h2><p>The Digital Twin compares policy-valid decisions, estimates commercial outcomes and replays different buyer anchors. Run a scenario to inspect its decision graph.</p><div className="empty-feature-row"><span><Check size={13}/> Policy-filtered futures</span><span><Check size={13}/> Anchor invariance</span><span><Check size={13}/> Bundle candidates</span></div></section>}
    <div className="data-footnote"><CircleHelp size={14}/> The Digital Twin is an enumerative decision simulator. Buyer acceptance estimates are heuristic and must be calibrated against representative agentic buyer runs.</div>
  </div>;
}
