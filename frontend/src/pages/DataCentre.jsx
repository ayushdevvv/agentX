import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine, BadgeCheck, Boxes, Database, FileJson, FileSpreadsheet,
  Filter, Package, RefreshCw, Search, ShieldCheck, Upload, Layers3,
} from 'lucide-react';
import { api, formatINR } from '../api';

function downloadFile(name, body, type) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

function toCsv(rows) {
  const columns = ['sku', 'name', 'category', 'brand', 'price', 'cost', 'stock'];
  const escape = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
  return [columns.join(','), ...rows.map((row) => columns.map((key) => escape(row[key])).join(','))].join('\n');
}

export default function DataCentre({ onNotify }) {
  const [dataset, setDataset] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');
  const [tab, setTab] = useState('products');
  const [uploading, setUploading] = useState(false);
  const [overwrite, setOverwrite] = useState(false);
  const fileRef = useRef(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await api.get('/dataset');
      setDataset(result);
    } catch (err) {
      setError(err.message || 'Could not load the source dataset.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const products = dataset?.products || [];
  const categories = dataset?.categories || [];
  const filteredProducts = useMemo(() => products.filter((item) => {
    const matchesSearch = !search || `${item.sku} ${item.name} ${item.category} ${item.brand}`.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = category === 'all' || item.category === category;
    const matchesStock = stockFilter === 'all' || (stockFilter === 'available' ? item.stock > 0 : item.stock <= 0);
    return matchesSearch && matchesCategory && matchesStock;
  }), [products, search, category, stockFilter]);

  const uploadCsv = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      if (file.size > 2_000_000) throw new Error('CSV must be smaller than 2 MB.');
      const result = await api.uploadCsv(`/store/import-csv?overwrite=${overwrite}`, await file.text());
      await load();
      onNotify?.(`Merchant catalogue updated: ${result.products_added} added, ${result.products_updated} updated, ${result.products_unchanged} unchanged.`);
    } catch (err) {
      onNotify?.(err.message || 'CSV upload failed.', 'error');
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const workspace = dataset?.workspace || {};
  const isSynced = workspace.seeded;

  return (
    <div className="content-stack data-centre-page">
      {loading ? (
        <section className="panel data-loading"><span className="loader-dot"/><div><strong>Reading dataset and workspace records</strong><p>Loading the supplied public catalogue, policy file and your workspace sync status.</p></div></section>
      ) : error ? (
        <section className="panel data-error"><Database size={22}/><div><strong>Dataset could not be loaded</strong><p>{error}</p><button className="outline-button" onClick={load}><RefreshCw size={14}/> Retry</button></div></section>
      ) : (
        <>
          <section className="data-source-hero panel">
            <div className="data-source-mark"><Database size={24}/></div>
            <div className="data-source-copy">
              <div className="eyebrow">DATASET & SOURCES</div>
              <h2>One shared source of truth for every experiment.</h2>
              <p>{dataset.source}. The public dataset is provisioned automatically in each merchant workspace; you do not need to import it manually.</p>
              <div className="data-source-pills"><span><BadgeCheck size={13}/> Public starter data</span><span><ShieldCheck size={13}/> Merchant edits preserved</span><span><Layers3 size={13}/> Hidden evaluation data excluded</span></div>
            </div>
            <div className={`data-sync-card ${isSynced ? 'ready' : 'pending'}`}>
              <span className="sync-indicator"/>
              <strong>{isSynced ? 'Workspace synced' : 'Workspace sync pending'}</strong>
              <small>{workspace.official_products_synced || 0} / {dataset.product_count} public products available</small>
              <button className="text-button" onClick={load}><RefreshCw size={13}/> Refresh status</button>
            </div>
          </section>

          <div className="data-stat-grid">
            <article className="data-stat-card"><span className="data-stat-icon violet"><Package size={18}/></span><small>PUBLIC PRODUCTS</small><strong>{dataset.product_count}</strong><em>Rows in store.csv</em></article>
            <article className="data-stat-card"><span className="data-stat-icon green"><Boxes size={18}/></span><small>IN STOCK</small><strong>{dataset.in_stock_count}</strong><em>Currently sellable SKUs</em></article>
            <article className="data-stat-card"><span className="data-stat-icon amber"><Filter size={18}/></span><small>CATEGORIES</small><strong>{categories.length}</strong><em>Category level margin rules</em></article>
            <article className="data-stat-card"><span className="data-stat-icon blue"><Database size={18}/></span><small>WORKSPACE RECORDS</small><strong>{workspace.products || 0}</strong><em>{workspace.custom_products || 0} additional merchant SKUs</em></article>
          </div>

          <section className="panel data-file-panel">
            <div className="data-section-heading"><div><div className="eyebrow">SOURCE FILES</div><h2>What powers NEGOTRIX</h2><p>The included public starter files are available in the running application.</p></div><div className="data-download-actions"><button className="outline-button" onClick={() => downloadFile('techfest-store.csv', toCsv(products), 'text/csv')}><FileSpreadsheet size={15}/> Download store.csv</button><button className="outline-button" onClick={() => downloadFile('techfest-policy.json', JSON.stringify(dataset.policies, null, 2), 'application/json')}><FileJson size={15}/> Download policy.json</button></div></div>
            <div className="source-file-grid">{dataset.source_files.map((file) => <article className="source-file-card" key={file.name}><span className="source-file-icon">{file.name.endsWith('.json') ? <FileJson size={17}/> : file.name.endsWith('.csv') ? <FileSpreadsheet size={17}/> : <Layers3 size={17}/>}</span><div><strong>{file.name}</strong><p>{file.purpose}</p></div><BadgeCheck size={16} className="source-file-check"/></article>)}</div>
          </section>

          <section className="panel data-browser-panel">
            <div className="data-section-heading"><div><div className="eyebrow">DATA EXPLORER</div><h2>Inspect the competition dataset</h2><p>Search products, validate stock, and inspect the category rules used by the seller.</p></div></div>
            <div className="data-tabs"><button className={tab === 'products' ? 'active' : ''} onClick={() => setTab('products')}><Package size={15}/> Products <span>{products.length}</span></button><button className={tab === 'policies' ? 'active' : ''} onClick={() => setTab('policies')}><ShieldCheck size={15}/> Policies <span>{categories.length}</span></button><button className={tab === 'workspace' ? 'active' : ''} onClick={() => setTab('workspace')}><Database size={15}/> Workspace data</button></div>
            {tab === 'products' && <>
              <div className="data-filter-row"><label className="data-search"><Search size={16}/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search SKU, product, brand or category"/></label><select value={category} onChange={(e) => setCategory(e.target.value)}><option value="all">All categories</option>{categories.map((item) => <option value={item.category} key={item.category}>{item.category}</option>)}</select><select value={stockFilter} onChange={(e) => setStockFilter(e.target.value)}><option value="all">All stock states</option><option value="available">In stock</option><option value="out">Out of stock</option></select></div>
              <div className="data-product-table"><div className="data-product-head"><span>SKU / PRODUCT</span><span>CATEGORY</span><span>LIST PRICE</span><span>UNIT COST</span><span>STOCK</span></div>{filteredProducts.map((item) => <div className="data-product-row" key={item.sku}><div><strong>{item.name}</strong><small>{item.sku} · {item.brand || '—'}</small></div><span>{item.category}</span><strong>{formatINR(item.price)}</strong><span>{formatINR(item.cost)}</span><span className={item.stock > 0 ? 'stock-good' : 'stock-empty'}>{item.stock > 0 ? `${item.stock} units` : 'Out of stock'}</span></div>)}{!filteredProducts.length && <div className="data-no-results">No products match this filter.</div>}</div>
              <div className="data-table-footer"><span>Showing {filteredProducts.length} of {products.length} public rows</span><button className="text-button" onClick={() => { setSearch(''); setCategory('all'); setStockFilter('all'); }}>Clear filters</button></div>
            </>}
            {tab === 'policies' && <div className="data-policy-grid">{categories.map((item) => <article className="data-policy-card" key={item.category}><div className="data-policy-head"><span>{item.category}</span><BadgeCheck size={16}/></div><div className="data-policy-metrics"><div><small>MINIMUM MARGIN</small><strong>{item.minimum_margin_pct}%</strong></div><div><small>MAX DISCOUNT</small><strong>{item.maximum_discount_pct}%</strong></div><div><small>PRODUCTS</small><strong>{item.products}</strong></div></div><div className="data-policy-stock"><span>{item.in_stock} in stock</span><span>{item.out_of_stock} unavailable</span></div></article>)}</div>}
            {tab === 'workspace' && <div className="workspace-data-panel"><div><span className="workspace-data-icon"><Database size={21}/></span><small>YOUR MERCHANT CATALOGUE</small><strong>{workspace.products || 0} products</strong><p>{workspace.official_products_synced || 0} of {dataset.product_count} public starter SKUs are available. {workspace.custom_products || 0} custom SKUs are stored alongside the public dataset.</p></div><div className="workspace-data-actions"><input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={uploadCsv}/><label className="checkbox-inline data-overwrite-toggle"><input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)}/> Update matching merchant SKUs</label><button className="primary-button" onClick={() => fileRef.current?.click()} disabled={uploading}><Upload size={15}/>{uploading ? 'Uploading…' : 'Add merchant CSV'}</button><small>CSV upload is additive by default. Existing SKU values change only when the update option is enabled.</small></div></div>}
          </section>

          <div className="data-footnote"><ShieldCheck size={14}/> This view contains the public starter dataset only. It does not expose or claim access to the hidden evaluation set used by Techfest.</div>
        </>
      )}
    </div>
  );
}
