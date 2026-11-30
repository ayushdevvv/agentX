import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, Check, CircleHelp, GitBranch, PackageCheck, ShieldAlert, ShieldCheck,
  Sparkles, Target, X,
} from 'lucide-react';
import { api, formatINR } from '../api';
import GuidedFutures from '../components/GuidedFutures.jsx';

const PERSONAS = [
  ['cooperative', 'Cooperative'],
  ['hard_bargainer', 'Hard bargainer'],
  ['manipulator', 'Manipulator'],
  ['extreme_anchor', 'Extreme anchor'],
  ['deadlock', 'Deadlock'],
  ['strategic_bundle', 'Strategic bundle'],
];

function createForm(product) {
  const price = Number(product?.unit_price || 0);
  const stock = Number(product?.stock || 0);
  return {
    product_id: product?.id ? String(product.id) : '',
    // Start with a fulfillable scenario when possible. Users can increase demand
    // deliberately to inspect stock shortfalls in planning mode.
    quantity: String(stock > 0 ? Math.min(2, stock) : 1),
    buyer_budget: price ? String(Math.round(price * 0.94)) : '',
    buyer_offer: price ? String(Math.round(price * 0.82)) : '',
    buyer_persona: 'cooperative',
    opening_anchors: price ? [0.5, 0.75, 0.95].map((factor) => Math.round(price * factor)) : [42000, 63000, 80000],
  };
}

// Visual only: circular gauge for an acceptance estimate between 0 and 1.
function AcceptRing({ value, dark, large }) {
  const share = Math.max(0, Math.min(1, Number(value) || 0));
  const radius = 16;
  const circumference = 2 * Math.PI * radius;
  const classes = 'ring' + (dark ? ' on-dark' : '') + (large ? ' large' : '');
  return (
    <div className={classes} role="img" aria-label={`${Math.round(share * 100)} percent estimated acceptance`}>
      <svg viewBox="0 0 40 40">
        <circle className="ring-bg" cx="20" cy="20" r={radius} />
        <circle className="ring-fg" cx="20" cy="20" r={radius} strokeDasharray={`${circumference * share} ${circumference}`} />
      </svg>
      <span className="ring-label">{Math.round(share * 100)}%</span>
    </div>
  );
}

function wrapLabel(text, limit) {
  const words = String(text || '').split(' ').filter(Boolean);
  const lines = [];
  let line = '';
  words.forEach(function (w) {
    if ((line + ' ' + w).trim().length > limit && line) { lines.push(line); line = w; } else { line = (line + ' ' + w).trim(); }
  });
  if (line) lines.push(line);
  return lines.slice(0, 2).map(function (l) { return shorten(l, limit); });
}

function shorten(text, limit) {
  const value = String(text || '');
  return value.length > limit ? value.slice(0, limit - 1) + '…' : value;
}

// Visual only: animated decision graph. Clicking a node uses the same setter as the cards below it.
function TwinGraph({ result, activePath, onSelect }) {
  const paths = result.paths || [];
  const count = paths.length;
  const width = Math.max(640, 40 + count * 176);
  const rootW = 250;
  const rootH = 84;
  const rootX = width / 2;
  const rootY = 26;
  const nodeY = 172;
  const nodeH = 156;
  const height = count ? nodeY + nodeH + 28 : rootY + rootH + 30;
  const slot = (width - 40) / Math.max(count, 1);
  const nodeW = Math.min(200, Math.floor(slot) - 14);
  const labelLimit = Math.max(12, Math.floor(nodeW / 8.6));
  const state = result.current_state || {};
  const units = result.inventory?.fulfillable_quantity || 0;
  const requested = result.inventory?.requested_quantity || 0;

  function edgePath(centerX) {
    const startY = rootY + rootH;
    return `M ${rootX} ${startY} C ${rootX} ${startY + 62}, ${centerX} ${nodeY - 62}, ${centerX} ${nodeY}`;
  }

  return (
    <div className="twin-graph">
      <div className="twin-graph-scroll">
        <svg viewBox={`0 0 ${width} ${height}`} style={{ minWidth: Math.min(width, 900) }} role="group" aria-label="Counterfactual decision graph">
          {paths.map(function (path, index) {
            const centerX = 20 + slot * (index + 0.5);
            const isActive = activePath === path.id;
            const edgeClass = 'tg-edge' + (isActive ? ' active' : '') + (!path.policy_valid ? ' blocked' : '');
            return (
              <g key={`edge-${path.id}`}>
                <path className={edgeClass} d={edgePath(centerX)} />
                {isActive && <path className="tg-flow" d={edgePath(centerX)} />}
              </g>
            );
          })}

          <rect className="tg-root-halo" x={rootX - rootW / 2 - 10} y={rootY - 10} width={rootW + 20} height={rootH + 20} rx="30" />
          <rect className="tg-root-box" x={rootX - rootW / 2} y={rootY} width={rootW} height={rootH} rx="22" />
          <text className="tg-root-label" x={rootX} y={rootY + 25}>{`SCENARIO · ROUND ${state.round ?? ''}`}</text>
          <text className="tg-root-price" x={rootX} y={rootY + 53}>{formatINR(state.list_price)}</text>
          <text className="tg-root-meta" x={rootX} y={rootY + 72}>{`${units} of ${requested} units modelled`}</text>

          {paths.map(function (path, index) {
            const centerX = 20 + slot * (index + 0.5);
            const left = centerX - nodeW / 2;
            const isActive = activePath === path.id;
            const nodeClass = 'tg-node' + (isActive ? ' selected' : '') + (!path.policy_valid ? ' blocked' : '') + (index === 0 && path.policy_valid ? ' best' : '');
            const rank = (index === 0 ? 'RECOMMENDED' : `RANK ${index + 1}`) + (!path.policy_valid ? ' · BLOCKED' : '');
            const accept = Math.max(0, Math.min(1, Number(path.acceptance_estimate) || 0));
            const barWidth = nodeW - 44;
            return (
              <g
                key={`node-${path.id}`}
                className={nodeClass}
                role="button"
                tabIndex={0}
                aria-label={`${path.action.replaceAll('_', ' ')} at ${formatINR(path.unit_price)} per unit`}
                onClick={function () { onSelect(path.id); }}
                onKeyDown={function (event) { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(path.id); } }}
              >
                <rect className="tg-node-box" x={left} y={nodeY} width={nodeW} height={nodeH} rx="20" />
                <rect className="tg-node-accent" x={left + 22} y={nodeY} width={nodeW - 44} height="4" rx="2" />
                <circle className="tg-dot" cx={centerX} cy={nodeY} r="5" />
                <text className="tg-rank" x={centerX} y={nodeY + 30}>{rank}</text>
                <text className="tg-action" x={centerX} y={nodeY + 52}>{wrapLabel(path.action.replaceAll('_', ' '), labelLimit).map(function (l, n) { return <tspan key={n} x={centerX} dy={n === 0 ? 0 : 15}>{l}</tspan>; })}</text>
                <text className="tg-price" x={centerX} y={nodeY + 92}>{formatINR(path.unit_price)}</text>
                <text className="tg-meta" x={centerX} y={nodeY + 112}>{`${Math.round(accept * 100)}% accept`}</text>
                <text className="tg-meta" x={centerX} y={nodeY + 127}>{`${formatINR(path.expected_profit)} EV`}</text>
                <rect className="tg-bar-bg" x={centerX - barWidth / 2} y={nodeY + 138} width={barWidth} height="6" rx="3" />
                <rect className="tg-bar-fg" x={centerX - barWidth / 2} y={nodeY + 138} width={barWidth * accept} height="6" rx="3" />
              </g>
            );
          })}
        </svg>
      </div>
      {count > 0 && (
        <div className="twin-graph-legend">
          <span><i className="lg-best" /> Recommended path</span>
          <span><i className="lg-alt" /> Alternative path</span>
          <span><i className="lg-blocked" /> Blocked by policy or stock</span>
          <span>Select a node to inspect it</span>
        </div>
      )}
    </div>
  );
}

function InventoryNotice({ inventory }) {
  if (!inventory) return null;
  const full = inventory.full_quantity_available;
  const none = inventory.fulfillable_quantity === 0;
  const tone = full ? 'success' : none ? 'danger' : 'warning';
  const title = full
    ? 'Full request is fulfillable now'
    : none
      ? 'No units can be fulfilled now'
      : 'Partial fulfilment scenario';

  return (
    <section className={`twin-inventory-notice ${tone}`} role="status">
      <div className="twin-inventory-icon">
        {full ? <PackageCheck size={19} /> : none ? <ShieldAlert size={19} /> : <ShieldAlert size={19} />}
      </div>
      <div className="twin-inventory-copy">
        <strong>{title}</strong>
        <p>
          Requested <b>{inventory.requested_quantity}</b> units · Available in store <b>{inventory.available_stock}</b> ·
          {' '}Modelled for immediate fulfilment <b>{inventory.fulfillable_quantity}</b>.
          {inventory.stock_shortfall > 0 && <> Stock shortfall: <b>{inventory.stock_shortfall}</b>.</>}
          {inventory.order_limit_shortfall > 0 && <> Per order policy limit exceeded by <b>{inventory.order_limit_shortfall}</b>.</>}
        </p>
        <div className="inv-meter" aria-hidden="true">
          <i style={{ width: `${inventory.requested_quantity > 0 ? Math.min(100, (inventory.fulfillable_quantity / inventory.requested_quantity) * 100) : 0}%` }} />
        </div>
        {!full && <small>{inventory.simulation_scope} No unavailable units are priced, promised, or reserved.</small>}
      </div>
      <span className={`twin-inventory-chip ${tone}`}>{full ? 'IN STOCK' : none ? 'NOT FULFILLABLE' : 'PARTIAL'}</span>
    </section>
  );
}

export default function DigitalTwin({ initialContext, onNotify, onNextStep }) {
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(createForm(null));
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activePath, setActivePath] = useState(null);
  const [soldOutNote, setSoldOutNote] = useState('');

  const product = useMemo(
    () => products.find((item) => item.id === Number(form.product_id)),
    [products, form.product_id],
  );
  const chosen = result?.paths?.find((path) => path.id === activePath) || result?.paths?.[0] || null;

  const loadProducts = async () => {
    setLoadingProducts(true);
    setLoadError('');
    try {
      const rows = await api.get('/products');
      setProducts(Array.isArray(rows) ? rows : []);
      if (Array.isArray(rows) && rows.length) {
        const contextualProduct = rows.find((item) => item.id === Number(initialContext?.product_id));
        // A closed deal commits its units, so the carried product can now be sold out. Use an in stock product instead of an empty scenario.
        const contextSoldOut = Boolean(contextualProduct) && Number(contextualProduct.stock) <= 0;
        const firstAvailable = (contextualProduct && !contextSoldOut ? contextualProduct : null) || rows.find((item) => Number(item.stock) > 0) || rows[0];
        const defaults = createForm(firstAvailable);
        setSoldOutNote(contextSoldOut ? `${contextualProduct.name} has no units left, because the negotiation committed its stock. Showing ${firstAvailable.name} instead.` : '');
        const keepContext = !contextSoldOut;
        setForm({
          ...defaults,
          quantity: String((keepContext && initialContext?.quantity) || defaults.quantity),
          buyer_budget: keepContext && initialContext?.buyer_budget ? String(initialContext.buyer_budget) : defaults.buyer_budget,
          buyer_offer: keepContext && (initialContext?.latest_buyer_offer || initialContext?.buyer_offer) ? String(initialContext.latest_buyer_offer || initialContext.buyer_offer) : defaults.buyer_offer,
          buyer_persona: initialContext?.buyer_persona || initialContext?.persona || defaults.buyer_persona,
          opening_anchors: defaults.opening_anchors,
        });
      } else {
        setForm(createForm(null));
      }
    } catch (error) {
      setLoadError(error.message || 'Could not load the store catalogue.');
    } finally {
      setLoadingProducts(false);
    }
  };

  useEffect(() => { loadProducts(); }, []);

  const updateProduct = (nextProductId) => {
    const next = products.find((item) => item.id === Number(nextProductId));
    setForm((current) => ({
      ...createForm(next),
      buyer_persona: current.buyer_persona,
    }));
    setResult(null);
    setActivePath(null);
  };

  const run = async () => {
    if (!product) {
      onNotify?.('Add or import a product before running a Digital Twin scenario.', 'error');
      return;
    }
    const quantity = Number(form.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10000) {
      onNotify?.('Requested quantity must be a whole number between 1 and 10,000.', 'error');
      return;
    }
    const budget = form.buyer_budget === '' ? null : Number(form.buyer_budget);
    const offer = form.buyer_offer === '' ? null : Number(form.buyer_offer);
    if ((budget !== null && (!Number.isFinite(budget) || budget <= 0)) || (offer !== null && (!Number.isFinite(offer) || offer <= 0))) {
      onNotify?.('Budget and buyer offer must be positive values, or left empty.', 'error');
      return;
    }

    setLoading(true);
    try {
      const openingAnchors = form.opening_anchors.map(Number).filter((value) => Number.isFinite(value) && value > 0);
      const payload = {
        // Use the current editable scenario values. The negotiation id is retained
        // only as provenance in the UI; sending it would make the backend ignore
        // product/quantity/budget edits made inside the Digital Twin.
        product_id: Number(form.product_id),
        quantity,
        buyer_budget: budget,
        buyer_offer: offer,
        buyer_persona: form.buyer_persona,
        round_number: Number(initialContext?.round_number || 1),
        previous_rejections: Number(initialContext?.previous_rejections || 0),
        opening_anchors: openingAnchors,
      };
      const data = await api.post('/digital-twin/simulate', payload);
      setResult(data);
      setActivePath(data.paths?.[0]?.id || null);
      if (data.inventory?.status === 'out_of_stock') {
        onNotify?.('Simulation completed. No current inventory is available, so no executable price path was generated.', 'warning');
      } else if (data.inventory && !data.inventory.full_quantity_available) {
        onNotify?.(`Simulation completed for ${data.inventory.fulfillable_quantity} currently fulfillable units. The remaining demand was not offered.`, 'warning');
      } else {
        onNotify?.('Digital Twin completed. All displayed paths passed inventory and policy checks.');
      }
    } catch (error) {
      onNotify?.(error.message || 'Digital Twin simulation failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="content-stack">
      <section className="panel twin-controls">
        <div className="strategy-bar">
          <div>
            <div className="eyebrow">STEP 02 · DIGITAL TWIN</div>
            <div className="control-explainer"><CircleHelp size={14} /> Acceptance values are heuristic estimates, not calibrated probabilities.</div>
          </div>
          <span className="twin-planning-label">PLANNING ONLY · DOES NOT RESERVE STOCK</span>
        </div>
        {soldOutNote && <div className="twin-linked-session warning"><span className="status-dot"/><div><strong>Carried product is sold out</strong><small>{soldOutNote}</small></div></div>}
        {initialContext?.negotiation_id && <div className="twin-linked-session"><span className="status-dot"/><div><strong>Scenario carried forward from negotiation</strong><small>{initialContext.buyer_name || 'Buyer agent'} · {initialContext.product_name || 'Selected product'} · {initialContext.quantity || 1} units</small></div><span>SESSION {String(initialContext.negotiation_id).slice(0, 8)}</span></div>}

        {loadingProducts ? (
          <div className="twin-state-message">Loading your merchant catalogue…</div>
        ) : loadError ? (
          <div className="twin-state-message error"><p>{loadError}</p><button className="outline-button" onClick={loadProducts}>Retry catalogue load</button></div>
        ) : products.length === 0 ? (
          <div className="twin-state-message">
            <strong>Your catalogue is empty</strong>
            <p>The public starter catalogue is provisioned automatically. Open Dataset &amp; Sources to inspect its sync status, or add a merchant product in Store &amp; Policies.</p>
          </div>
        ) : (
          <>
            <div className="twin-form-grid">
              <label className="field product-field">
                <span>Product</span>
                <select value={form.product_id} onChange={(event) => updateProduct(event.target.value)}>
                  {products.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} · {Number(item.stock) > 0 ? `${item.stock} in stock` : 'Out of stock'}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Requested quantity</span>
                <input type="number" min="1" max="10000" step="1" value={form.quantity}
                  onChange={(event) => setForm((current) => ({ ...current, quantity: event.target.value }))} />
                <small className="field-hint">Current stock: {product?.stock ?? 0}. You can enter higher demand to model the shortfall.</small>
              </label>
              <label className="field">
                <span>Buyer budget / unit</span>
                <input type="number" min="0" step="0.01" value={form.buyer_budget}
                  onChange={(event) => setForm((current) => ({ ...current, buyer_budget: event.target.value }))} />
              </label>
              <label className="field">
                <span>Latest buyer offer / unit</span>
                <input type="number" min="0" step="0.01" value={form.buyer_offer}
                  onChange={(event) => setForm((current) => ({ ...current, buyer_offer: event.target.value }))} />
              </label>
              <label className="field">
                <span>Buyer behaviour</span>
                <select value={form.buyer_persona} onChange={(event) => setForm((current) => ({ ...current, buyer_persona: event.target.value }))}>
                  {PERSONAS.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                </select>
              </label>
            </div>
            <div className="twin-controls-footer">
              <div className="anchor-inputs">
                <span>Buyer opening anchors (₹)</span>
                {form.opening_anchors.map((anchor, index) => (
                  <input aria-label={`Opening anchor ${index + 1}`} key={index} type="number" min="1" step="1"
                    value={anchor} onChange={(event) => setForm((current) => ({
                      ...current,
                      opening_anchors: current.opening_anchors.map((value, position) => position === index ? event.target.value : value),
                    }))} />
                ))}
              </div>
              <button className="primary-button" onClick={run} disabled={loading || !product}>
                 {loading ? 'Simulating…' : 'Run counterfactual simulation'}
              </button>
            </div>
          </>
        )}
      </section>

      {result && (
        <>
          <InventoryNotice inventory={result.inventory} />
          <GuidedFutures result={result} product={product} onToast={(m) => onNotify?.(m)} />
          <section className="recommendation-banner">
            <div className="recommendation-icon"></div>
            <div className="recommendation-copy">
              <span className="eyebrow">RISK AWARE RECOMMENDATION · POLICY FILTERED</span>
              <h2>{(result.recommendation?.action || 'walk_away').replaceAll('_', ' ')}</h2>
              <p>{result.recommendation?.reason || result.method}</p>
            </div>
            <div className="recommendation-metric"><small>EXPECTED PROFIT ESTIMATE</small><strong>{formatINR(result.recommendation?.expected_profit_estimate)}</strong></div>
            <div className="recommendation-metric"><small>ACCEPTANCE ESTIMATE</small><strong>{Math.round((result.recommendation?.acceptance_estimate || 0) * 100)}%</strong></div>
            <span className={`valid-pill ${result.inventory?.fulfillable_quantity ? '' : 'blocked'}`}>
              {result.inventory?.fulfillable_quantity ? <><ShieldCheck size={13} /> Valid for {result.inventory.fulfillable_quantity} units</> : <><X size={13} /> No executable stock</>}
            </span>
          </section>
          <div className="twin-main-grid">
            <section className="panel future-panel">
              <div className="panel-heading">
                <div><div className="eyebrow">MULTI-FUTURE SIMULATOR</div><h2>Counterfactual decision graph</h2><p>Every shown price is calculated only for the fulfillable quantity.</p></div>
                <span className="soft-badge">{result.paths?.length || 0} futures modelled</span>
              </div>
              <TwinGraph result={result} activePath={activePath} onSelect={setActivePath} />
              {result.paths?.length ? (
                <>
                  <div className="future-branches">
                    {result.paths.map((path, index) => (
                      <button key={path.id} onClick={() => setActivePath(path.id)} className={`future-card ${activePath === path.id ? 'selected' : ''} ${!path.policy_valid ? 'blocked' : ''}`}>
                        <span className="future-rank">{index === 0 ? 'RECOMMENDED' : `RANK ${index + 1}`}</span>
                        <strong>{path.action.replaceAll('_', ' ')}</strong>
                        <b>{formatINR(path.unit_price)} <small>/ unit</small></b>
                        <div className="future-card-stats"><span>{Math.round(path.acceptance_estimate * 100)}% est. accept</span><span>{formatINR(path.expected_profit)} EV</span></div>
                        <em className={path.policy_valid ? 'path-valid' : 'path-blocked'}>{path.policy_valid ? <><Check size={11} /> Inventory + policy valid</> : <><X size={11} /> Blocked</>}</em>
                      </button>
                    ))}
                  </div>
                  {chosen && (
                    <div className="selected-path-detail">
                      <div><span className="eyebrow">SELECTED COUNTERFACTUAL · {result.inventory?.fulfillable_quantity} UNITS</span><strong>{chosen.action.replaceAll('_', ' ')}</strong><p>{chosen.rationale}</p></div>
                      <div className="selected-path-stats">
                        <div className="path-ring-card"><AcceptRing value={chosen.acceptance_estimate} large /><small>Est. acceptance</small></div>
                        <div><small>Offer / unit</small><strong>{formatINR(chosen.unit_price)}</strong></div>
                        <div><small>Potential profit</small><strong>{formatINR(chosen.gross_profit)}</strong></div>
                        <div><small>Expected profit</small><strong>{formatINR(chosen.expected_profit)}</strong></div>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="twin-no-paths"><ShieldAlert size={20} /><div><strong>No executable price path</strong><p>There is no stock available for immediate fulfilment. The simulator will not invent inventory or display an offer that cannot be delivered.</p></div></div>
              )}
            </section>

            <section className="panel anchor-panel">
              <div className="panel-heading"><div><div className="eyebrow">ANTI ANCHORING INTELLIGENCE</div><h2>Opening anchor replay</h2><p>Compare buyer starts without changing store economics.</p></div><Target size={19} className="muted-icon" /></div>
              <div className="anchor-chart">
                {result.anchor_sensitivity?.map((anchor, index) => (
                  <div className="anchor-row" key={index}>
                    <span>{formatINR(anchor.buyer_anchor)}</span>
                    <div className="anchor-track"><i style={{ width: `${Math.min(100, (anchor.buyer_anchor / Math.max(product?.unit_price || 1, 1)) * 100)}%` }} /></div>
                    <div className="anchor-result"><b>Floor {formatINR(anchor.seller_reservation_floor)}</b><small>{anchor.recommended_action?.replaceAll('_', ' ')}{anchor.recommended_unit_price != null ? ` · ${formatINR(anchor.recommended_unit_price)}` : ''}</small></div>
                  </div>
                ))}
              </div>
              <div className="invariance-callout"><ShieldCheck size={17} /><div><strong>Reservation floor invariant</strong><p>Anchor effect on floor: ₹0. The minimum acceptable price comes from verified store cost and policy, never from the buyer's opening number.</p></div></div>
              <div className="panel-subheading">Value aware bundle options</div>
              {result.bundle_options?.length ? result.bundle_options.slice(0, 3).map((bundle) => (
                <div className="bundle-row" key={bundle.id}><div><strong>{bundle.name}</strong><small>{bundle.lines.length} verified lines · {result.inventory?.fulfillable_quantity} units each</small></div><div><b>{formatINR(bundle.bundle_total)}</b><span>{formatINR(bundle.gross_profit)} profit</span></div></div>
              )) : <div className="empty-inline">No compatible add-ons with sufficient stock and valid category policy for this quantity.</div>}
            </section>
          </div>
        </>
      )}

      {!result && !loadingProducts && !loadError && products.length > 0 && (
        <section className="panel twin-empty"><div className="empty-illustration"><GitBranch size={28} /></div><h2>Model possible negotiation futures</h2><p>Run a planning scenario to compare policy safe price paths, buyer anchors and compatible bundles. Requests above current stock are supported: the Twin will show the fulfilable quantity and shortfall instead of failing.</p><div className="empty-feature-row"><span><Check size={13} /> Inventory aware futures</span><span><Check size={13} /> Anchor invariance</span><span><Check size={13} /> Bundle candidates</span></div></section>
      )}
      {result && <section className="flow-next-panel panel"><div className="flow-next-copy"><div className="eyebrow">STEP 03 · NEXT EXPERIMENT</div><h2>Now test whether the buyer's first number moves your decision.</h2><p>Carry the same product and buyer scenario into a controlled anti anchoring replay.</p></div><button className="primary-button" onClick={() => onNextStep?.({
        ...(initialContext || {}),
        product_id: product?.id,
        product_name: product?.name,
        quantity: result.inventory?.requested_quantity || Number(form.quantity),
        buyer_budget: form.buyer_budget,
        buyer_offer: form.buyer_offer,
        buyer_persona: form.buyer_persona,
        opening_anchors: form.opening_anchors.map(Number),
        twin_completed: true,
      })}><Target size={16}/> Continue to Anti Anchoring <ArrowRight size={15}/></button></section>}
      <div className="data-footnote"><CircleHelp size={14} /> The Digital Twin is a planning simulator. It does not reserve stock or authorise a sale; only the live negotiation policy gate can approve an executable offer.</div>
    </div>
  );
}
