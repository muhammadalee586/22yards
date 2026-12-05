"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { Search, Plus, Minus, ShoppingCart, X, Eye, ArrowUpDown } from 'lucide-react';
import apiClient from '@/lib/apiClient';
import { Product } from '@/types';
import { useCartStore } from '@/store/useCartStore';
import { formatPKR, getMediaUrl } from '@/lib/format';
import { toast } from '@/store/useToastStore';
import TiltCard from '@/components/ui/TiltCard';
import { EmptyState, InlineErrorState, SkeletonBlock } from '@/components/ui/StatePrimitives';

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'name-asc';

function getStockBadge(product: Product) {
  if (!product.is_available || product.stock <= 0) {
    return {
      label: 'Out of Stock',
      className:
        'bg-[#FFE4E6] text-[#9F1239] border-[#FDA4AF] dark:bg-[#4C0519]/70 dark:text-[#FDA4AF] dark:border-[#9F1239]',
    };
  }
  if (product.stock <= 5) {
    return {
      label: `Low Stock · ${product.stock} left`,
      className:
        'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D] dark:bg-[#451A03]/75 dark:text-[#FBBF24] dark:border-[#B45309]',
    };
  }
  return {
    label: `In Stock · ${product.stock}`,
    className:
      'bg-[#D1FAE5] text-[#065F46] border-[#6EE7B7] dark:bg-[#064E3B]/70 dark:text-[#34D399] dark:border-[#047857]',
  };
}

export default function ShopPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [retryKey, setRetryKey] = useState(0);

  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [quickViewQty, setQuickViewQty] = useState(1);

  const { addItem, getTotalItems, openDrawer, hasHydrated: cartHydrated } = useCartStore();

  useEffect(() => {
    let ignore = false;
    const fetchProducts = async () => {
      try {
        setLoading(true);
        setFetchError('');
        const res = await apiClient.get('/products/');
        if (!ignore) {
          setProducts(res.data.results || res.data);
        }
      } catch (err) {
        if (!ignore) {
          console.error('Shop fetch error:', err);
          setFetchError('Unable to load pro cricket gear. Please try again.');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };
    fetchProducts();
    return () => {
      ignore = true;
    };
  }, [retryKey]);

  useEffect(() => {
    if (!quickViewProduct) return;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setQuickViewProduct(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [quickViewProduct]);

  const openQuickView = (product: Product) => {
    setQuickViewProduct(product);
    setQuickViewQty(1);
  };

  const filteredProducts = useMemo(() => {
    let result = [...products];
    if (searchQuery.trim()) {
      const query = searchQuery.trim().toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(query) ||
          p.description.toLowerCase().includes(query) ||
          p.category_name.toLowerCase().includes(query)
      );
    }
    if (category !== 'All') {
      result = result.filter((p) => p.category_name === category);
    }

    if (sortBy === 'price-asc') {
      result.sort((a, b) => (parseFloat(a.price) || 0) - (parseFloat(b.price) || 0));
    } else if (sortBy === 'price-desc') {
      result.sort((a, b) => (parseFloat(b.price) || 0) - (parseFloat(a.price) || 0));
    } else if (sortBy === 'name-asc') {
      result.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      result.sort((a, b) => Number(b.is_featured) - Number(a.is_featured));
    }

    return result;
  }, [searchQuery, category, sortBy, products]);

  const categories = ['All', ...new Set(products.map((p) => p.category_name))];
  const totalCartItems = cartHydrated ? getTotalItems() : 0;

  return (
    <div className="min-h-screen bg-studio-ground">
      {/* Unpinned Shop Hero Banner — scrolls upward naturally */}
      <header
        data-shop-hero="true"
        className="bg-studio-surface border-b border-studio-border"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 md:py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-turf-text">
                Locker Room Pro Shop
              </span>
              {!loading && !fetchError && (
                <span className="px-2 py-0.5 rounded-md bg-studio-muted border border-studio-border text-[11px] font-bold text-studio-secondary tabular-nums">
                  {filteredProducts.length} {filteredProducts.length === 1 ? 'item' : 'items'}
                </span>
              )}
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-studio-ink">
              Pro Gear Shop
            </h1>
            <p className="text-sm text-studio-secondary max-w-xl">
              Match-certified English willow bats, weighted seam balls, and impact protective gear.
            </p>
          </div>

          <button
            type="button"
            onClick={openDrawer}
            aria-label={`Open shopping cart (${totalCartItems} items)`}
            className="self-start sm:self-auto min-h-[44px] inline-flex items-center gap-2.5 px-4 py-2.5 bg-studio-muted border border-studio-border hover:border-studio-border-strong rounded-xl text-studio-ink transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-turf-lime focus-visible:outline-none shrink-0"
          >
            <ShoppingCart size={18} aria-hidden="true" />
            <span className="text-sm font-bold">Cart</span>
            {totalCartItems > 0 && (
              <span className="bg-turf-lime text-turf-ink text-xs font-extrabold min-w-[1.5rem] h-6 px-1.5 rounded-full flex items-center justify-center tabular-nums">
                {totalCartItems}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Slim Sticky Control Bar — docks cleanly under 64px Navbar (z-30 < Navbar z-50) */}
      <div
        data-shop-filter-bar="true"
        className="sticky top-16 z-30 bg-studio-ground border-b border-studio-border shadow-xs"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1 min-w-0">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-studio-subtle"
                size={17}
                aria-hidden="true"
              />
              <input
                type="text"
                aria-label="Search gear"
                placeholder="Search for bats, balls, pads..."
                className="w-full min-h-[44px] pl-10 pr-11 py-2 rounded-xl border border-studio-border bg-studio-surface text-sm text-studio-ink placeholder:text-studio-subtle hover:border-studio-border-strong focus-visible:ring-2 focus-visible:ring-turf-lime focus-visible:border-turf-lime focus-visible:outline-none transition-colors"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search query"
                  className="absolute right-0 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-studio-subtle hover:text-studio-ink transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-turf-lime focus-visible:outline-none"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="relative sm:w-52 shrink-0">
              <ArrowUpDown
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-studio-subtle"
                aria-hidden="true"
              />
              <select
                aria-label="Sort gear"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="w-full min-h-[44px] pl-9 pr-4 py-2 rounded-xl border border-studio-border bg-studio-surface text-sm font-semibold text-studio-ink hover:border-studio-border-strong focus-visible:ring-2 focus-visible:ring-turf-lime focus-visible:border-turf-lime focus-visible:outline-none transition-colors cursor-pointer"
              >
                <option value="featured">Featured First</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="name-asc">Name: A to Z</option>
              </select>
            </div>
          </div>

          <div
            role="group"
            aria-label="Filter by equipment category"
            className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5"
          >
            {categories.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(cat)}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-turf-lime focus-visible:outline-none ${
                    active
                      ? 'bg-studio-ink text-studio-ground border-studio-ink font-extrabold'
                      : 'bg-studio-surface border-studio-border text-studio-secondary hover:text-studio-ink hover:border-studio-border-strong'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Products Grid */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {fetchError ? (
          <InlineErrorState
            title="Could not load shop catalog"
            message={fetchError}
            onRetry={() => setRetryKey((k) => k + 1)}
          />
        ) : loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div
                key={i}
                className="bg-studio-surface rounded-2xl border border-studio-border overflow-hidden p-4 space-y-4"
              >
                <SkeletonBlock className="aspect-[4/5] w-full rounded-xl" />
                <SkeletonBlock className="h-5 w-3/4" />
                <SkeletonBlock className="h-8 w-full" />
                <div className="flex justify-between items-center pt-2">
                  <SkeletonBlock className="h-6 w-24" />
                  <SkeletonBlock className="h-11 w-20 rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <EmptyState
            icon={<Search size={24} aria-hidden="true" />}
            title="No gear matches your filters"
            description="Try adjusting your search keywords or switching back to all equipment categories."
            actionLabel="Clear Filters"
            onAction={() => {
              setSearchQuery('');
              setCategory('All');
              setSortBy('featured');
            }}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredProducts.map((product) => {
              const outOfStock = !product.is_available || product.stock <= 0;
              const stockBadge = getStockBadge(product);
              return (
                <TiltCard key={product.id} className="h-full rounded-2xl">
                  <article className="group h-full bg-studio-surface border border-studio-border hover:border-studio-border-strong shadow-sm rounded-2xl overflow-hidden flex flex-col transition-colors">
                    <div className="relative aspect-[4/5] overflow-hidden bg-studio-muted">
                      <button
                        type="button"
                        onClick={() => openQuickView(product)}
                        aria-label={`Quick view ${product.name}`}
                        className="block w-full h-full text-left cursor-pointer focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-turf-lime focus-visible:outline-none"
                      >
                        <img
                          src={getMediaUrl(product.main_image)}
                          alt={product.name}
                          className="w-full h-full object-cover motion-safe:group-hover:scale-105 transition-transform duration-500"
                        />
                      </button>

                      <span className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 bg-studio-surface/95 border border-studio-border shadow-xs text-[11px] font-bold rounded-lg text-studio-ink">
                        {product.category_name}
                      </span>

                      <span
                        className={`pointer-events-none absolute bottom-3 left-3 px-2.5 py-1 border text-[11px] font-bold rounded-lg tabular-nums ${stockBadge.className}`}
                      >
                        {stockBadge.label}
                      </span>

                      <button
                        type="button"
                        onClick={() => openQuickView(product)}
                        aria-label={`Inspect ${product.name}`}
                        className="absolute top-2 right-2 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-studio-surface/95 border border-studio-border text-studio-ink hover:border-studio-border-strong transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-turf-lime focus-visible:outline-none shadow-xs"
                        title="Quick View"
                      >
                        <Eye size={16} aria-hidden="true" />
                      </button>
                    </div>

                    <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="min-w-0">
                        <h2 className="text-base font-extrabold text-studio-ink mb-1.5 line-clamp-1">
                          {product.name}
                        </h2>
                        <p className="text-xs text-studio-secondary line-clamp-2 min-h-[2.25rem] leading-relaxed">
                          {product.description}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-3 border-t border-studio-border">
                        <span className="text-lg font-extrabold text-studio-ink tabular-nums">
                          {formatPKR(product.price)}
                        </span>
                        <button
                          type="button"
                          disabled={outOfStock}
                          onClick={() => {
                            addItem(product, 1);
                            toast.success(`${product.name} added to cart.`);
                          }}
                          aria-label={
                            outOfStock ? `${product.name} is out of stock` : `Add ${product.name} to cart`
                          }
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-turf-lime hover:bg-turf-lime-hover active:bg-turf-lime-active text-turf-ink text-xs font-extrabold rounded-xl transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-turf-lime focus-visible:outline-none shrink-0"
                          title={outOfStock ? 'Out of Stock' : 'Add to Cart'}
                        >
                          {!outOfStock && <Plus size={16} aria-hidden="true" />}
                          <span>{outOfStock ? 'Out of Stock' : 'Add'}</span>
                        </button>
                      </div>
                    </div>
                  </article>
                </TiltCard>
              );
            })}
          </div>
        )}
      </main>

      {/* Accessible Product Quick-View Modal (z-[65] above Navbar z-50 and filter bar z-30) */}
      {quickViewProduct && (
        <div
          className="fixed inset-0 z-[65] flex items-center justify-center p-4 overscroll-contain"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-view-title"
        >
          <div
            className="absolute inset-0 bg-black/70"
            onClick={() => setQuickViewProduct(null)}
          />
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-studio-surface border border-studio-border rounded-2xl shadow-2xl grid grid-cols-1 md:grid-cols-2">
            <button
              type="button"
              onClick={() => setQuickViewProduct(null)}
              aria-label="Close product quick view"
              className="absolute top-3 right-3 z-10 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-studio-muted border border-studio-border text-studio-ink hover:border-studio-border-strong transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-turf-lime focus-visible:outline-none"
            >
              <X size={18} aria-hidden="true" />
            </button>

            <div className="aspect-[4/5] bg-studio-muted overflow-hidden border-b md:border-b-0 md:border-r border-studio-border">
              <img
                src={getMediaUrl(quickViewProduct.main_image)}
                alt={quickViewProduct.name}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="p-6 flex flex-col justify-between gap-6">
              <div className="space-y-3 pr-8">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 rounded-md bg-studio-muted border border-studio-border text-[11px] font-bold text-studio-ink">
                    {quickViewProduct.category_name}
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-bold tabular-nums ${
                      getStockBadge(quickViewProduct).className
                    }`}
                  >
                    {getStockBadge(quickViewProduct).label}
                  </span>
                </div>

                <h2
                  id="quick-view-title"
                  className="text-xl font-extrabold text-studio-ink tracking-tight"
                >
                  {quickViewProduct.name}
                </h2>

                <p className="text-2xl font-black text-turf-text tabular-nums">
                  {formatPKR(quickViewProduct.price)}
                </p>

                <p className="text-sm text-studio-secondary leading-relaxed">
                  {quickViewProduct.description}
                </p>
              </div>

              <div className="space-y-4 pt-4 border-t border-studio-border">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs font-bold uppercase tracking-wider text-studio-secondary">
                    Quantity
                  </span>
                  <div className="inline-flex items-center gap-1 bg-studio-muted border border-studio-border rounded-xl p-1">
                    <button
                      type="button"
                      disabled={quickViewQty <= 1}
                      onClick={() => setQuickViewQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-studio-ink hover:bg-studio-surface disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-turf-lime focus-visible:outline-none"
                    >
                      <Minus size={15} aria-hidden="true" />
                    </button>
                    <span className="w-8 text-center text-sm font-extrabold text-studio-ink tabular-nums">
                      {quickViewQty}
                    </span>
                    <button
                      type="button"
                      disabled={
                        !quickViewProduct.is_available ||
                        quickViewProduct.stock <= 0 ||
                        quickViewQty >= quickViewProduct.stock
                      }
                      onClick={() =>
                        setQuickViewQty((q) =>
                          Math.min(Math.max(1, quickViewProduct.stock), q + 1)
                        )
                      }
                      aria-label="Increase quantity"
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-studio-ink hover:bg-studio-surface disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-turf-lime focus-visible:outline-none"
                    >
                      <Plus size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!quickViewProduct.is_available || quickViewProduct.stock <= 0}
                  onClick={() => {
                    addItem(quickViewProduct, quickViewQty);
                    toast.success(`${quickViewQty} × ${quickViewProduct.name} added to cart.`);
                    setQuickViewProduct(null);
                  }}
                  className="w-full min-h-[44px] py-3 px-4 rounded-xl bg-turf-lime hover:bg-turf-lime-hover active:bg-turf-lime-active text-turf-ink text-sm font-extrabold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-turf-lime focus-visible:outline-none tabular-nums"
                >
                  {!quickViewProduct.is_available || quickViewProduct.stock <= 0
                    ? 'Out of Stock'
                    : `Add to Cart · ${formatPKR(
                        (parseFloat(quickViewProduct.price) || 0) * quickViewQty
                      )}`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
