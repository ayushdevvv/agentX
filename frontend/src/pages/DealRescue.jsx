import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, RefreshCw, Sparkles, Target, TrendingUp } from 'lucide-react';
import { api, formatINR } from '../api';

export default function DealRescue({ onNotify }) {
  const [negotiations, setNegotiations] = useState([]);
  const [selected, setSelected] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => { api.get('/negotiations?limit=100').then((rows) => { setNegotiations(rows); const active = rows.find((n) => n.status === 'active') || rows[0]; if (active) setSelected(active.id); }).catch((e) => onNotify(e.message, 'error')); }, []);
  const run = async () => { if (!selected) return; setLoading(true); try { setResult(await api.get(`/deal-rescue/${selected}`)); onNotify('Rescue diagnosis generated. Alternatives are revalidated before execution.'); } catch (e) { onNotify(e.message, 'error'); } finally { setLoading(false); } };
  const chosen = negotiations.find((n) => n.id === selected);
  return <div className="content-stack">
    <section className="rescue-hero"><div className="eyebrow orange-eyebrow"><span/> DEAL RECONFIGURATION ENGINE</div><h2>Turn deadlocks into <em>viable outcomes.</em></h2><p>The Rescue Engine diagnoses why a negotiation is stalling and explores alternative commercial configurations without weakening the store's verified constraints.</p><div className="rescue-select"><label className="field"><span>Negotiation to diagnose</span><select value={selected} onChange={(e) => { setSelected(e.target.value); setResult(null); }}><option value="">Choose negotiation</option>{negotiations.map((n) => <option key={n.id} value={n.id}>{n.product_name} · {n.persona} · {n.status}</option>)}</select></label><button className="primary-button" onClick={run} disabled={loading || !selected}><Sparkles size={15}/>{loading ? 'Diagnosing...' : 'Diagnose & rescue'}</button></div></section>
    {result ? <>
      <div className="rescue-layout">
        <section className="panel diagnosis-panel"><div className="panel-heading"><div><div className="eyebrow">EARLY WARNING SYSTEM</div><h2>Negotiation health · {result.diagnosis.health_score}/100</h2></div><span className={`health-chip ${result.diagnosis.health_score < 45 ? 'risk' : 'watch'}`}>{result.diagnosis.health_score < 45 ? 'At risk' : 'Needs attention'}</span></div>
          <div className="health-scale"><span>Healthy</span><div className="health-track"><i style={{ width: `${result.diagnosis.health_score}%` }}/></div><span>Critical</span></div>
          <div className="diagnosis-list">{result.diagnosis.diagnoses.map((d) => <div className="diagnosis-row" key={d.code}><span className={`severity-dot ${d.severity}`}/><div><strong>{d.label}</strong><small>{d.code.replaceAll('_', ' ')}</small></div><span className={`severity-tag ${d.severity}`}>{d.severity}</span></div>)}</div>
          <div className="rescue-guidance"><Target size={17}/><div><strong>Recovery focus</strong><p>Reconfigure buyer value before increasing the discount. Consider product fit, quantity and a separately validated bundle.</p></div></div>
        </section>
        <section className="panel recovery-panel"><div className="panel-heading"><div><div className="eyebrow">RECOVERY SANDBOX</div><h2>Commercial alternatives</h2><p>Ranked catalogue options with independent line-level policy validation.</p></div><RefreshCw size={18} className="muted-icon"/></div>
          {result.options.length ? <div className="rescue-options">{result.options.map((option, i) => <div className="rescue-option" key={`${option.type}-${i}`}><div className="rescue-option-icon">{option.type === 'alternative_product' ? <PackageIcon/> : <RefreshCw size={17}/>}</div><div className="rescue-option-copy"><span className="eyebrow">{option.type.replaceAll('_', ' ')}</span><strong>{option.product_name || `${option.quantity_now} now · ${option.quantity_later} later`}</strong><p>{option.why}</p></div>{option.unit_price && <div className="rescue-option-metric"><b>{formatINR(option.unit_price)}</b><small>/ unit</small><span>{formatINR(option.gross_profit)} gross profit</span></div>}<span className="valid-pill"><CheckCircle2 size={13}/> {option.policy_valid === false ? 'Review' : 'Recheck at execution'}</span></div>)}</div> : <div className="empty-state"><strong>No alternative found</strong><p>There are no active, sufficiently stocked alternatives for this requested quantity.</p></div>}
        </section>
      </div>
    </> : <section className="panel rescue-empty"><div className="empty-illustration"><TrendingUp size={27}/><Sparkles size={17}/></div><h2>Diagnose before conceding</h2><p>Choose an active or completed negotiation to identify budget gaps, repeated rejection patterns, inventory constraints and alternative deal paths.</p></section>}
    <div className="data-footnote"><AlertCircle size={14}/> Rescue suggestions do not reserve inventory or modify a live offer. They must be accepted explicitly and revalidated against current store data.</div>
  </div>;
}
function PackageIcon() { return <span className="package-glyph">▦</span>; }
