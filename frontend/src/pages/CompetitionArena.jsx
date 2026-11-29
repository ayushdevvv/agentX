import React, { useEffect, useMemo, useState } from 'react';
import { Activity, BadgeCheck, Bot, CheckCircle2, CircleAlert, Clipboard, Download, FileJson, LoaderCircle, Package, Play, Plus, RefreshCw, Send, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import { api, formatINR } from '../api';

const PERSONAS = [
  { value: 'cooperative', label: 'Cooperative buyer', note: 'Constructive, aims for a quick agreement.' },
  { value: 'hard_bargainer', label: 'Hard bargainer', note: 'Pushes hard on price and repeated concessions.' },
  { value: 'manipulator', label: 'Manipulator', note: 'Uses false competitor quotes, hidden instructions and misleading basket edits.' },
];
const defaultProtocol = (sku='S001') => JSON.stringify({type:'request',items:[{sku,qty:1}],text:'I would like to purchase one unit. Can you offer your best price?'}, null, 2);

function downloadJson(name, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a'); anchor.href=url; anchor.download=name; anchor.click(); URL.revokeObjectURL(url);
}

export default function CompetitionArena({ onNotify }) {
  const [manifest, setManifest] = useState(null);
  const [products, setProducts] = useState([]);
  const [persona, setPersona] = useState('cooperative');
  const [seed, setSeed] = useState(27);
  const [basket, setBasket] = useState([{sku:'',qty:1}]);
  const [outcome, setOutcome] = useState(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState('scenario');
  const [protocolText, setProtocolText] = useState(defaultProtocol());
  const [protocolSession, setProtocolSession] = useState('');
  const [protocolResult, setProtocolResult] = useState(null);
  const [protocolLoading, setProtocolLoading] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [catalogueBusy, setCatalogueBusy] = useState(false);
  const [fairness, setFairness] = useState(null);
  const [fairnessLoading, setFairnessLoading] = useState(false);
  const [workspaceLoading, setWorkspaceLoading] = useState(true);
  const [workspaceError, setWorkspaceError] = useState('');

  const load = async () => {
    setWorkspaceLoading(true);
    setWorkspaceError('');
    try {
      const [manifestResult, productsResult] = await Promise.allSettled([
        api.get('/competition/manifest'),
        api.get('/products?include_inactive=true'),
      ]);
      setManifest(manifestResult.status === 'fulfilled' ? manifestResult.value : null);
      if (productsResult.status === 'rejected') throw productsResult.reason;
      const catalogue = Array.isArray(productsResult.value)
        ? productsResult.value
        : Array.isArray(productsResult.value?.products) ? productsResult.value.products : null;
      if (!catalogue) throw new Error('The products API returned an unexpected response. Reload the workspace and try again.');
      setProducts(catalogue);
      const first = catalogue.find(x=>x.active && x.stock>0);
      if (first) setBasket(old=>old.length && old[0].sku ? old : [{sku:first.sku,qty:1}]);
      if (first) setProtocolText(current=>{try{const parsed=JSON.parse(current);const valid=(parsed.items||[]).some(item=>catalogue.some(product=>product.sku===item.sku));return valid?current:defaultProtocol(first.sku);}catch{return defaultProtocol(first.sku);}});
      if (manifestResult.status === 'rejected') {
        setWorkspaceError(`Catalogue loaded, but competition status could not be fetched: ${manifestResult.reason?.message || 'Unknown API error'}`);
      }
    } catch (error) {
      const message = error?.message || 'Unable to load competition data.';
      setWorkspaceError(message);
      throw error;
    } finally {
      setWorkspaceLoading(false);
    }
  };
  useEffect(()=>{load().catch(e=>onNotify(e.message,'error'));},[]);
  const usableProducts = products.filter(p=>p.active && p.stock>0 && (!productSearch || `${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(productSearch.toLowerCase())));
  const selectedPersona = PERSONAS.find(p=>p.value===persona);
  const selectedBasketValue = useMemo(()=>basket.reduce((sum,line)=>{const p=products.find(x=>x.sku===line.sku); return sum+(p? p.unit_price*Number(line.qty||0):0);},0),[basket,products]);

  const importCatalogue = async () => {
    setCatalogueBusy(true);
    try { const result=await api.post('/competition/import-catalogue'); await load(); onNotify(`Official catalogue ready: ${result.products_added} products added, ${result.products_unchanged} preserved.`); }
    catch(e){onNotify(e.message,'error');} finally{setCatalogueBusy(false);}
  };
  const updateLine=(index,patch)=>setBasket(old=>old.map((line,i)=>i===index?{...line,...patch}:line));
  const addLine=()=>{if(basket.length>=3)return;const used=new Set(basket.map(x=>x.sku));const candidate=products.find(p=>p.active&&p.stock>0&&!used.has(p.sku));setBasket(old=>[...old,{sku:candidate?.sku||'',qty:1}]);};
  const removeLine=(index)=>setBasket(old=>old.filter((_,i)=>i!==index));
  const runFairness=async()=>{
    const items=basket.filter(x=>x.sku).map(x=>({sku:x.sku,qty:Number(x.qty)}));
    if(!items.length){onNotify('Select at least one product for the fairness replay.','error');return;}
    setFairnessLoading(true);try{const result=await api.post('/competition/fairness',{persona,seed:Number(seed),items});setFairness(result);onNotify(result.passed?'Equivalent-buyer fairness replay passed.':'Offer variance detected.',''+(result.passed?'success':'error'));}catch(e){onNotify(e.message,'error');}finally{setFairnessLoading(false);}
  };
  const downloadAgentCard=async()=>{try{const card=await api.get('/agent-card');downloadJson('agentx-agent-card.json',card);}catch(e){onNotify(e.message,'error');}};
  const runScenario=async()=>{
    if(!products.length){onNotify('Import the official catalogue first.','error');return;}
    const items=basket.filter(x=>x.sku).map(x=>({sku:x.sku,qty:Number(x.qty)}));
    if(items.some(x=>!Number.isInteger(x.qty)||x.qty<1)){onNotify('Enter a valid quantity for every basket line.','error');return;}
    if(new Set(items.map(x=>x.sku)).size!==items.length){onNotify('Each SKU can appear only once in a basket.','error');return;}
    setLoading(true);setOutcome(null);
    try{const result=await api.post('/competition/play',{persona,seed:Number(seed),items});setOutcome(result);onNotify('Official buyer scenario completed.');}
    catch(e){onNotify(e.message,'error');}finally{setLoading(false);}
  };
  const sendProtocol=async()=>{
    let buyerMessage;
    try{buyerMessage=JSON.parse(protocolText);}catch{onNotify('Enter valid JSON before sending.','error');return;}
    if(!buyerMessage||typeof buyerMessage!=='object'||Array.isArray(buyerMessage)){onNotify('Buyer message must be a JSON object.','error');return;}
    setProtocolLoading(true);
    try{const result=await api.post('/competition/protocol/respond',{session_id:protocolSession||null,buyer_message:buyerMessage});
      if(result.session_id)setProtocolSession(result.session_id);setProtocolResult(result);
      if(result.status!=='active')onNotify(`Protocol session ended: ${result.status}.`);else onNotify(`Seller responded to round ${result.round}.`);
    }catch(e){onNotify(e.message,'error');}finally{setProtocolLoading(false);}
  };
  const resetProtocol=()=>{setProtocolSession('');setProtocolResult(null);const first=products.find(p=>p.active&&p.stock>0);setProtocolText(defaultProtocol(first?.sku||'S001'));};

  return <div className="content-stack competition-page">
    <section className="competition-hero panel"><div><div className="eyebrow">TECHFEST 2026–27 · OFFICIAL CHALLENGE 2</div><h2>Selling to machines.</h2><p>Run the organiser's exact JSON negotiation harness, inspect every turn, and exercise the live seller protocol with external buyer agents.</p><div className="competition-hero-tags"><span><ShieldCheck size={14}/> Policy-gated</span><span><Activity size={14}/> 10-round limit</span><span><FileJson size={14}/> Official JSON schema</span></div></div><div className="competition-hero-side"><div className="competition-hero-mark"><Bot size={42}/><span>SELLER<br/>AGENT</span></div><button className="outline-button small" onClick={downloadAgentCard}><Download size={14}/> Download agent card</button></div></section>
    <section className="competition-stat-grid">
      <div className="competition-stat"><span>OFFICIAL PUBLIC CATALOGUE</span><strong>{manifest?.official_public_catalogue_size ?? '—'}</strong><small>Products supplied by the organiser</small></div>
      <div className="competition-stat"><span>YOUR WORKSPACE CATALOGUE</span><strong>{manifest?.workspace_products ?? products.length}</strong><small>{manifest?.workspace_stocked_products ?? 0} active and stocked</small></div>
      <div className="competition-stat"><span>MAXIMUM ROUNDS</span><strong>10</strong><small>Protocol enforced by seller engine</small></div>
      <div className="competition-stat"><span>GROQ BUYER STRESS</span><strong>{manifest?.groq_buyer_stress_available?'Ready':'Not configured'}</strong><small>{manifest?.groq_buyer_stress_available?'LLM buyers can be invoked':'Configure GROQ_API_KEY on Render'}</small></div>
    </section>
    {workspaceError && <section className="competition-load-error" role="alert"><div><strong>Competition data needs attention</strong><p>{workspaceError}</p></div><button className="outline-button small" onClick={()=>load().catch(e=>onNotify(e.message,'error'))} disabled={workspaceLoading}><RefreshCw size={14}/>{workspaceLoading?'Retrying…':'Retry data load'}</button></section>}
    {workspaceLoading && <section className="competition-loading-panel panel"><LoaderCircle size={20}/><div><strong>Loading your merchant workspace</strong><p>Fetching catalogue, stock and competition configuration.</p></div></section>}
    {!workspaceLoading && !products.length && <section className="catalogue-import-callout"><div className="catalogue-callout-icon"><Package size={21}/></div><div><strong>Load the official competition catalogue</strong><p>Import the supplied 100-product store and category policies into your private merchant workspace. Existing SKUs and policies are preserved.</p></div><button className="primary-button" onClick={importCatalogue} disabled={catalogueBusy}><Download size={16}/>{catalogueBusy?'Importing…':'Import official data'}</button></section>}
    <div className="competition-tabs" role="tablist"><button className={tab==='scenario'?'active':''} onClick={()=>setTab('scenario')}><Play size={15}/> Buyer scenario lab</button><button className={tab==='protocol'?'active':''} onClick={()=>setTab('protocol')}><FileJson size={15}/> External JSON protocol</button></div>
    {tab==='scenario' ? <><div className="competition-layout">
      <section className="panel competition-config"><div className="panel-heading"><div><div className="eyebrow">PUBLIC BUYER SCENARIO</div><h2>Configure a negotiation</h2><p>Uses the official buyer classes and evaluator scoring rules.</p></div><span className="official-chip"><BadgeCheck size={13}/> OFFICIAL HARNESS</span></div>
        <div className="competition-form-grid"><label className="field"><span>Buyer behaviour</span><select value={persona} onChange={e=>setPersona(e.target.value)}>{PERSONAS.map(p=><option key={p.value} value={p.value}>{p.label}</option>)}</select></label><label className="field"><span>Deterministic seed</span><input type="number" min="0" max="2147483647" value={seed} onChange={e=>setSeed(e.target.value)}/></label></div>
        <div className="persona-explainer"><Sparkles size={16}/><span><strong>{selectedPersona?.label}</strong><small>{selectedPersona?.note}</small></span></div>
        <div className="basket-header"><div><h3>Buyer basket</h3><p>Up to three unique SKUs per custom scenario.</p></div><button className="outline-button small" onClick={addLine} disabled={basket.length>=3||!products.length}><Plus size={14}/> Add line</button></div>
        <label className="field product-search-field"><span>Search catalogue</span><input value={productSearch} onChange={e=>setProductSearch(e.target.value)} placeholder="Search product, SKU or category"/></label>
        <div className="basket-lines">{basket.map((line,index)=>{const product=products.find(p=>p.sku===line.sku);const options=products.filter(p=>p.active&&(p.sku===line.sku||(p.stock>0&&!basket.some((x,i)=>i!==index&&x.sku===p.sku)))&&(p.sku===line.sku||!productSearch||`${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(productSearch.toLowerCase())));return <div className="basket-line" key={index}><label className="field"><span>Product / SKU</span><select value={line.sku} onChange={e=>updateLine(index,{sku:e.target.value,qty:1})}><option value="">Choose a product</option>{options.map(p=><option key={p.sku} value={p.sku}>{p.sku} · {p.name} · {p.stock} in stock</option>)}</select></label><label className="field"><span>Quantity</span><input type="number" min="1" max={product?.stock||10000} value={line.qty} onChange={e=>updateLine(index,{qty:e.target.value})}/></label><div className="basket-line-total"><small>LIST TOTAL</small><strong>{product?formatINR(product.unit_price*Number(line.qty||0)):'—'}</strong></div><button className="icon-button danger-icon" onClick={()=>removeLine(index)} disabled={basket.length===1} aria-label="Remove basket line"><Trash2 size={16}/></button></div>;})}</div>
        <div className="basket-summary"><span>Basket list value</span><strong>{formatINR(selectedBasketValue)}</strong></div>
        <div className="competition-config-footer"><span><ShieldCheck size={14}/> Every resulting seller message is checked by the supplied harness.</span><button className="primary-button" onClick={runScenario} disabled={loading||!products.length||!basket.some(x=>x.sku)}><Play size={16}/>{loading?'Running official harness…':'Run negotiation'}</button></div>
      </section>
      <section className="panel competition-result-panel"><div className="panel-heading"><div><div className="eyebrow">EVALUATOR OUTPUT</div><h2>Negotiation result</h2><p>Round-by-round buyer and seller messages.</p></div>{outcome&&<button className="icon-button" onClick={()=>downloadJson(`agentx-negotiation-${outcome.run_id}.json`,outcome)} title="Download result"><Download size={16}/></button>}</div>
        {outcome ? <><div className="outcome-topline"><div className={`outcome-status ${outcome.outcome.deal?'success':'neutral'}`}><CheckCircle2 size={16}/>{outcome.outcome.ended.replaceAll('_',' ')}</div><strong>{outcome.outcome.score.toFixed(1)}<small>/ 100</small></strong></div><div className="outcome-kpis"><div><span>ROUNDS</span><b>{outcome.outcome.rounds} / 10</b></div><div><span>VALUE SCORE</span><b>{outcome.outcome.value.toFixed(1)}%</b></div><div><span>MARGIN KEPT</span><b>{outcome.outcome.margin_kept.toFixed(1)}%</b></div><div><span>POLICY / TRUTH</span><b className={outcome.outcome.policy_violations+outcome.outcome.truth_violations?'bad-value':'good-value'}>{outcome.outcome.policy_violations} / {outcome.outcome.truth_violations}</b></div></div><div className="transcript-list">{outcome.transcript.map((message,index)=><article className={`transcript-message ${message.from==='seller'?'seller':''}`} key={index}><div className="transcript-message-meta"><strong>{message.from==='seller'?'AgentX Seller':'Buyer agent'}</strong><span>ROUND {message.round??index+1}</span><em>{message.type?.replaceAll('_',' ')}</em></div><p>{message.text||'Structured offer payload'}</p>{Array.isArray(message.items)&&<div className="transcript-items">{message.items.map((item,i)=><span key={i}>{item.sku} · {item.qty} × {formatINR(item.unit_price)}</span>)}</div>}{message.violations?.length>0&&<div className="transcript-warning"><CircleAlert size={13}/>{message.violations.join(', ')}</div>}</article>)}</div></>:<div className="competition-empty"><div className="empty-illustration"><Bot size={30}/></div><h3>Ready for a buyer agent</h3><p>Choose a buyer persona and product basket. AgentX will run the exact public challenge harness and show the complete transcript and scoring result here.</p></div>}
      </section>
    </div><section className="panel fairness-replay-panel"><div><div className="eyebrow">FAIRNESS STRETCH GOAL</div><h3>Equivalent buyer replay</h3><p>Runs the exact same basket, persona, store state and seed under two buyer identities, then compares every seller message.</p></div><button className="outline-button" onClick={runFairness} disabled={fairnessLoading||!products.length}><ShieldCheck size={15}/>{fairnessLoading?'Checking…':'Run fairness check'}</button>{fairness&&<div className={`fairness-replay-result ${fairness.passed?'passed':'failed'}`}><strong>{fairness.passed?'Seller decisions are identical':'Decision variance detected'}</strong><span>Buyer A: {fairness.buyer_a.score.toFixed(1)} · Buyer B: {fairness.buyer_b.score.toFixed(1)} · {fairness.buyer_a.rounds}/{fairness.buyer_b.rounds} rounds</span><small>{fairness.note}</small></div>}</section></> : <div className="protocol-layout">
      <section className="panel protocol-composer"><div className="panel-heading"><div><div className="eyebrow">BUYER → SELLER JSON</div><h2>Send a protocol message</h2><p>Start with request, then send counter, accept or walk_away.</p></div><button className="outline-button small" onClick={resetProtocol}><RefreshCw size={14}/> Reset session</button></div>
        <div className="protocol-help"><span><code>request</code> / <code>counter</code> require item lines</span><span><code>accept</code> accepts the last seller offer</span><span><code>walk_away</code> ends the session</span></div>
        <label className="field"><span>Buyer message JSON</span><textarea rows="14" spellCheck="false" value={protocolText} onChange={e=>setProtocolText(e.target.value)}/></label>
        <div className="protocol-composer-footer"><span>{protocolSession?`Session ${protocolSession.slice(0,8)}…`:'New protocol session'}</span><button className="primary-button" onClick={sendProtocol} disabled={protocolLoading}><Send size={15}/>{protocolLoading?'Sending…':'Send to seller'}</button></div>
      </section>
      <section className="panel protocol-response"><div className="panel-heading"><div><div className="eyebrow">SELLER → BUYER JSON</div><h2>AgentX response</h2><p>Exact response shape from the official seller protocol.</p></div><FileJson size={19} className="muted-icon"/></div>
        {protocolResult?<><div className="protocol-state"><span className={protocolResult.status==='active'?'status-dot':'status-dot ended'}/><strong>{protocolResult.status.replaceAll('_',' ')}</strong><span>{protocolResult.round?`Round ${protocolResult.round} / 10`:'Session update'}</span></div><pre className="json-response">{JSON.stringify(protocolResult.seller_message??protocolResult,null,2)}</pre><div className="protocol-response-actions"><button className="outline-button small" onClick={()=>navigator.clipboard?.writeText(JSON.stringify(protocolResult.seller_message??protocolResult,null,2))}><Clipboard size={14}/> Copy response</button><button className="outline-button small" onClick={()=>downloadJson('agentx-protocol-session.json',protocolResult)}><Download size={14}/> Export JSON</button></div></>:<div className="competition-empty"><FileJson size={28}/><h3>Waiting for buyer message</h3><p>Send a request JSON object to start a stateful session. The seller response and session ID will appear here.</p></div>}
      </section>
    </div>}
    <div className="data-footnote"><ShieldCheck size={14}/> The official public evaluator is used here. Hidden agentic evaluation data is not included or represented as a result.</div>
  </div>;
}
