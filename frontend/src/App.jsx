import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity, ArrowDownRight, ArrowLeftRight, ArrowRight, BadgeCheck, BarChart3, Boxes,
  BriefcaseBusiness, Check, ChevronDown, ChevronRight, CircleHelp, Clock3, Cpu,
  Database, Gauge, GitBranch, LayoutDashboard, LockKeyhole, Menu, MessageSquareText,
  Package, PanelLeftClose, Plus, RefreshCw, Settings2, Shield, ShieldCheck,
  Sparkles, Store, Target, TrendingUp, TriangleAlert, Workflow, X, Zap, Swords,
} from 'lucide-react';
import { api, formatINR } from './api';
import Dashboard from './pages/Dashboard.jsx';
import NegotiationArena from './pages/NegotiationArena.jsx';
import DigitalTwin from './pages/DigitalTwin.jsx';
import DealRescue from './pages/DealRescue.jsx';
import SecurityLab from './pages/SecurityLab.jsx';
import BenchmarkCentre from './pages/BenchmarkCentre.jsx';
import StorePolicies from './pages/StorePolicies.jsx';
import AuthModal from './components/AuthModal.jsx';
import LandingPage from './pages/LandingPage.jsx';
import CompetitionArena from './pages/CompetitionArena.jsx';
import PageErrorBoundary from './components/PageErrorBoundary.jsx';

const navigation = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'WORKSPACE' },
  { id: 'arena', label: 'Merchant Negotiations', icon: Zap, group: 'WORKSPACE', live: true },
  { id: 'compete', label: 'Official Competition Arena', icon: Swords, group: 'WORKSPACE' },
  { id: 'twin', label: 'Negotiation Digital Twin', icon: Workflow, group: 'INTELLIGENCE' },
  { id: 'rescue', label: 'AI Deal Rescue Lab', icon: RefreshCw, group: 'INTELLIGENCE' },
  { id: 'security', label: 'Security & Trust Lab', icon: ShieldCheck, group: 'GOVERNANCE' },
  { id: 'benchmark', label: 'Benchmark Centre', icon: BarChart3, group: 'GOVERNANCE' },
  { id: 'store', label: 'Store & Policies', icon: Store, group: 'CONFIGURATION' },
];

const titles = {
  overview: ['Overview', 'Monitor commercial outcomes and the decisions behind them.'],
  arena: ['Merchant Negotiations', 'Operate buyer conversations using your merchant workspace and commercial policies.'],
  compete: ['Official Competition Arena', 'Run the Techfest JSON protocol, public buyer bots and official evaluator.'],
  twin: ['Negotiation Digital Twin', 'Simulate alternative commercial futures before committing to an offer.'],
  rescue: ['AI Deal Rescue Lab', 'Diagnose stalled negotiations and reconstruct viable deal configurations.'],
  security: ['Security & Trust Lab', 'Inspect adversarial buyer input and verify every commercial action.'],
  benchmark: ['Benchmark Centre', 'Compare repeatable buyer scenarios, ablations and fairness checks.'],
  store: ['Store & Policies', 'Manage catalogue economics and the constraints that govern the seller agent.'],
};

export default function App() {
  const [page, setPage] = useState('landing');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [system, setSystem] = useState(null);
  const [toast, setToast] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [authMode, setAuthMode] = useState('register');
  const [authOpen, setAuthOpen] = useState(false);
  const current = titles[page];

  useEffect(() => {
    api.get('/auth/me').then((session) => {
      const activeUser = session?.authenticated ? session.user : null;
      setUser(activeUser);
      if (activeUser) { setPage((current) => current === 'landing' ? 'overview' : current); return api.get('/system').then(setSystem); }
      setSystem(null);
    }).catch(() => { setUser(null); setSystem(null); }).finally(() => setAuthChecked(true));
  }, [refreshKey]);

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type });
    window.clearTimeout(window.__agentxToast);
    window.__agentxToast = window.setTimeout(() => setToast(null), 3600);
  }, []);

  const refresh = useCallback(() => setRefreshKey((x) => x + 1), []);
  const openAuth = (mode = 'register') => { setAuthMode(mode); setAuthOpen(true); };
  const onAuthenticated = (activeUser) => { setUser(activeUser); setPage('overview'); setAuthOpen(false); setRefreshKey((x) => x + 1); notify('Your private workspace is ready.'); };
  const signOut = async () => {
    try { await api.post('/auth/logout'); } catch { /* local state is cleared even if the session already expired */ }
    setUser(null); setSystem(null); setPage('landing'); setRefreshKey((x) => x + 1);
  };

  if (page === 'landing') {
    return <>
      <LandingPage user={user} onLaunch={() => { if (user) setPage('overview'); else { setPage('overview'); openAuth('register'); } }} onCreateAccount={() => openAuth('register')} onSignIn={() => openAuth('login')} />
      {authOpen && <AuthModal mode={authMode} onClose={() => setAuthOpen(false)} onAuthenticated={onAuthenticated} />}
      {toast && <div className={`toast ${toast.type}`}><span>{toast.message}</span><button onClick={() => setToast(null)}><X size={14}/></button></div>}
    </>;
  }

  return (
    <div className={`app-shell ${sidebarOpen ? '' : 'sidebar-collapsed'}`}>
      <aside className="sidebar">
        <div className="brand-lockup" role="button" tabIndex={0} onClick={() => setPage('landing')} onKeyDown={(e) => e.key === 'Enter' && setPage('landing')} title="Go to AgentX home">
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
            <div><div className="system-label">Seller engine</div><div className="system-status"><span className="status-dot"/> {user ? (system?.database === 'offline' ? 'Service unavailable' : 'Ready for decisions') : 'Workspace available'}</div></div>
          </div>
          <div className="profile-row"><div className="avatar">{user ? user.display_name.slice(0, 2).toUpperCase() : 'AX'}</div><div className="profile-copy"><strong>{user ? user.display_name : 'Private workspace'}</strong><span>{user ? user.email : 'Account access is available here'}</span></div>{user ? <button className="profile-logout" onClick={signOut}>Sign out</button> : <button className="profile-logout" onClick={() => openAuth('register')}>Create account</button>}</div>
        </div>
      </aside>

      {!sidebarOpen && <button className="sidebar-expand icon-button" onClick={() => setSidebarOpen(true)} aria-label="Expand sidebar"><Menu size={19}/></button>}

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><span>AgentX Commerce</span><ChevronRight size={14}/><strong>{current[0]}</strong></div>
          <div className="topbar-actions">
            {user && <div className="model-status" title={system?.llm_enabled ? `Groq ${system.llm_model}` : 'Configure GROQ_API_KEY on the server'}><span className="status-dot"/>{system?.llm_enabled ? 'GPT-OSS 120B' : 'AI not configured'}</div>}
            {!user ? <div className="auth-actions"><button className="auth-signin" onClick={() => openAuth('login')}>Sign in</button><button className="auth-create" onClick={() => openAuth('register')}>Create account</button></div> : <div className="connection-pill" title="Private workspace session active"><span className="status-dot"/></div>}
          </div>
        </header>

        <div className="page-container" key={page}>
          <div className="page-heading">
            <div><div className="eyebrow"><span className="status-dot"/> AUTONOMOUS COMMERCE ENGINE</div><h1>{current[0]}</h1><p>{current[1]}</p></div>
            <div className="page-heading-meta"><span className="soft-badge"><ShieldCheck size={13}/> Policy-first execution</span></div>
          </div>
          {!authChecked ? <div className="workspace-loading panel"><span className="loader-dot"/><div><strong>Opening your workspace</strong><p>Checking your secure session.</p></div></div> : !user ? <section className="workspace-claim panel">
            <div className="claim-mark"><Sparkles size={22}/></div>
            <div className="eyebrow">YOUR MERCHANT WORKSPACE</div>
            <h2>Bring your store intelligence into one place.</h2>
            <p>Create an account to connect your catalogue, configure margin and discount policies, and run private negotiations with AgentX. Your workspace data is isolated from other merchants.</p>
            <div className="claim-actions"><button className="primary-button" onClick={() => openAuth('register')}>Create account <ArrowRight size={15}/></button><button className="outline-button" onClick={() => openAuth('login')}>Sign in</button></div>
            <div className="claim-foot"><ShieldCheck size={14}/> No shared store data. Each account owns its catalogue, policies, negotiations and audit history.</div>
          </section> : <PageErrorBoundary key={page} pageName={current?.[0] || page} onBack={() => setPage('overview')}>
            {page === 'overview' && <Dashboard onNavigate={setPage} onNotify={notify} refreshKey={refreshKey}/>}
            {page === 'arena' && <NegotiationArena onNotify={notify} onRefresh={refresh}/> }
            {page === 'compete' && <CompetitionArena onNotify={notify}/>}
            {page === 'twin' && <DigitalTwin onNotify={notify}/>}
            {page === 'rescue' && <DealRescue onNotify={notify}/>}
            {page === 'security' && <SecurityLab onNotify={notify}/>}
            {page === 'benchmark' && <BenchmarkCentre onNotify={notify}/>}
            {page === 'store' && <StorePolicies onNotify={notify}/>}
          </PageErrorBoundary>}
          <footer className="app-footer"><span>AgentX Commerce</span><span>Model the future. Verify the offer. Protect the deal.</span><span>v1.0.0</span></footer>
        </div>
      </main>
      {authOpen && <AuthModal mode={authMode} onClose={() => setAuthOpen(false)} onAuthenticated={onAuthenticated}/>}
      {toast && <div className={`toast ${toast.type}`}><span>{toast.type === 'error' ? <TriangleAlert size={17}/> : <Check size={17}/>}</span>{toast.message}</div>}
    </div>
  );
}
