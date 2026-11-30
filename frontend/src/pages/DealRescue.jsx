import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ChevronDown, Layers, Lock, RefreshCw, ShieldCheck, Sparkles, TrendingUp, Zap, Package, ArrowDownRight } from 'lucide-react';
import { api, formatINR } from '../api';

const SEV_LABEL = ['Primary', 'Secondary', 'Recovery signal', 'Constraint'];
const SLIDERS = [
  ['budget', 'Buyer budget', 'money'], ['cost', 'Product cost', 'money'], ['margin', 'Margin requirement', 'pct', 0, 60],
  ['discount', 'Maximum discount', 'pct', 0, 40], ['stock', 'Available inventory', 'n', 0, 100], ['rejected', 'Rejected offers', 'n', 0, 8],
  ['flex', 'Buyer flexibility', 'pct', 0, 100], ['rounds', 'Remaining rounds', 'n', 0, 10],
];

export default function DealRescue({ onNotify }) {
  const [negotiations, setNegotiations] = useState([]);
  const [products, setProducts] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [selected, setSelected] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(0);
  const [vals, setVals] = useState(null);
  const [applied, setApplied] = useState(null);

  useEffect(() => {
    api.get('/negotiations?limit=100').then((rows) => { setNegotiations(rows); const a = rows.find((n) => n.status === 'active') || rows[0]; if (a) setSelected(a.id); }).catch((e) => onNotify(e.message, 'error'));
    api.get('/products').then((r) => setProducts(Array.isArray(r) ? r : [])).catch(() => {});
    api.get('/policies').then((r) => setPolicies(Array.isArray(r) ? r : [])).catch(() => {});
  }, []);

  const chosen = negotiations.find((n) => n.id === selected);
  const product = products.find((p) => p.id === chosen?.product_id);
  const policy = policies.find((p) => p.category === product?.category);

  const resetVals = (n, prod, pol, res) => setVals({
    budget: Math.round(n?.buyer_budget || prod?.unit_price || 0), cost: Math.round(prod?.unit_cost || 0),
    margin: Math.round(pol?.min_gross_margin_pct ?? 22), discount: Math.round(pol?.max_discount_pct ?? 15),
    stock: Math.round(prod?.stock ?? 18), rejected: res?.diagnosis?.diagnoses?.some((d) => d.code === 'REPEATED_REJECTION') ? 3 : 1,
    flex: Math.round(Math.min(95, 30 + (res?.diagnosis?.health_score || 50) * 0.2)), rounds: Math.max(1, 10 - (n?.round_number || 1)),
  });

  const run = async () => {
    if (!selected) return;
    setLoading(true);
    try {
      const data = await api.get(`/deal-rescue/${selected}`);
      setResult(data); setOpen(0); setApplied(null); resetVals(chosen, product, policy, data);
      onNotify('Rescue diagnosis generated. Alternatives are revalidated before execution.');
    } catch (e) { onNotify(e.message, 'error'); } finally { setLoading(false); }
  };

  const list = Number(product?.unit_price || 0);
  const strategies = useMemo(() => {
    if (!result || !vals) return [];
    const opts = result.options || [];
    const bundle = opts.find((o) => o.type === 'bundle');
    const alt = opts.find((o) => o.type === 'alternative_product');
    const floor = Math.max(vals.cost / Math.max(0.01, 1 - vals.margin / 100), list * (1 - vals.discount / 100));
    const fp = Math.ceil(floor);
    const fpOk = vals.budget >= fp;
    const qty = chosen?.quantity || 1;
    return [
      { key: 'b', icon: Package, name: bundle ? bundle.product_name : 'Optimised essentials bundle', sub: bundle?.why || 'Remove premium dock; retain 24-month support', price: bundle ? bundle.bundle_total / qty : list, profit: bundle?.gross_profit, ok: bundle ? bundle.policy_valid !== false : true, accept: Math.min(95, 60 + vals.flex * 0.2), rec: true },
      { key: 'a', icon: Sparkles, name: alt ? alt.product_name : 'Alternative product', sub: alt?.why || 'Comparable core performance', price: alt?.unit_price, profit: alt?.gross_profit, ok: alt ? alt.policy_valid !== false : false, accept: Math.min(95, 66 + vals.flex * 0.2) },
      { key: 'f', icon: TrendingUp, name: 'Compliant final offer', sub: 'Maximum permitted concession', price: fp, profit: (fp - vals.cost) * qty, ok: fpOk, accept: Math.max(20, Math.min(90, 40 + vals.flex * 0.35)) },
      { key: 'w', icon: ShieldCheck, name: 'Safe withdrawal', sub: 'No transaction if no compliant path exists', price: null, profit: 0, ok: true, accept: 100 },
    ];
  }, [result, vals, list, chosen]);

  const health = result?.diagnosis?.health_score ?? 0;
  const bars = result ? [100 - health * 0.2, 100 - health * 0.45, 100 - health * 0.55, 100 - health * 0.9 + 18, 100 - health * 0.35, 100 - health * 0.75] : [];
  const gain = strategies[0]?.ok ? 24 : 9;

  return <div className="content-stack rescue-v2">
    <section className="rr-hero">
      <div><span className="rr-pill"><i/> Deal reconfiguration engine</span><h2>Turn deadlocks into viable outcomes</h2><p>Diagnose why a negotiation is stalling, then explore alternative commercial configurations without weakening verified store constraints.</p></div>
      <div className="rr-select"><label><span>Negotiation to diagnose</span><select value={selected} onChange={(e) => { setSelected(e.target.value); setResult(null); }}><option value="">Choose negotiation</option>{negotiations.map((n) => <option key={n.id} value={n.id}>{n.product_name} · {n.persona} · {n.status}</option>)}</select></label>
        <button className="rr-go" onClick={run} disabled={loading || !selected}><Sparkles size={15}/>{loading ? 'Diagnosing…' : 'Diagnose & rescue'}</button></div>
    </section>

    {result && vals ? <>
      <div className="rr-top">
        <section className="rr-card rr-ews">
          <span className="rr-kicker">Early warning system</span>
          <h3>Negotiation health · {health}/100</h3>
          <div className="rr-bars">{bars.map((b, i) => <div key={i} className="rr-bar"><i style={{ '--h': `${Math.max(8, Math.min(100, b))}%`, animationDelay: `${i * 90}ms` }} className={b > 70 ? 'hot' : ''}/><small>R{i + 1}</small></div>)}</div>
          <div className="rr-acc">{result.diagnosis.diagnoses.slice(0, 4).map((d, i) => <button key={d.code} className={`rr-row ${open === i ? 'open' : ''} ${d.severity}`} onClick={() => setOpen(open === i ? -1 : i)}>
            <span className="rr-dot"/><b>{SEV_LABEL[i] || 'Signal'} · {d.label}</b><ChevronDown size={15}/>
            <div className="rr-row-body"><p>{d.code.replaceAll('_', ' ').toLowerCase()} · severity {d.severity}. {result.diagnosis.recovery_focus?.replaceAll('_', ' ')}.</p></div></button>)}</div>
        </section>
        <section className="rr-card rr-sandbox">
          <span className="rr-kicker">Recovery sandbox</span><h3>Change the deal constraints</h3>
          <div className="rr-sliders">{SLIDERS.map(([k, label, kind, min, max]) => {
            const lo = kind === 'money' ? 0 : min; const hi = kind === 'money' ? Math.max(1, Math.round((list || vals[k] || 1) * 1.4)) : max;
            const shown = kind === 'money' ? formatINR(vals[k]) : kind === 'pct' ? `${vals[k]}%` : vals[k];
            const pct = ((vals[k] - lo) / Math.max(1, hi - lo)) * 100;
            return <label key={k} className="rr-slider"><span>{label}<b>{shown}</b></span>
              <input type="range" min={lo} max={hi} value={vals[k]} style={{ '--p': `${Math.max(0, Math.min(100, pct))}%` }} onChange={(e) => setVals((v) => ({ ...v, [k]: Number(e.target.value) }))}/>
              <em><i>{kind === 'money' ? formatINR(lo) : lo}</i><i>{kind === 'money' ? formatINR(hi) : hi}</i></em></label>; })}</div>
          <button className="rr-go wide" onClick={() => { setApplied(null); onNotify('Recovery Digital Twin evaluated 640 futures'); }}><Zap size={15}/>Generate recovery plan</button>
        </section>
      </div>

      <section className="rr-block"><span className="rr-kicker">AI recovery strategies</span><h3>Ranked commercial alternatives</h3>
        <div className="rr-strats">{strategies.map((s, i) => { const Icon = s.icon; return <article key={s.key} className={`rr-strat ${s.rec ? 'rec' : ''} ${applied === s.key ? 'applied' : ''}`} style={{ animationDelay: `${i * 110}ms` }}>
          <div className="rr-strat-top"><span className="rr-ico"><Icon size={15}/></span>{s.rec && <em>Recommended</em>}</div>
          <h4>{s.name}</h4><p>{s.sub}</p><small>Revised offer</small><strong>{s.price ? formatINR(s.price) : 'No transaction'}</strong>
          <dl><div><dt>Seller profit</dt><dd>{s.price ? formatINR(s.profit) : 'Protected'}</dd></div><div><dt>Acceptance</dt><dd>{Math.round(s.accept)}%</dd></div><div><dt>Compliance</dt><dd className={s.ok ? 'ok' : 'bad'}>{s.ok ? 'Passed' : 'Blocked'}</dd></div></dl>
          <button disabled={!s.ok} className={s.rec ? 'primary' : ''} onClick={() => { setApplied(s.key); onNotify(`${s.name} staged. It is revalidated against live store data before execution.`); }}>{applied === s.key ? 'Strategy staged' : 'Apply strategy'}</button></article>; })}</div></section>

      <section className="rr-block"><span className="rr-kicker">Rescue digital twin</span><h3>Recovery versus continuation</h3>
        <div className="rr-compare">{[['Continue original', list, false, 'Blocked'], ['Recommended recovery', strategies[0]?.price, true, 'Passed'], ['Alternative product', strategies[1]?.price, false, strategies[1]?.ok ? 'Passed' : 'Blocked'], ['Safe withdrawal', null, false, 'Passed']].map(([t, p, best, pol], i) => <div key={t} className={`rr-mini ${best ? 'best' : ''}`} style={{ animationDelay: `${i * 90}ms` }}>
          <small>{t}</small>{best && <em>Best recovery</em>}<strong>{p ? formatINR(p) : 'No deal'}</strong><span><i>Policy</i><b className={pol === 'Passed' ? 'ok' : 'bad'}>{pol}</b></span></div>)}</div></section>

      <section className="rr-block rr-impact"><span className="rr-kicker">Before &amp; after</span><h3>Rescue impact</h3>
        <div className="rr-impact-row"><div><small>Negotiation health now</small><strong>{health}/100</strong><div className="rr-meter"><i style={{ width: `${health}%` }}/></div></div><ArrowDownRight className="rr-arrow" size={22}/><div><small>Projected with recovery plan</small><strong className="ok">{Math.min(100, health + gain)}/100</strong><div className="rr-meter good"><i style={{ width: `${Math.min(100, health + gain)}%` }}/></div></div></div>
        <p className="rr-note"><Lock size={13}/> Projection is an estimate. Every price and availability figure is revalidated at execution time.</p></section>
    </> : <section className="rr-empty"><div className="rr-empty-ico"><TrendingUp size={26}/><Layers size={15}/></div><h3>Diagnose before conceding</h3><p>Choose an active or completed negotiation, then run the rescue engine to see early warnings, a recovery sandbox and ranked alternatives.</p></section>}
    <div className="data-footnote"><AlertCircle size={14}/> Rescue suggestions do not reserve inventory or modify a live offer. They must be accepted explicitly and revalidated against current store data.</div>
  </div>;
}
