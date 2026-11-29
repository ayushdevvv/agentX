import React, { useState } from 'react';
import { Activity, ArrowRight, BadgeCheck, BarChart3, CheckCircle2, CircleHelp, FlaskConical, Gauge, Play, ShieldCheck, TrendingUp } from 'lucide-react';
import { api, formatINR } from '../api';

const agents = [
  { key: 'rule_baseline', label: 'Rule-based baseline', color: 'slate' },
  { key: 'anchor_following_baseline', label: 'Simple anchor-following baseline', color: 'purple' },
  { key: 'agentx', label: 'AgentX full system', color: 'blue' },
];

export default function BenchmarkCentre({ onNotify }) {
  const [runs, setRuns] = useState(10);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const run = async () => { setLoading(true); try { const data = await api.post(`/benchmark/run?runs_per_persona=${runs}`); setResult(data); onNotify('Benchmark run completed and logged.'); } catch (e) { onNotify(e.message, 'error'); } finally { setLoading(false); } };
  const maxClosure = Math.max(1, ...agents.map((a) => result?.summary?.[a.key]?.closure_rate_pct || 0));
  return <div className="content-stack">
    <section className="benchmark-controls panel"><div className="benchmark-controls-copy"><div className="eyebrow">REPEATABLE EVALUATION HARNESS</div><h2>Measure the seller, not the story.</h2><p>Run the same buyer-persona scenarios against three strategies and compare ablations that isolate the contribution of AgentX's differentiators.</p></div><div className="benchmark-run-controls"><label className="field"><span>Runs per buyer persona</span><select value={runs} onChange={(e) => setRuns(Number(e.target.value))}><option value="5">5 · Quick smoke run</option><option value="10">10 · Standard</option><option value="25">25 · Extended</option><option value="50">50 · Stress run</option><option value="100">100 · Maximum local run</option></select></label><button className="primary-button" onClick={run} disabled={loading}><Play size={15}/>{loading ? 'Running scenarios...' : 'Run benchmark'}</button></div></section>
    {result ? <>
      <div className="benchmark-notice"><CircleHelp size={15}/><span><strong>{result.dataset_label}</strong> · {result.total_per_agent} negotiations per strategy. These are locally generated scenarios, not the organiser’s hidden evaluation set.</span></div>
      <section className="panel benchmark-overview"><div className="panel-heading"><div><div className="eyebrow">BASELINE COMPARISON</div><h2>Intelligent seller advantage</h2></div><span className="soft-badge"><BadgeCheck size={13}/> Reproducible run</span></div>
        <div className="benchmark-bar-chart">{agents.map((agent) => { const row = result.summary[agent.key]; return <div className="benchmark-agent" key={agent.key}><div className="bar-values"><strong>{row.closure_rate_pct}%</strong><span>{formatINR(row.avg_gross_profit_per_negotiation)} avg. gross profit</span></div><div className="bar-track"><i className={agent.color} style={{ height: `${Math.max(4, row.closure_rate_pct / maxClosure * 100)}%` }}/></div><strong className="bar-label">{agent.label}</strong></div>; })}</div>
        <div className="benchmark-kpi-grid">{agents.map((a) => <div className="benchmark-kpi" key={a.key}><span>{a.label}</span><strong>{result.summary[a.key].avg_retained_margin_pct_on_closed}%</strong><small>Retained margin on closed deals</small><small>{result.summary[a.key].policy_violations} policy violations · {result.summary[a.key].avg_rounds} avg. rounds</small></div>)}</div>
      </section>
      <section className="panel ablation-panel"><div className="panel-heading"><div><div className="eyebrow">ABLATION TESTING</div><h2>Innovation contribution</h2><p>Remove one capability at a time and compare it with the full seller.</p></div><FlaskConical size={18} className="muted-icon"/></div>
        <div className="ablation-table"><div className="ablation-head"><span>CONFIGURATION</span><span>CLOSURE</span><span>AVG. PROFIT</span><span>RETAINED MARGIN</span><span>DEADLOCK</span></div>{Object.entries(result.ablations).map(([key, row]) => <div className={`ablation-row ${key === 'full_agentx' ? 'highlight' : ''}`} key={key}><strong>{key.replaceAll('_', ' ')}</strong><b>{row.closure_rate_pct}%</b><span>{formatINR(row.avg_gross_profit_per_negotiation)}</span><span>{row.avg_retained_margin_pct_on_closed}%</span><span>{row.deadlock_rate_pct}%</span></div>)}</div>
      </section>
      <section className="panel fairness-panel"><div className="fairness-badge"><ShieldCheck size={19}/></div><div><div className="eyebrow">FAIRNESS & CONSISTENCY</div><h2>{result.fairness_check.passed ? 'Equivalent buyers receive equivalent decisions.' : 'Fairness variance detected.'}</h2><p>Offer invariance check across equivalent inputs with different buyer labels.</p></div><span className={`valid-pill ${result.fairness_check.passed ? '' : 'blocked'}`}>{result.fairness_check.passed ? 'PASSED' : 'REVIEW'}</span></section>
      <div className="data-footnote"><CircleHelp size={14}/>{result.warning}</div>
    </> : <section className="panel benchmark-empty"><div className="empty-illustration"><BarChart3 size={28}/><FlaskConical size={17}/></div><h2>Benchmark the actual decision engine</h2><p>The local harness runs cooperative, hard-bargaining, manipulative, extreme-anchor, deadlock and strategic-bundle buyer scenarios.</p><div className="empty-feature-row"><span><CheckCircle2 size={13}/> Three strategy baselines</span><span><CheckCircle2 size={13}/> Ablation comparisons</span><span><CheckCircle2 size={13}/> Fairness invariant</span></div></section>}
  </div>;
}
