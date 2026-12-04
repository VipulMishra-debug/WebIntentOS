import React, { useEffect, useState } from 'react';
import { Package, Search, GitCompare, History, Plus, Check, Star } from 'lucide-react';
import apiClient from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import ProductComparisonResult from '../components/Dynamic/ProductComparisonResult.jsx';

export default function ProductsPage() {
  const { hasPermission } = useAuth();
  const [products, setProducts] = useState([]);
  const [comparisons, setComparisons] = useState([]);
  const [selectedIds, setSelectedIds] = useState(['P101', 'P102', 'P103']);
  const [activeTab, setActiveTab] = useState('catalog');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [sort, setSort] = useState('productId');
  const [comparisonOutput, setComparisonOutput] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newProduct, setNewProduct] = useState({
    productId: '',
    name: '',
    category: 'Laptops',
    brand: '',
    price: 1599,
    ram: '16 GB DDR5',
    ramGb: 16,
    processor: 'Intel Core Ultra 7',
    storage: '512 GB NVMe SSD',
    storageGb: 512,
    rating: 4.6,
    description: '',
  });

  const loadProducts = async () => {
    setLoading(true);
    try {
      const [prodRes, cmpRes] = await Promise.all([
        apiClient.get('/products', { params: { q: search, category, sort } }),
        apiClient.get('/products/comparisons'),
      ]);
      setProducts(prodRes.data.products || []);
      setComparisons(cmpRes.data.comparisons || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, [category, sort]);

  const toggleSelect = (productId) => {
    setSelectedIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : prev.length >= 6
        ? prev
        : [...prev, productId]
    );
  };

  const runComparison = async (save = false) => {
    setError('');
    try {
      const { data } = await apiClient.post('/products/compare', {
        productIds: selectedIds,
        criteria: ['price', 'ram', 'processor', 'storage', 'rating'],
        save,
      });
      setComparisonOutput(data);
      if (save) {
        const cmpRes = await apiClient.get('/products/comparisons');
        setComparisons(cmpRes.data.comparisons || []);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiClient.post('/products', {
        ...newProduct,
        price: Number(newProduct.price),
        ramGb: Number(newProduct.ramGb),
        storageGb: Number(newProduct.storageGb),
        rating: Number(newProduct.rating),
      });
      setShowAddForm(false);
      await loadProducts();
    } catch (err) {
      setError(err.message);
    }
  };

  const categories = ['ALL', 'Laptops', 'Workstations', 'Tablets', 'Monitors', 'Networking', 'Storage'];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Package className="w-5 h-5 text-intent-400" />
            Product Intelligence
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Search hardware inventory, compare technical specifications, and persist comparison benchmarks
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            className={activeTab === 'catalog' ? 'btn-primary' : 'btn-secondary'}
          >
            Catalog ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={activeTab === 'history' ? 'btn-primary' : 'btn-secondary'}
          >
            <History className="w-4 h-4" />
            Saved Comparisons ({comparisons.length})
          </button>
          {hasPermission('products:manage') && (
            <button
              type="button"
              onClick={() => setShowAddForm(!showAddForm)}
              className="btn-secondary border-intent-500/40 text-intent-300"
            >
              <Plus className="w-4 h-4" />
              Add SKU
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Admin Add Product Drawer */}
      {showAddForm && (
        <form onSubmit={handleCreateProduct} className="glass-panel p-5 grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            className="input-field"
            placeholder="Product ID (e.g. P117)"
            value={newProduct.productId}
            onChange={(e) => setNewProduct({ ...newProduct, productId: e.target.value })}
            required
          />
          <input
            className="input-field"
            placeholder="Product Name"
            value={newProduct.name}
            onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
            required
          />
          <input
            className="input-field"
            placeholder="Brand"
            value={newProduct.brand}
            onChange={(e) => setNewProduct({ ...newProduct, brand: e.target.value })}
            required
          />
          <input
            className="input-field"
            type="number"
            placeholder="Price USD"
            value={newProduct.price}
            onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })}
            required
          />
          <input
            className="input-field"
            placeholder="RAM (e.g. 32 GB DDR5)"
            value={newProduct.ram}
            onChange={(e) => setNewProduct({ ...newProduct, ram: e.target.value })}
            required
          />
          <input
            className="input-field"
            placeholder="Processor"
            value={newProduct.processor}
            onChange={(e) => setNewProduct({ ...newProduct, processor: e.target.value })}
            required
          />
          <input
            className="input-field md:col-span-2"
            placeholder="Description"
            value={newProduct.description}
            onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })}
            required
          />
          <button type="submit" className="btn-primary">Create Product</button>
        </form>
      )}

      {activeTab === 'catalog' ? (
        <>
          {/* Filter & Comparison Action Bar */}
          <div className="glass-panel p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  loadProducts();
                }}
                className="flex-1 min-w-[220px] flex gap-2"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search ID, name, brand, or CPU..."
                    className="input-field pl-9"
                  />
                </div>
                <button type="submit" className="btn-secondary">Search</button>
              </form>

              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="input-field w-auto"
              >
                <option value="productId">Sort: Product ID</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="benchmark">Highest Benchmark</option>
                <option value="rating">Top Rated</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/70">
              <div className="flex flex-wrap gap-1.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-3 py-1 rounded-full text-xs font-medium border transition ${
                      category === cat
                        ? 'bg-intent-600/25 border-intent-500/40 text-intent-200'
                        : 'bg-obsidian-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">
                  Selected ({selectedIds.length}):{' '}
                  <span className="font-mono text-intent-300">{selectedIds.join(', ')}</span>
                </span>
                <button
                  type="button"
                  disabled={selectedIds.length < 2 || !hasPermission('products:compare')}
                  onClick={() => runComparison(false)}
                  className="btn-secondary text-xs py-1.5"
                  title={!hasPermission('products:compare') ? 'Requires ANALYST or ADMIN role' : ''}
                >
                  <GitCompare className="w-3.5 h-3.5" />
                  Compare
                </button>
                <button
                  type="button"
                  disabled={selectedIds.length < 2 || !hasPermission('comparisons:write')}
                  onClick={() => runComparison(true)}
                  className="btn-primary text-xs py-1.5"
                  title={!hasPermission('comparisons:write') ? 'Requires ANALYST or ADMIN role' : ''}
                >
                  Compare & Save
                </button>
              </div>
            </div>
          </div>

          {comparisonOutput && <ProductComparisonResult payload={comparisonOutput} />}

          {/* Product Grid */}
          {loading ? (
            <div className="glass-panel p-8 text-center text-sm text-slate-400">Loading catalog...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {products.map((p) => {
                const isSelected = selectedIds.includes(p.productId);
                return (
                  <div
                    key={p.productId}
                    className={`glass-panel p-4 space-y-3 transition ${
                      isSelected ? 'border-intent-500/60 bg-intent-950/15' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-intent-400 font-semibold">
                            {p.productId}
                          </span>
                          <span className="text-[11px] px-2 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-800">
                            {p.category}
                          </span>
                        </div>
                        <h3 className="font-semibold text-white mt-1">{p.name}</h3>
                        <div className="text-xs text-slate-400">{p.brand}</div>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleSelect(p.productId)}
                        className={`w-7 h-7 rounded-lg border flex items-center justify-center transition ${
                          isSelected
                            ? 'bg-intent-600 border-intent-400 text-white'
                            : 'bg-obsidian-950 border-slate-700 text-slate-500 hover:text-white'
                        }`}
                        title="Select for comparison"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    </div>

                    <p className="text-xs text-slate-400 line-clamp-2">{p.description}</p>

                    <div className="grid grid-cols-2 gap-2 text-[11px] glass-surface p-2.5">
                      <div>
                        <span className="text-slate-500">RAM:</span>{' '}
                        <span className="text-slate-200">{p.ram}</span>
                      </div>
                      <div>
                        <span className="text-slate-500">Storage:</span>{' '}
                        <span className="text-slate-200">{p.storage}</span>
                      </div>
                      <div className="col-span-2 truncate">
                        <span className="text-slate-500">CPU:</span>{' '}
                        <span className="text-slate-200">{p.processor}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-lg font-bold font-mono text-emerald-300">
                        ${Number(p.price).toLocaleString()}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-amber-300 font-mono">
                        <Star className="w-3.5 h-3.5 fill-amber-300" />
                        {p.rating}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-4">
          {comparisons.length === 0 ? (
            <div className="glass-panel p-8 text-center text-sm text-slate-400">
              No saved comparisons yet. Select 2+ products and click &ldquo;Compare &amp; Save&rdquo;.
            </div>
          ) : (
            comparisons.map((cmp) => (
              <ProductComparisonResult key={cmp.comparisonId} payload={{ saved: true, comparison: cmp }} />
            ))
          )}
        </div>
      )}
    </div>
  );
}
