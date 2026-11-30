import React, { useEffect, useMemo, useState } from 'react';
import { CircleHelp, Filter, Package, Plus, Save, ShieldCheck, Store } from 'lucide-react';
import { api, formatINR } from '../api';

const emptyProduct = { sku: '', name: '', category: '', description: '', unit_price: '', unit_cost: '', stock: 10, tags: '' };

export default function StorePolicies({ onNotify }) {
  const [products, setProducts] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [policyDraft, setPolicyDraft] = useState(null);
  const [adding, setAdding] = useState(false);
  const [newProduct, setNewProduct] = useState(emptyProduct);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const load = async () => {
    const [productRows, policyRows] = await Promise.all([api.get('/products?include_inactive=true'), api.get('/policies')]);
    setProducts(productRows);
    setPolicies(policyRows);
    if (!selectedCategory && policyRows.length) {
      setSelectedCategory(policyRows[0].category);
      setPolicyDraft({ ...policyRows[0] });
    } else {
      const chosen = policyRows.find((item) => item.category === selectedCategory);
      if (chosen) setPolicyDraft({ ...chosen });
    }
  };

  useEffect(() => { load().catch((error) => onNotify(error.message, 'error')); }, []);

  const visibleProducts = useMemo(() => products.filter((product) => (
    (statusFilter === 'all' || (statusFilter === 'active' ? product.active : !product.active))
    && (!search || `${product.sku} ${product.name} ${product.category}`.toLowerCase().includes(search.toLowerCase()))
  )), [products, statusFilter, search]);

  const chooseCategory = (category) => {
    setSelectedCategory(category);
    const found = policies.find((item) => item.category === category);
    setPolicyDraft(found ? { ...found } : null);
  };

  const savePolicy = async () => {
    if (!selectedCategory || !policyDraft) return;
    setLoading(true);
    try {
      await api.put(`/policies/${encodeURIComponent(selectedCategory)}`, {
        min_gross_margin_pct: Number(policyDraft.min_gross_margin_pct),
        max_discount_pct: Number(policyDraft.max_discount_pct),
        max_quantity_per_order: Number(policyDraft.max_quantity_per_order),
      });
      await load();
      onNotify(`Policy saved for ${selectedCategory}.`);
    } catch (error) {
      onNotify(error.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const addProduct = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      await api.post('/products', {
        ...newProduct,
        unit_price: Number(newProduct.unit_price),
        unit_cost: Number(newProduct.unit_cost),
        stock: Number(newProduct.stock),
        tags: newProduct.tags.split(',').map((item) => item.trim()).filter(Boolean),
      });
      setAdding(false);
      setNewProduct(emptyProduct);
      await load();
      onNotify('Product added to the merchant catalogue.');
    } catch (error) {
      onNotify(error.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const toggleActive = async (product) => {
    try {
      await api.patch(`/products/${product.id}`, { active: !product.active });
      await load();
      onNotify(`${product.name} ${product.active ? 'archived' : 'activated'}.`);
    } catch (error) {
      onNotify(error.message, 'error');
    }
  };

  return (
    <div className="content-stack store-page">
      <section className="store-hero panel">
        <div className="store-hero-mark"><Store size={23}/></div>
        <div><div className="eyebrow">MERCHANT SOURCE OF TRUTH</div><h2>Store economics, under your control.</h2><p>Products, costs, stock and category-level policies are the authority behind every offer NEGOTRIX can make.</p></div>
        <div className="store-hero-count"><strong>{products.length}</strong><span>PRODUCTS IN WORKSPACE</span></div>
      </section>

      <div className="store-layout">
        <section className="panel policy-editor">
          <div className="panel-heading"><div><div className="eyebrow">CATEGORY POLICY</div><h2>Negotiation boundaries</h2><p>These limits are enforced before offers are sent.</p></div><ShieldCheck size={20} className="muted-icon"/></div>
          <label className="field"><span>Product category</span><select value={selectedCategory} onChange={(event) => chooseCategory(event.target.value)}>{policies.map((policy) => <option key={policy.category} value={policy.category}>{policy.category}</option>)}</select></label>
          {policyDraft ? <>
            <div className="policy-control"><div><span>Minimum gross margin</span><strong>{Number(policyDraft.min_gross_margin_pct).toFixed(1)}%</strong></div><input type="range" min="0" max="80" step="0.5" value={policyDraft.min_gross_margin_pct} onChange={(event) => setPolicyDraft({ ...policyDraft, min_gross_margin_pct: Number(event.target.value) })}/><small>Required gross margin: (selling price − unit cost) ÷ selling price.</small></div>
            <div className="policy-control"><div><span>Maximum discount</span><strong>{Number(policyDraft.max_discount_pct).toFixed(1)}%</strong></div><input type="range" min="0" max="60" step="0.5" value={policyDraft.max_discount_pct} onChange={(event) => setPolicyDraft({ ...policyDraft, max_discount_pct: Number(event.target.value) })}/><small>Discount is measured against the authoritative list price.</small></div>
            <div className="policy-control"><div><span>Maximum quantity per order</span><strong>{policyDraft.max_quantity_per_order}</strong></div><input type="number" min="1" max="10000" value={policyDraft.max_quantity_per_order} onChange={(event) => setPolicyDraft({ ...policyDraft, max_quantity_per_order: Number(event.target.value) })}/></div>
            <div className="policy-warning"><CircleHelp size={15}/> The stricter of the margin floor and maximum-discount floor governs the final price.</div>
            <button className="primary-button full" onClick={savePolicy} disabled={loading}><Save size={15}/>{loading ? 'Saving…' : 'Save category policy'}</button>
          </> : <div className="empty-inline">The workspace policy set is being prepared.</div>}
        </section>

        <section className="panel catalogue-panel">
          <div className="panel-heading"><div><div className="eyebrow">PRODUCT CATALOGUE</div><h2>{products.length} merchant products</h2><p>The supplied public dataset is available automatically; manage your store-specific records here.</p></div><button className="primary-button" onClick={() => setAdding((value) => !value)}><Plus size={15}/> Add product</button></div>
          <div className="catalogue-toolbar"><label className="catalogue-search"><Package size={16}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search product, SKU or category"/></label><label className="catalogue-filter"><Filter size={15}/><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">All products</option><option value="active">Active only</option><option value="archived">Archived only</option></select></label></div>
          {adding && <form className="add-product-form" onSubmit={addProduct}><div className="form-grid-2">
            <label className="field"><span>SKU</span><input required maxLength="40" value={newProduct.sku} onChange={(event) => setNewProduct({ ...newProduct, sku: event.target.value })}/></label>
            <label className="field"><span>Product name</span><input required value={newProduct.name} onChange={(event) => setNewProduct({ ...newProduct, name: event.target.value })}/></label>
            <label className="field"><span>Category</span><input required value={newProduct.category} onChange={(event) => setNewProduct({ ...newProduct, category: event.target.value })}/></label>
            <label className="field"><span>Brand / tags (comma separated)</span><input value={newProduct.tags} onChange={(event) => setNewProduct({ ...newProduct, tags: event.target.value })}/></label>
            <label className="field"><span>List price / unit (₹)</span><input required type="number" min="1" step="0.01" value={newProduct.unit_price} onChange={(event) => setNewProduct({ ...newProduct, unit_price: event.target.value })}/></label>
            <label className="field"><span>Unit cost (₹)</span><input required type="number" min="1" step="0.01" value={newProduct.unit_cost} onChange={(event) => setNewProduct({ ...newProduct, unit_cost: event.target.value })}/></label>
            <label className="field"><span>Available stock</span><input required type="number" min="0" value={newProduct.stock} onChange={(event) => setNewProduct({ ...newProduct, stock: event.target.value })}/></label>
            <label className="field"><span>Description</span><input value={newProduct.description} onChange={(event) => setNewProduct({ ...newProduct, description: event.target.value })}/></label>
          </div><div className="form-actions"><button type="button" className="outline-button" onClick={() => setAdding(false)}>Cancel</button><button type="submit" className="primary-button" disabled={loading}><Save size={14}/> Save product</button></div></form>}
          <div className="catalogue-table"><div className="catalogue-head"><span>PRODUCT</span><span>LIST PRICE</span><span>UNIT COST</span><span>STOCK</span><span>STATUS</span></div>{visibleProducts.length ? visibleProducts.map((product) => <div className={`catalogue-row ${!product.active ? 'inactive' : ''}`} key={product.id}><div className="product-name-cell"><span className="product-thumb"><Package size={17}/></span><div><strong>{product.name}</strong><small>{product.sku} · {product.category}</small></div></div><strong>{formatINR(product.unit_price)}</strong><span>{formatINR(product.unit_cost)}</span><span>{product.stock}</span><button className={`catalogue-status ${product.active ? 'active' : 'inactive'}`} onClick={() => toggleActive(product)}>{product.active ? 'Active' : 'Archived'}</button></div>) : <div className="empty-inline">No products match this search and status filter.</div>}</div>
        </section>
      </div>
      <div className="data-footnote"><ShieldCheck size={14}/> The public starter dataset is provisioned automatically. Open Dataset &amp; Sources in the bottom navigation to inspect source rows, export the policy file or add a merchant CSV.</div>
    </div>
  );
}
