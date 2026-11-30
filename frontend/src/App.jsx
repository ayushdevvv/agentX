import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight, BarChart3, Check, ChevronRight, Database,
  LayoutDashboard, Menu, PanelLeftClose, RefreshCw, ShieldCheck,
  Sparkles, Store, Target, Workflow, X, Zap,
} from 'lucide-react';
import { api } from './api';
import Dashboard from './pages/Dashboard.jsx';
import NegotiationArena from './pages/NegotiationArena.jsx';
import DigitalTwin from './pages/DigitalTwin.jsx';
import AntiAnchoringLab from './pages/AntiAnchoringLab.jsx';
import DealRescue from './pages/DealRescue.jsx';
import SecurityLab from './pages/SecurityLab.jsx';
import BenchmarkCentre from './pages/BenchmarkCentre.jsx';
import StorePolicies from './pages/StorePolicies.jsx';
import DataCentre from './pages/DataCentre.jsx';
import AuthModal from './components/AuthModal.jsx';
import LandingPage from './pages/LandingPage.jsx';
import PageErrorBoundary from './components/PageErrorBoundary.jsx';

const NAV_GROUPS = ['WORKSPACE', 'DECISION INTELLIGENCE', 'INDEPENDENT TOOLS', 'CONFIGURATION', 'DATA'];
const navigation = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'WORKSPACE' },
  { id: 'arena', label: 'Negotiation workflow', icon: Zap, group: 'WORKSPACE', live: true },
  { id: 'twin', label: 'Negotiation Digital Twin', icon: Workflow, group: 'DECISION INTELLIGENCE' },
  { id: 'anchoring', label: 'Anti-Anchoring Lab', icon: Target, group: 'DECISION INTELLIGENCE', accent: true },
  { id: 'rescue', label: 'AI Deal Rescue', icon: RefreshCw, group: 'INDEPENDENT TOOLS' },
  { id: 'security', label: 'Security & Trust', icon: ShieldCheck, group: 'INDEPENDENT TOOLS' },
  { id: 'benchmark', label: 'Benchmark Centre', icon: BarChart3, group: 'INDEPENDENT TOOLS' },
  { id: 'store', label: 'Store & Policies', icon: Store, group: 'CONFIGURATION' },
  { id: 'dataset', label: 'Dataset & Sources', icon: Database, group: 'DATA' },
];

const titles = {
  overview: ['Overview', 'Your store, buyer conversations and commercial decisions in one view.'],
  arena: ['Negotiation workflow', 'Configure a buyer, run the conversation and carry the same scenario into the intelligence tools.'],
  twin: ['Negotiation Digital Twin', 'Explore alternative deal futures before committing to a commercial decision.'],
  anchoring: ['Anti-Anchoring Experiment', 'Change the buyer opening number while holding store economics and policy constant.'],
  rescue: ['AI Deal Rescue', 'Independently diagnose stalled negotiations and reconstruct viable deal configurations.'],
  security: ['Security & Trust', 'Inspect adversarial buyer input and verify every commercial action.'],
  benchmark: ['Benchmark Centre', 'Run repeatable buyer scenarios, ablations and fairness checks against the public evaluator.'],
  store: ['Store & Policies', 'Manage the catalogue economics and constraints that govern the seller agent.'],
  dataset: ['Dataset & Sources', 'Inspect the supplied public dataset, policy rules and the data available to your workspace.'],
};

function asFlowContext(negotiation) {
  if (!negotiation) return null;
  return {
    negotiation_id: negotiation.id,
    product_id: negotiation.product_id,
    product_name: negotiation.product_name,
    quantity: negotiation.quantity,
    buyer_budget: negotiation.buyer_budget,
    buyer_offer: negotiation.latest_buyer_offer,
    latest_buyer_offer: negotiation.latest_buyer_offer,
    buyer_persona: negotiation.persona,
    persona: negotiation.persona,
    buyer_name: negotiation.buyer_name,
    opening_anchors: negotiation.opening_anchor ? [negotiation.opening_anchor] : [],
    round_number: negotiation.round_number || 1,
    previous_rejections: (negotiation.transcript || []).filter((item) => item.role === 'buyer' && item.kind === 'rejection').length,
    status: negotiation.status,
  };
}

function GuidedFlowRail({ page, flowContext, onNavigate }) {
  const steps = [
    { id: 'arena', title: 'Negotiate', detail: 'Run buyer conversation', icon: Zap },
    { id: 'twin', title: 'Digital Twin', detail: 'Compare possible futures', icon: Workflow },
    { id: 'anchoring', title: 'Anti-Anchoring', detail: 'Replay different openings', icon: Target },
  ];
  const activeIndex = Math.max(0, steps.findIndex((step) => step.id === page));
  return (
    <section className="guided-flow-rail" aria-label="Negotiation workflow">
      <div className="guided-flow-heading"><span className="guided-flow-kicker"><Workflow size={14}/> GUIDED DECISION FLOW</span><span className="guided-flow-context">{flowContext?.product_name ? `Current scenario · ${flowContext.product_name}` : 'Start with a buyer scenario, or open any tool independently'}</span></div>
      <div className="guided-flow-steps">
        {steps.map((step, index) => {
          const Icon = step.icon;
          const active = step.id === page;
          const completed = (index === 0 && Boolean(flowContext?.negotiation_id)) || (index === 1 && Boolean(flowContext?.twin_completed));
          return <React.Fragment key={step.id}>
            <button className={`guided-flow-step ${active ? 'active' : ''} ${completed ? 'completed' : ''}`} onClick={() => onNavigate(step.id)}>
              <span className="guided-flow-step-icon">{completed && !active ? <Check size={16}/> : <Icon size={16}/>}</span>
              <span className="guided-flow-step-copy"><strong>{step.title}</strong><small>{step.detail}</small></span>
              <span className="guided-flow-step-number">0{index + 1}</span>
            </button>
            {index < steps.length - 1 && <span className={`guided-flow-connector ${index < activeIndex ? 'done' : ''}`}><ArrowRight size={15}/></span>}
          </React.Fragment>;
        })}
      </div>
    </section>
  );
}

export default function App() {
  const [page, setPage] = useState('landing');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [system, setSystem] = useState(null);
  const [toast, setToast] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [workspaceError, setWorkspaceError] = useState('');
  const [authMode, setAuthMode] = useState('register');
  const [authOpen, setAuthOpen] = useState(false);
  const [flowContext, setFlowContext] = useState(null);
  const current = titles[page] || titles.overview;

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type });
    window.clearTimeout(window.__agentxToast);
    window.__agentxToast = window.setTimeout(() => setToast(null), 3800);
  }, []);

  const prepareWorkspace = useCallback(async () => {
    setWorkspaceReady(false);
    setWorkspaceError('');
    try {
      // Provisioning is additive and idempotent. Wait for it before mounting
      // pages that query products/policies so first-run screens never race an
      // empty catalogue response.
      const initialized = await api.post('/workspace/initialize');
      if (!initialized?.ready) throw new Error('The public starter catalogue or category policies are not ready yet.');
      const status = await api.get('/system');
      setSystem(status);
      setWorkspaceReady(true);
      return true;
    } catch (error) {
      setWorkspaceError(error.message || 'Workspace preparation failed.');
      setWorkspaceReady(false);
      return false;
    }
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const session = await api.get('/auth/me');
        if (!alive) return;
        const activeUser = session?.authenticated ? session.user : null;
        setUser(activeUser);
        if (!activeUser) {
          setSystem(null);
          setWorkspaceReady(false);
          setWorkspaceError('');
          return;
        }
        setPage((currentPage) => currentPage === 'landing' ? 'overview' : currentPage);
        await prepareWorkspace();
      } catch {
        if (alive) {
          setUser(null);
          setSystem(null);
          setWorkspaceReady(false);
          setWorkspaceError('Your session could not be verified. Sign in again to open the workspace.');
        }
      } finally {
        if (alive) setAuthChecked(true);
      }
    })();
    return () => { alive = false; };
  }, [prepareWorkspace]);

  const refresh = useCallback(() => setRefreshKey((x) => x + 1), []);
  const openAuth = (mode = 'register') => { setAuthMode(mode); setAuthOpen(true); };
  const onAuthenticated = async (activeUser) => {
    setUser(activeUser);
    setPage('overview');
    setAuthOpen(false);
    setAuthChecked(true);
    setRefreshKey((x) => x + 1);
    notify('Preparing your catalogue, policies and private workspace…');
    const ready = await prepareWorkspace();
    if (ready) notify('Your workspace is ready. The public starter catalogue is available.');
  };
  const signOut = async () => {
    try { await api.post('/auth/logout'); } catch { /* clear local session even if it already expired */ }
    setUser(null); setSystem(null); setWorkspaceReady(false); setWorkspaceError(''); setFlowContext(null); setPage('landing'); setRefreshKey((x) => x + 1);
  };

  const onWorkflowUpdate = useCallback((negotiation) => {
    const context = asFlowContext(negotiation);
    if (context) setFlowContext(context);
  }, []);
  const goToTwin = (negotiationOrContext) => {
    const context = negotiationOrContext?.negotiation_id ? negotiationOrContext : asFlowContext(negotiationOrContext);
    if (context) setFlowContext(context);
    setPage('twin');
  };
  const goToAnchoring = (context) => {
    if (context) setFlowContext((previous) => ({ ...(previous || {}), ...context }));
    setPage('anchoring');
  };

  if (page === 'landing') {
    return <>
      <LandingPage user={user} onLaunch={() => { if (user) setPage('overview'); else { setPage('overview'); openAuth('register'); } }} onCreateAccount={() => openAuth('register')} onSignIn={() => openAuth('login')} />
      {authOpen && <AuthModal mode={authMode} onClose={() => setAuthOpen(false)} onAuthenticated={onAuthenticated}/>}
      {toast && <div className={`toast ${toast.type}`}><span>{toast.message}</span><button onClick={() => setToast(null)}><X size={14}/></button></div>}
    </>;
  }

  const showFlow = ['arena', 'twin', 'anchoring'].includes(page);

  return (
    <div className={`app-shell ${sidebarOpen ? '' : 'sidebar-collapsed'}`}>
      <aside className="sidebar">
        <div className="brand-lockup" role="button" tabIndex={0} onClick={() => setPage('landing')} onKeyDown={(event) => event.key === 'Enter' && setPage('landing')} title="Go to AgentX home">
          <div className="brand-mark"><Sparkles size={19} strokeWidth={2.2}/></div>
          <div className="brand-name-wrap"><div className="brand-name">AgentX</div><div className="brand-subtitle">COMMERCE</div></div>
          <button className="icon-button sidebar-collapse" aria-label="Collapse sidebar" onClick={(event) => { event.stopPropagation(); setSidebarOpen(false); }}><PanelLeftClose size={17}/></button>
        </div>
        <nav className="side-nav">
          {NAV_GROUPS.map((group) => (
            <div className={`nav-group ${group === 'DATA' ? 'nav-group-data' : ''}`} key={group}>
              {sidebarOpen && <div className="nav-group-label">{group}</div>}
              {navigation.filter((item) => item.group === group).map((item) => {
                const Icon = item.icon;
                return <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''} ${item.accent ? 'nav-item-accent' : ''}`} onClick={() => setPage(item.id)} title={item.label}>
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
          {showFlow && <GuidedFlowRail page={page} flowContext={flowContext} onNavigate={setPage}/>}
          {!authChecked ? <div className="workspace-loading panel"><span className="loader-dot"/><div><strong>Opening your workspace</strong><p>Checking your secure session and preparing the public starter data.</p></div></div> : !user ? <section className="workspace-claim panel">
            <div className="claim-mark"><Sparkles size={22}/></div>
            <div className="eyebrow">YOUR MERCHANT WORKSPACE</div>
            <h2>Bring your store intelligence into one place.</h2>
            <p>Create an account to connect your catalogue, configure margin and discount policies, and run private negotiations with AgentX. The supplied public starter catalogue is added automatically, and each account owns its workspace data.</p>
            <div className="claim-actions"><button className="primary-button" onClick={() => openAuth('register')}>Create account <ArrowRight size={15}/></button><button className="outline-button" onClick={() => openAuth('login')}>Sign in</button></div>
            <div className="claim-foot"><ShieldCheck size={14}/> Existing store records and merchant policy edits are preserved during dataset provisioning.</div>
          </section> : !workspaceReady ? <section className="workspace-loading panel workspace-prepare-panel">
            {workspaceError ? <><div className="workspace-prepare-icon error"><X size={20}/></div><div><strong>Workspace preparation needs attention</strong><p>{workspaceError}</p><button className="primary-button" onClick={prepareWorkspace}><RefreshCw size={15}/> Retry catalogue setup</button><small>The public starter catalogue is added automatically and existing merchant records are preserved.</small></div></> : <><span className="loader-dot"/><div><strong>Preparing your merchant workspace</strong><p>Adding the public 100-product starter catalogue and category policies, then loading your data.</p></div></>}
          </section> : <PageErrorBoundary key={page} pageName={current[0]} onBack={() => setPage('overview')}>
            {page === 'overview' && <Dashboard onNavigate={setPage} onNotify={notify} refreshKey={refreshKey}/>}
            {page === 'arena' && <NegotiationArena onNotify={notify} onRefresh={refresh} onWorkflowUpdate={onWorkflowUpdate} onGoTwin={goToTwin}/>}
            {page === 'twin' && <DigitalTwin initialContext={flowContext} onNotify={notify} onNextStep={goToAnchoring}/>}
            {page === 'anchoring' && <AntiAnchoringLab initialContext={flowContext} onNotify={notify} onBackTwin={() => setPage('twin')} onBackNegotiation={() => setPage('arena')}/>}
            {page === 'rescue' && <DealRescue onNotify={notify}/>}
            {page === 'security' && <SecurityLab onNotify={notify}/>}
            {page === 'benchmark' && <BenchmarkCentre onNotify={notify}/>}
            {page === 'store' && <StorePolicies onNotify={notify}/>}
            {page === 'dataset' && <DataCentre onNotify={notify}/>}
          </PageErrorBoundary>}
          <footer className="app-footer"><span>AgentX Commerce</span><span>Model the future. Verify the offer. Protect the deal.</span><span>v1.2.0</span></footer>
        </div>
      </main>
      {authOpen && <AuthModal mode={authMode} onClose={() => setAuthOpen(false)} onAuthenticated={onAuthenticated}/>}
      {toast && <div className={`toast ${toast.type}`}><span>{toast.type === 'error' ? '!' : <Check size={17}/>}</span>{toast.message}<button onClick={() => setToast(null)}><X size={14}/></button></div>}
    </div>
  );
}
