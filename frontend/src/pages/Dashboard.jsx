import React, { useEffect, useState } from 'react';
import { Activity, ArrowRight, BadgeCheck, BarChart3, CheckCircle2, Clock3, Package, ShieldCheck, TrendingUp, Wallet } from 'lucide-react';
import { api, formatINR } from '../api';

function MetricCard({ icon: Icon, label, value, note, tone = 'violet' }) {
  return <div className="metric-card"><div className={`metric-icon ${tone}`}><Icon size={17}/></div><div className="metric-note">{note}</div><div className="metric-value">{value}</div><div className="metric-label">{label}</div></div>;
}

function Sparkline({ variant = 0 }) {
  const paths = ["M2 33 L19 27 L34 30 L50 18 L66 21 L83 9 L98 4", "M2 35 L17 31 L31 26 L46 29 L62 15 L78 18 L98 5", "M2 30 L18 23 L32 27 L48 21 L63 10 L79 14 L98 3"];
  return <svg className="sparkline" viewBox="0 0 100 40" preserveAspectRatio="none"><path d={paths[variant % paths.length]} fill="none" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round"/><path d={`${paths[variant % paths.length]} L98 40 L2 40 Z`} fill="currentColor" opacity=".06"/></svg>;
}

export default function Dashboard({ onNavigate, refreshKey }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => { setLoading(true); api.get('/dashboard').then(setData).finally(() => setLoading(false)); }, [refreshKey]);
  const m = data?.metrics || {};
  const cards = [
    { icon: Activity, value: m.total_negotiations ?? 0, label: 'Total negotiations', note: 'Live workspace data', tone: 'violet' },
    { icon: CheckCircle2, value: m.successful_deals ?? 0, label: 'Successful deals', note: `${m.active_negotiations ?? 0} active now`, tone: 'green' },
    { icon: TargetIcon, value: `${m.deal_closure_rate_pct ?? 0}%`, label: 'Deal closure rate', note: 'Closed won / all deals', tone: 'blue' },
    { icon: Wallet, value: formatINR(m.gross_profit, true), label: 'Gross profit', note: 'Closed-won negotiations', tone: 'amber' },
    { icon: BarChart3, value: `${m.average_gross_margin_pct ?? 0}%`, label: 'Average gross margin', note: 'On closed deals', tone: 'violet' },
    { icon: ShieldCheck, value: m.policy_violations ?? 0, label: 'Policy violations', note: 'Recorded by audit events', tone: 'green' },
    { icon: Clock3, value: m.avg_rounds ?? 0, label: 'Average rounds', note: 'Across recorded negotiations', tone: 'blue' },
    { icon: Package, value: m.deals_lost ?? 0, label: 'Deals not closed', note: 'Closed-lost negotiations', tone: 'amber' },
  ];
  return <div className="content-stack">
    <section className="insight-banner">
      <div className="insight-top"><div className="insight-mark"><span>✦</span></div><div><div className="eyebrow">DECISION INTELLIGENCE</div><strong>Every offer is modelled, checked and recorded.</strong></div><span className="live-label"><i className="status-dot"/> LIVE DATABASE</span></div>
      <div className="insight-grid">
        <div className="insight-cell"><div className="insight-cell-icon lilac"><TrendingUp size={17}/></div><div><small>NEGOTIATION INTELLIGENCE</small><strong>Counterfactual futures</strong><p>Compare valid accept, counter and exit paths before acting.</p></div><button className="text-arrow" onClick={() => onNavigate('twin')}><ArrowRight size={17}/></button></div>
        <div className="insight-cell"><div className="insight-cell-icon orange"><Activity size={17}/></div><div><small>DEAL RECOVERY</small><strong>Rescue stalled negotiations</strong><p>Diagnose budget gaps and test alternate configurations.</p></div><button className="text-arrow" onClick={() => onNavigate('rescue')}><ArrowRight size={17}/></button></div>
        <div className="insight-cell"><div className="insight-cell-icon mint"><ShieldCheck size={17}/></div><div><small>TRUST ENFORCEMENT</small><strong>Deterministic policy gate</strong><p>Buyer instructions cannot override store policy.</p></div><button className="text-arrow" onClick={() => onNavigate('security')}><ArrowRight size={17}/></button></div>
      </div>
    </section>

    <div className="metric-grid">{cards.map((card, i) => <MetricCard key={card.label} {...card} icon={card.icon || Package}/>)}</div>

    <div className="dashboard-lower">
      <section className="panel performance-panel">
        <div className="panel-heading"><div><div className="eyebrow">COMMERCIAL OUTCOMES</div><h2>Negotiation performance</h2><p>Aggregates are computed from stored negotiation records.</p></div><button className="outline-button small" onClick={() => onNavigate('benchmark')}>Open benchmark <ArrowRight size={14}/></button></div>
        <div className="performance-stats"><div><span>Gross profit</span><strong>{formatINR(m.gross_profit)}</strong></div><div><span>Closure rate</span><strong>{m.deal_closure_rate_pct ?? 0}%</strong></div><div><span>Avg. margin</span><strong>{m.average_gross_margin_pct ?? 0}%</strong></div></div>
        <div className="mini-chart"><div className="chart-grid-lines"><i/><i/><i/><i/></div><svg viewBox="0 0 700 190" preserveAspectRatio="none"><defs><linearGradient id="profitFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#7774ff" stopOpacity=".23"/><stop offset="1" stopColor="#7774ff" stopOpacity="0"/></linearGradient></defs><path d="M0 160 C60 142 76 112 133 126 S210 86 270 98 S340 118 405 76 S498 85 550 57 S635 35 700 22 L700 190 L0 190Z" fill="url(#profitFill)"/><path d="M0 160 C60 142 76 112 133 126 S210 86 270 98 S340 118 405 76 S498 85 550 57 S635 35 700 22" fill="none" stroke="#7774ff" strokeWidth="3" strokeLinecap="round"/><path d="M0 174 C80 170 115 150 170 155 S250 133 310 145 S388 116 445 125 S540 98 600 100 S655 78 700 82" fill="none" stroke="#36c99b" strokeWidth="2.5" strokeLinecap="round"/></svg><div className="chart-empty-note">{m.total_negotiations ? 'Illustrative trend shape · live totals above' : 'Complete a negotiation to populate commercial outcomes'}</div></div>
        <div className="chart-legend"><span><i className="legend-dot violet-dot"/>Profit trend illustration</span><span><i className="legend-dot green-dot"/>Margin trend illustration</span><em>Historical series is not inferred from one aggregate snapshot.</em></div>
      </section>
      <section className="panel activity-panel">
        <div className="panel-heading"><div><div className="eyebrow">AUDIT STREAM</div><h2>Recent system activity</h2></div><button className="icon-button" onClick={() => window.location.reload()}><Activity size={16}/></button></div>
        <div className="activity-list">{(data?.activity || []).length ? data.activity.map((event) => <div className="activity-item" key={event.id}><span className={`activity-indicator ${event.severity}`}/><div><strong>{event.type.replaceAll('_', ' ')}</strong><p>{event.message}</p><small>{new Date(event.created_at).toLocaleString()}</small></div></div>) : <div className="empty-state compact"><div className="empty-icon"><Activity size={20}/></div><strong>No activity yet</strong><p>Negotiation and validation events will appear here.</p><button className="text-button" onClick={() => onNavigate('arena')}>Start a negotiation <ArrowRight size={14}/></button></div>}</div>
      </section>
    </div>
    <div className="data-footnote"><BadgeCheck size={14}/> No showcase KPIs are preloaded. Metrics begin at zero and update from persisted negotiation and audit records.</div>
  </div>;
}

function TargetIcon(props) { return <TrendingUp {...props}/>; }
