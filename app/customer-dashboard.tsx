'use client';
import BrandMark from './brand-mark';

import Link from './transition-link';
import { useEffect, useState } from 'react';
import { ArrowDownUp, ArrowRight, MapPin, Package, Search, ShoppingBag, Store } from 'lucide-react';
import { categories } from '@/lib/inventory';
import StoreDirectory from './store-directory';
import StoreVoiceButton from './store-voice-button';
import WorkspaceMotion from './workspace-motion';
import './customer.css';

type ProductResult = {
  id: string;
  name: string;
  category: string;
  brand: string;
  price: number | null;
  offer: string;
  availability: 'in-stock' | 'low-stock' | 'out-of-stock' | 'unknown';
  store: string;
  store_id: string;
  agent_id: string | null;
  retailer: string;
  city: string;
};

type CatalogResponse = { products: ProductResult[]; limit: number; hasMore: boolean; webCallsEnabled?: boolean; error?: string };
type SearchResult = { key: string; products: ProductResult[]; hasMore: boolean; webCallsEnabled?: boolean; error?: string };

const money = (value: number | null) => value === null
  ? 'Price on request'
  : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);

const availabilityLabel = (value: ProductResult['availability']) => value === 'in-stock'
  ? 'In stock'
  : value === 'low-stock'
    ? 'Limited stock'
    : value === 'out-of-stock'
      ? 'Currently out of stock'
      : 'Stock not updated';

export default function CustomerDashboard() {
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState<'available' | 'price'>('available');
  const [search, setSearch] = useState({ query: '', city: '', category: 'All' });
  const [result, setResult] = useState<SearchResult | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setSearch({ query: query.trim(), city: city.trim(), category }), 220);
    return () => clearTimeout(timer);
  }, [query, city, category]);

  const params = new URLSearchParams();
  if (search.query) params.set('q', search.query);
  if (search.city) params.set('city', search.city);
  if (search.category !== 'All') params.set('category', search.category);
  const requestKey = params.toString();

  useEffect(() => {
    const controller = new AbortController();
    let loadingRequest=false;
    const refresh = () => { if(loadingRequest || document.hidden)return; loadingRequest=true; void fetch('/api/catalog?' + requestKey, { signal: controller.signal })
      .then(async response => {
        const data = await response.json() as CatalogResponse;
        if (!response.ok) throw new Error(data.error || 'Could not search store inventory.');
        return data;
      })
      .then(data => {
        if (!controller.signal.aborted) setResult({ key: requestKey, products: data.products, hasMore: data.hasMore, webCallsEnabled: data.webCallsEnabled });
      })
      .catch(caught => {
        if (!controller.signal.aborted) {
          setResult({ key: requestKey, products: [], hasMore: false, error: (caught as Error).message || 'Could not search store inventory.' });
        }
      }).finally(()=>{loadingRequest=false;}); };
    refresh();
    const timer=setInterval(refresh,15000);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',refresh);};
  }, [requestKey]);

  const resultIsCurrent = result?.key === requestKey;
  const loading = !resultIsCurrent;
  const products = resultIsCurrent ? result.products : [];
  const error = resultIsCurrent ? result.error || '' : '';
  const hasMore = resultIsCurrent && result.hasMore;
  const shown = sort === 'price'
    ? [...products].sort((a, b) => a.price === null ? 1 : b.price === null ? -1 : a.price - b.price)
    : products;
  const hasSearch = !!(search.query || search.city || search.category !== 'All');

  return <main className="customer-page"><WorkspaceMotion/>
    <header className="customer-header">
      <Link className="customer-brand" href="/" aria-label="Cartlyst home"><BrandMark/>cartlyst<span>.</span></Link>
      <nav aria-label="Customer navigation"><Link className="customer-history-link" href="/customer/history">My conversations</Link><Link href="/for-customers">For customers</Link><Link className="customer-retailer-link" href="/workspace">For retailers<ArrowRight size={14} /></Link></nav>
    </header>
    <section className="customer-hero">
      <div className="customer-hero-copy"><div className="customer-eyebrow"><span />REAL PRODUCTS · REAL STORES</div><h1>Find it close<br />to <em>home.</em></h1><p>Search products listed by local retailers. Compare listed prices, offers and stock status before you visit.</p></div>
      <div className="customer-hero-mark" aria-hidden="true"><span>LOCAL</span><Store size={36} /><i /><i /><i /></div>
    </section>
    <section className="customer-search-panel" aria-label="Search store inventory">
      <label className="customer-search-main"><Search size={19} /><input aria-label="Search products" value={query} onChange={event => setQuery(event.target.value)} maxLength={100} placeholder="Search phones, laptops, appliances…" /></label>
      <label className="customer-location"><MapPin size={17} /><input aria-label="Filter by city" value={city} onChange={event => setCity(event.target.value)} maxLength={80} placeholder="City" /></label>
      <label className="customer-category"><span>Category</span><select aria-label="Filter by category" value={category} onChange={event => setCategory(event.target.value)}><option value="All">All products</option>{categories.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
      <button className="customer-clear" onClick={() => { setQuery(''); setCity(''); setCategory('All'); }}>Clear</button>
    </section>
    <StoreDirectory />
    <section className="customer-results">
      <div className="customer-results-heading"><div><span className="customer-eyebrow">THE STORE SHELF</span><h2>{hasSearch ? 'Matching products' : 'Browse store inventory'}</h2><p>{loading ? 'Checking current store listings…' : error ? 'Search could not be completed' : products.length ? `${products.length}${hasMore ? '+' : ''} product listings from real retailer inventory` : 'No matching store listings yet'}</p></div>
        <button className="customer-sort" aria-label={'Sort results by ' + (sort === 'available' ? 'price' : 'availability')} onClick={() => setSort(value => value === 'available' ? 'price' : 'available')}><ArrowDownUp size={15} />{sort === 'available' ? 'Availability' : 'Price: low to high'}</button>
      </div>
      {error
        ? <div className="customer-empty"><Package size={28} /><strong>Search is temporarily unavailable</strong><span>{error}</span></div>
        : loading
          ? <div className="customer-skeleton-grid">{[0, 1, 2].map(i => <div className="customer-skeleton" key={i}><i /><b /><span /><span /></div>)}</div>
          : !shown.length
            ? <div className="customer-empty"><Package size={28} /><strong>{hasSearch ? 'No products found' : 'Fresh inventory is on its way'}</strong><span>{hasSearch ? 'Try another product name or broaden your city and category filters.' : 'Retailers are preparing their catalogs. You can still explore stores and talk to their agents above.'}</span></div>
            : <div className="customer-product-grid">{shown.map(product => <article className="customer-product-card" key={product.id}>
              <div className="customer-product-mark"><Package size={23} /><span>{product.category}</span></div>
              <div className="customer-product-content"><div className="customer-product-store"><Store size={13} /><span>{product.store}</span><i>·</i><span>{product.retailer}</span></div><h3>{product.name}</h3>{product.brand && <span className="customer-brand-line">{product.brand}</span>}<div className="customer-product-price">{money(product.price)}</div>{product.offer && <p className="customer-offer">{product.offer}</p>}
                <div className="customer-product-footer"><span className={'customer-stock ' + product.availability}><i />{availabilityLabel(product.availability)}</span><span className="customer-city"><MapPin size={13} />{product.city}</span></div>
              </div>
            <StoreVoiceButton storeId={product.store_id} storeName={product.store} enabled={!!result?.webCallsEnabled&&!!product.agent_id}/></article>)}</div>}
      {hasMore && <p className="customer-result-note">Showing the first {products.length} matches. Add a product name or city to narrow your search.</p>}
      <p className="customer-data-note">Listings reflect information retailers have uploaded. Stock and offers can change; confirm with the store before travelling.</p>
    </section>
    <footer className="customer-footer"><Link href="/"><BrandMark/>Cartlyst<span>.</span></Link><span>Find products where you shop.</span><Link href="/workspace">List a store <ArrowRight size={13} /></Link></footer>
  </main>;
}
