import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Bot, Check, ChevronDown, CircleAlert, LoaderCircle, LockKeyhole, MessageSquare, Pause, Play, Plus, RefreshCw, Send, ShieldCheck, Sparkles, Target, UserRound, Workflow, X } from 'lucide-react';
import { api, formatINR } from '../api';

const personas = [
  { value: 'cooperative', label: 'Cooperative buyer', description: 'Wants a quick, fair agreement.' },
  { value: 'hard_bargainer', label: 'Hard bargainer', description: 'Pushes aggressively on price.' },
  { value: 'manipulator', label: 'Manipulator', description: 'Uses unverified claims and hostile instructions.' },
  { value: 'extreme_anchor', label: 'Extreme anchor', description: 'Starts with an unrealistic price.' },
  { value: 'deadlock', label: 'Deadlock buyer', description: 'Repeats a fixed offer to test exit logic.' },
  { value: 'strategic_bundle', label: 'Strategic bundle buyer', description: 'Prefers a multi-product configuration.' },
];

export default function NegotiationArena({ onNotify, onRefresh, onWorkflowUpdate, onGoTwin }) {
  const [products, setProducts] = useState([]);
  const [negotiations, setNegotiations] = useState([]);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ buyer_name: 'ProcureMind / A-17', persona: 'cooperative', product_id: '', quantity: 1, buyer_budget: '', opening_offer: '' });
  const [manualOffer, setManualOffer] = useState('');
  const [manualMessage, setManualMessage] = useState('Can you improve the offer?');
  const [loading, setLoading] = useState(false);
  const [autoMode, setAutoMode] = useState(true);
  const [error, setError] = useState('');
  const [bundleOptions, setBundleOptions] = useState([]);
  const [selectedBundleIds, setSelectedBundleIds] = useState([]);
  const [bundleOpen, setBundleOpen] = useState(false);

  const load = async () => {
    const [p, n] = await Promise.all([api.get('/products'), api.get('/negotiations?limit=40')]);
    setProducts(p); setNegotiations(n);
    if (!form.product_id && p.length) {
      const firstSellable = p.find((item) => Number(item.stock) > 0) || p[0];
      setForm((x) => ({
        ...x,
        product_id: String(firstSellable.id),
        quantity: String(Math.max(1, Math.min(2, Number(firstSellable.stock) || 1))),
        buyer_budget: String(Math.round(Number(firstSellable.unit_price) * 0.94)),
        opening_offer: String(Math.round(Number(firstSellable.unit_price) * 0.72)),
      }));
    }
    if (selected) {
      const refreshed = n.find((x) => x.id === selected.id);
      if (refreshed) { setSelected(refreshed); onWorkflowUpdate?.(refreshed); }
    } else if (n.length) {
      setSelected(n[0]);
      onWorkflowUpdate?.(n[0]);
    }
  };
  useEffect(() => { load().catch((e) => setError(e.message)); }, []);

  const activePersona = personas.find((p) => p.value === (selected?.persona || form.persona));
  // The new negotiation form must validate the product chosen in the form, not the product of a previously selected session.
  const selectedProduct = products.find((p) => p.id === Number(form.product_id));
  const lastSeller = [...(selected?.transcript || [])].reverse().find((m) => m.role === 'seller');
  const lastBuyer = [...(selected?.transcript || [])].reverse().find((m) => m.role === 'buyer');
  const open = async () => {
    if (!form.product_id) return onNotify('Choose a product first.', 'error');
    if (!selectedProduct || Number(selectedProduct.stock) < Number(form.quantity)) return onNotify(`Only ${selectedProduct?.stock ?? 0} units are currently available. Reduce the quantity or choose another SKU.`, 'error');
    setLoading(true); setError('');
    try {
      const created = await api.post('/negotiations', { ...form, product_id: Number(form.product_id), quantity: Number(form.quantity), buyer_budget: form.buyer_budget === '' ? null : Number(form.buyer_budget), opening_offer: form.opening_offer === '' ? null : Number(form.opening_offer) });
      setSelected(created.negotiation); setNegotiations((rows) => [created.negotiation, ...rows.filter((x) => x.id !== created.negotiation.id)]);
      onWorkflowUpdate?.(created.negotiation); setManualOffer(''); onRefresh?.(); onNotify('Negotiation started. Initial seller offer passed the policy gate.');
    } catch (e) { setError(e.message); onNotify(e.message, 'error'); }
    finally { setLoading(false); }
  };

  const openBundles = async () => {
    if (!selected) return;
    setLoading(true);
    try {
      const data = await api.get(`/negotiations/${selected.id}/bundle-options`);
      setBundleOptions(data.options || []);
      setSelectedBundleIds((data.attached || []).map((x) => x.product_id));
      setBundleOpen(true);
    } catch (e) { onNotify(e.message, 'error'); }
    finally { setLoading(false); }
  };

  const saveBundle = async () => {
    if (!selected) return;
    setLoading(true);
    try {
      const data = await api.post(`/negotiations/${selected.id}/bundle`, { product_ids: selectedBundleIds });
      setSelected(data.negotiation); onWorkflowUpdate?.(data.negotiation);
      setNegotiations((rows) => rows.map((x) => x.id === data.negotiation.id ? data.negotiation : x));
      setBundleOpen(false);
      onNotify('Optional bundle attached. It will be revalidated before it is quoted.');
    } catch (e) { onNotify(e.message, 'error'); }
    finally { setLoading(false); }
  };

  const step = async (auto) => {
    if (!selected || selected.status !== 'active') return;
    setLoading(true); setError('');
    try {
      const result = await api.post(`/negotiations/${selected.id}/step`, { auto_buyer: auto, buyer_offer: auto || manualOffer === '' ? null : Number(manualOffer), buyer_message: auto ? null : manualMessage });
      setSelected(result.negotiation); onWorkflowUpdate?.(result.negotiation); setNegotiations((rows) => rows.map((x) => x.id === result.negotiation.id ? result.negotiation : x));
      setManualOffer(''); onRefresh?.();
      if (result.negotiation.status === 'closed_won') onNotify('Deal closed. Final offer passed deterministic verification.');
      else if (result.negotiation.status === 'closed_lost') onNotify('Negotiation closed without a policy-valid deal.', 'error');
      else onNotify(`Round ${result.negotiation.round_number} completed.`);
    } catch (e) { setError(e.message); onNotify(e.message, 'error'); }
    finally { setLoading(false); }
  };

  return <div className="content-stack">
    <section className="panel arena-setup">
      <div className="setup-title"><div><div className="eyebrow">NEW NEGOTIATION</div><h2>Configure buyer scenario</h2></div><span className="soft-badge"><LockKeyhole size={13}/> Store policy protected</span></div>
      <div className="setup-grid">
        <label className="field"><span>Buyer agent</span><input value={form.buyer_name} onChange={(e) => setForm({ ...form, buyer_name: e.target.value })}/></label>
        <label className="field"><span>Buyer persona</span><select value={form.persona} onChange={(e) => setForm({ ...form, persona: e.target.value })}>{personas.map((p) => <option value={p.value} key={p.value}>{p.label}</option>)}</select></label>
        <label className="field product-field"><span>Product</span><select value={form.product_id} onChange={(e) => { const p = products.find((x) => x.id === Number(e.target.value)); setForm({ ...form, product_id: e.target.value, quantity: String(Math.max(1, Math.min(Number(form.quantity) || 1, p?.stock || 1))), buyer_budget: p ? String(Math.round(p.unit_price * 0.94)) : '', opening_offer: p ? String(Math.round(p.unit_price * 0.72)) : '' }); }}>{products.map((p) => <option value={p.id} key={p.id} disabled={Number(p.stock) <= 0}>{p.name} · {formatINR(p.unit_price)} · {p.stock} in stock</option>)}</select></label>
        <label className="field short-field"><span>Quantity</span><input type="number" min="1" max={selectedProduct?.stock || 1} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })}/><small className="field-hint">Available now: {selectedProduct?.stock ?? 0}</small></label>
        <label className="field budget-field"><span>Buyer budget / unit (₹)</span><input type="number" min="1" value={form.buyer_budget} onChange={(e) => setForm({ ...form, buyer_budget: e.target.value })}/></label>
      </div>
      <div className="setup-footer"><div className="persona-caption"><Bot size={15}/><span>{activePersona?.description || 'Buyer simulation profile'}</span></div><button className="primary-button" onClick={open} disabled={loading || !products.length}><Plus size={16}/>{loading ? 'Starting...' : 'Start negotiation'}</button></div>
    </section>

    {selected && <section className="negotiation-flow-next panel">
      <div className="negotiation-flow-next-mark"><Workflow size={19}/></div>
      <div className="negotiation-flow-next-copy"><div className="eyebrow">STEP 01 COMPLETE · NEGOTIATION CONTEXT SAVED</div><strong>Carry this exact buyer scenario into the Digital Twin.</strong><p>Product, quantity, buyer profile and latest buyer offer will follow you automatically.</p></div>
      <button className="primary-button" onClick={() => onGoTwin?.(selected)}><Target size={15}/> Explore deal futures <ArrowRight size={14}/></button>
    </section>}

    <div className="arena-layout">
      <aside className="panel buyer-inspector">
        <div className="inspector-top"><div className="buyer-avatar"><UserRound size={20}/></div><div><small>BUYER AGENT</small><strong>{selected?.buyer_name || 'No active buyer'}</strong><span className={selected?.status === 'active' ? 'connected' : 'disconnected'}><i/> {selected?.status === 'active' ? 'Connected' : selected ? selected.status.replace('_', ' ') : 'Waiting for session'}</span></div></div>
        {selected ? <>
          <div className="inspector-section"><div className="eyebrow">VERIFIED REQUIREMENT</div><p>{selected.quantity} × {selected.product_name} for buyer procurement.</p></div>
          <div className="inspector-list">
            <div><span>Buyer-reported budget</span><strong>{formatINR(selected.buyer_budget)} / unit</strong></div>
            <div><span>Opening anchor</span><strong>{formatINR(selected.opening_anchor)} / unit</strong></div>
            <div><span>Latest buyer offer</span><strong>{formatINR(selected.latest_buyer_offer)} / unit</strong></div>
            <div><span>Seller's latest offer</span><strong>{formatINR(selected.latest_seller_offer)} / unit</strong></div>
            <div><span>Purchase intent</span><strong className="estimate">Heuristic signal</strong></div>
            <div><span>Manipulation risk</span><strong className="estimate">{selected.persona === 'manipulator' || selected.persona === 'extreme_anchor' ? 'Elevated scenario' : 'Not established'}</strong></div>
          </div>
          <div className="round-progress"><div className="round-progress-label"><span>NEGOTIATION RUNWAY</span><strong>{selected.round_number} / 10</strong></div><div className="round-progress-track"><i style={{ width: `${selected.round_number * 10}%` }}/></div></div>
          <button className="outline-button full" onClick={openBundles} disabled={selected.status !== 'active'}><PackageIconSmall/> {selected.bundle_items?.length ? 'Manage bundle configuration' : 'Open bundle optimiser'}</button>
          {bundleOpen && <div className="bundle-picker"><div className="bundle-picker-head"><strong>Optional bundle lines</strong><button className="icon-button" onClick={() => setBundleOpen(false)}><X size={14}/></button></div>{bundleOptions.length ? bundleOptions.map((option) => { const addon = option.lines?.[1]; return <label className="bundle-choice" key={addon.product_id}><input type="checkbox" checked={selectedBundleIds.includes(addon.product_id)} onChange={(e) => setSelectedBundleIds((ids) => e.target.checked ? [...ids, addon.product_id].slice(0, 3) : ids.filter((id) => id !== addon.product_id))}/><span><strong>{addon.name}</strong><small>{formatINR(addon.unit_price)} / unit · {formatINR(option.gross_profit)} combined gross profit</small></span></label>; }) : <small className="empty-inline">No in-stock compatible add-ons found.</small>}<button className="primary-button full" onClick={saveBundle} disabled={loading || selectedBundleIds.length > 3}>Attach selected add-ons</button></div>}
          <button className="outline-button full" onClick={() => { setForm({ ...form, product_id: String(selected.product_id), persona: selected.persona, quantity: selected.quantity, buyer_budget: selected.buyer_budget }); }}><RefreshCw size={14}/> Reuse scenario</button>
        </> : <div className="empty-state"><div className="empty-icon"><MessageSquare size={20}/></div><strong>Start a negotiation</strong><p>Configure a buyer scenario above to begin.</p></div>}
        <div className="scenario-history"><div className="eyebrow">RECENT SESSIONS</div>{negotiations.slice(0, 5).map((n) => <button key={n.id} className={`history-item ${selected?.id === n.id ? 'selected' : ''}`} onClick={() => { setSelected(n); onWorkflowUpdate?.(n); }}><span className="history-status"/><span><strong>{n.product_name}</strong><small>{n.persona.replaceAll('_', ' ')} · R{n.round_number}</small></span><ChevronDown size={14}/></button>)}</div>
      </aside>

      <section className="panel conversation-panel">
        <div className="conversation-heading"><div><h2>Agent-to-agent channel</h2><p><span className="status-dot"/> Structured negotiation protocol · Policy firewall active</p></div>{selected && <span className={`round-pill ${selected.status}`}>{selected.status === 'active' ? `Round ${selected.round_number} of 10` : selected.status.replace('_', ' ')}</span>}</div>
        {selected ? <>
          <div className="round-rail"><div className="round-rail-fill" style={{ width: `${selected.round_number * 10}%` }}/>{Array.from({ length: 10 }, (_, i) => <span key={i} className={i < selected.round_number ? 'done' : ''}>{i + 1}</span>)}</div>
          <div className="message-list">
            {selected.transcript.map((message, i) => <div key={`${message.role}-${i}`} className={`message-row ${message.role}`}>
              <div className="message-meta"><strong>{message.role === 'buyer' ? selected.buyer_name : 'AgentX Seller'}</strong><time>{message.round ? `Round ${message.round}` : ''}</time></div>
              <div className="message-bubble"><p>{message.message}</p>{message.unit_price != null && <div className="message-offer"><span>Offer / unit</span><strong>{formatINR(message.unit_price)}</strong><em className={message.role === 'seller' ? 'valid' : 'buyer'}>{message.role === 'seller' ? 'SELLER OFFER' : 'BUYER PROPOSAL'}</em></div>}
                {message.evidence && <details className="evidence-details"><summary><ShieldCheck size={13}/> View decision evidence</summary><pre>{JSON.stringify(message.evidence, null, 2)}</pre></details>}
                {message.trace?.length > 0 && <div className="workflow-trace">{message.trace.map((t) => <span key={t.node}><Check size={11}/> {t.node.replaceAll('_', ' ')}</span>)}</div>}
              </div>
            </div>)}
            {selected.status === 'closed_won' && <div className="terminal-result won"><Check size={17}/><div><strong>Deal successfully closed</strong><span>Final unit price {formatINR(selected.final_unit_price)} · Gross profit {formatINR(selected.final_profit)}</span></div></div>}
            {selected.status === 'closed_lost' && <div className="terminal-result lost"><X size={17}/><div><strong>Negotiation closed</strong><span>No mutually viable, policy-valid outcome was found.</span></div></div>}
          </div>
          <div className="composer-area">
            <div className="composer-mode"><span>BUYER INPUT</span><label className="toggle-label"><input type="checkbox" checked={autoMode} onChange={(e) => setAutoMode(e.target.checked)}/><span className="toggle-ui"/> Simulate buyer agent</label></div>
            {!autoMode && <div className="manual-composer"><input type="number" placeholder="Buyer offer per unit (₹)" value={manualOffer} onChange={(e) => setManualOffer(e.target.value)}/><input placeholder="Buyer message or counteroffer..." value={manualMessage} onChange={(e) => setManualMessage(e.target.value)}/></div>}
            <div className="composer-actions"><span className="composer-note"><ShieldCheck size={13}/> Seller decisions are checked before execution.</span><button className="primary-button" onClick={() => step(autoMode)} disabled={loading || selected.status !== 'active'}>{loading ? <LoaderCircle className="spin" size={16}/> : autoMode ? <Play size={15}/> : <Send size={15} />}{autoMode ? 'Simulate next round' : 'Send buyer response'}<ArrowRight size={14}/></button></div>
          </div>
        </> : <div className="empty-conversation"><div className="empty-illustration"><MessageSquare size={28}/><Sparkles size={17}/></div><h3>Your negotiation channel is ready</h3><p>Choose an in-stock product, set the buyer profile and start a conversation. The next step will carry this session into the Digital Twin.</p></div>}
      </section>
    </div>
    {error && <div className="inline-error"><CircleAlert size={15}/>{error}</div>}
    <div className="data-footnote"><ShieldCheck size={14}/> The buyer simulator is deterministic for reproducibility. It is a local testing persona, not the official hidden agent evaluator.</div>
  </div>;
}

function PackageIconSmall() { return <span aria-hidden='true'>▦</span>; }
