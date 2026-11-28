import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity, ArrowDownRight, ArrowLeftRight, ArrowRight, BadgeCheck, BarChart3, Boxes,
  BriefcaseBusiness, Check, ChevronDown, ChevronRight, CircleHelp, Clock3, Cpu,
  Database, Gauge, GitBranch, LayoutDashboard, LockKeyhole, Menu, MessageSquareText,
  Package, PanelLeftClose, Plus, RefreshCw, Search, Settings2, Shield, ShieldCheck,
  Sparkles, Store, Target, TrendingUp, TriangleAlert, Workflow, X, Zap,
} from 'lucide-react';
import { api, formatINR } from './api';
import Dashboard from './pages/Dashboard.jsx';
import NegotiationArena from './pages/NegotiationArena.jsx';
import DigitalTwin from './pages/DigitalTwin.jsx';
import DealRescue from './pages/DealRescue.jsx';
import SecurityLab from './pages/SecurityLab.jsx';
import BenchmarkCentre from './pages/BenchmarkCentre.jsx';
import StorePolicies from './pages/StorePolicies.jsx';

const navigation = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'WORKSPACE' },
  { id: 'arena', label: 'Live Negotiation Arena', icon: Zap, group: 'WORKSPACE', live: true },
  { id: 'twin', label: 'Negotiation Digital Twin', icon: Workflow, group: 'INTELLIGENCE' },
  { id: 'rescue', label: 'AI Deal Rescue Lab', icon: RefreshCw, group: 'INTELLIGENCE' },
  { id: 'security', label: 'Security & Trust Lab', icon: ShieldCheck, group: 'GOVERNANCE' },
  { id: 'benchmark', label: 'Benchmark Centre', icon: BarChart3, group: 'GOVERNANCE' },
  { id: 'store', label: 'Store & Policies', icon: Store, group: 'CONFIGURATION' },
];

const titles = {
  overview: ['Overview', 'Monitor commercial outcomes and the decisions behind them.'],
  arena: ['Live Negotiation Arena', 'Run a buyer-agent conversation and inspect every seller decision.'],
  twin: ['Negotiation Digital Twin', 'Simulate alternative commercial futures before committing to an offer.'],
  rescue: ['AI Deal Rescue Lab', 'Diagnose stalled negotiations and reconstruct viable deal configurations.'],
  security: ['Security & Trust Lab', 'Inspect adversarial buyer input and verify every commercial action.'],
  benchmark: ['Benchmark Centre', 'Compare repeatable buyer scenarios, ablations and fairness checks.'],
  store: ['Store & Policies', 'Manage catalogue economics and the constraints that govern the seller agent.'],
};

export default function App() {
  const [page, setPage] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [system, setSystem] = useState(null);
  const [toast, setToast] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const current = titles[page];

  useEffect(() => {
    api.get('/system').then(setSystem).catch(() => setSystem({ database: 'offline', langgraph_available: false }));
  }, [refreshKey]);

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type });
    window.clearTimeout(window.__agentxToast);
    window.__agentxToast = window.setTimeout(() => setToast(null), 3600);
  }, []);

  const refresh = useCallback(() => setRefreshKey((x) => x + 1), []);

  return (
    <div className={`app-shell ${sidebarOpen ? '' : 'sidebar-collapsed'}`}>
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark"><Sparkles size={19} strokeWidth={2.2} /></div>
          <div className="brand-name-wrap"><div className="brand-name">AgentX</div><div className="brand-subtitle">COMMERCE</div></div>
          <button className="icon-button sidebar-collapse" aria-label="Collapse sidebar" onClick={() => setSidebarOpen(false)}><PanelLeftClose size={17}/></button>
        </div>
        <nav className="side-nav">
          {['WORKSPACE', 'INTELLIGENCE', 'GOVERNANCE', 'CONFIGURATION'].map((group) => (
            <div className="nav-group" key={group}>
              {sidebarOpen && <div className="nav-group-label">{group}</div>}
              {navigation.filter((item) => item.group === group).map((item) => {
                const Icon = item.icon;
                return <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => setPage(item.id)} title={item.label}>
                  <Icon size={18} strokeWidth={1.8}/><span>{item.label}</span>{item.live && <i className="live-dot"/>}
                </button>;
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="system-card">
            <div className="system-icon"><Zap size={17}/></div>
            <div><div className="system-label">Seller engine</div><div className="system-status"><span className="status-dot"/> {system?.database === 'offline' ? 'API unavailable' : 'Ready for decisions'}</div></div>
          </div>
          <div className="profile-row"><div className="avatar">AX</div><div className="profile-copy"><strong>Store operator</strong><span>Commerce workspace</span></div><ChevronDown size={15} className="muted-icon"/></div>
        </div>
      </aside>

      {!sidebarOpen && <button className="sidebar-expand icon-button" onClick={() => setSidebarOpen(true)} aria-label="Expand sidebar"><Menu size={19}/></button>}

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><span>AgentX Commerce</span><ChevronRight size={14}/><strong>{current[0]}</strong></div>
          <div className="topbar-actions">
            <div className="global-search"><Search size={16}/><input placeholder="Search products, negotiations..." aria-label="Search"/><kbd>⌘ K</kbd></div>
            <div className="connection-pill" title={system?.langgraph_available ? 'LangGraph workflow active' : 'API connected; LangGraph package status unavailable'}><span className="status-dot"/></div>
          </div>
        </header>

        <div className="page-container" key={page}>
          <div className="page-heading">
            <div><div className="eyebrow"><span className="status-dot"/> AUTONOMOUS COMMERCE ENGINE</div><h1>{current[0]}</h1><p>{current[1]}</p></div>
            <div className="page-heading-meta"><span className="soft-badge"><ShieldCheck size={13}/> Policy-first execution</span></div>
          </div>
          {page === 'overview' && <Dashboard onNavigate={setPage} onNotify={notify} refreshKey={refreshKey}/>}
          {page === 'arena' && <NegotiationArena onNotify={notify} onRefresh={refresh}/>}
          {page === 'twin' && <DigitalTwin onNotify={notify}/>}
          {page === 'rescue' && <DealRescue onNotify={notify}/>}
          {page === 'security' && <SecurityLab onNotify={notify}/>}
          {page === 'benchmark' && <BenchmarkCentre onNotify={notify}/>}
          {page === 'store' && <StorePolicies onNotify={notify}/>}
          <footer className="app-footer"><span>AgentX Commerce</span><span>Model the future. Verify the offer. Protect the deal.</span><span>v1.0.0</span></footer>
        </div>
      </main>
      {toast && <div className={`toast ${toast.type}`}><span>{toast.type === 'error' ? <TriangleAlert size={17}/> : <Check size={17}/>}</span>{toast.message}</div>}
    </div>
  );
}
