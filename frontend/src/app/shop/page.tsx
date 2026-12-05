"use client";

import React, { useState, useEffect, useMemo, useSyncExternalStore } from 'react';
import {
  Search,
  Plus,
  Minus,
  ShoppingCart,
  X,
  ArrowUpDown,
  LayoutGrid,
  Square,
  List,
  Columns2,
  Columns3,
  Grid2X2,
  ShoppingBag,
} from 'lucide-react';
import apiClient from '@/lib/apiClient';
import { Product } from '@/types';
import { useCartStore } from '@/store/useCartStore';
import { formatPKR, getMediaUrl } from '@/lib/format';
import { toast } from '@/store/useToastStore';
import { EmptyState, InlineErrorState, SkeletonBlock } from '@/components/ui/StatePrimitives';

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'name-asc';
type MobileGridView = '2-col' | '1-col' | 'list';
type DesktopGridView = '4-col' | '3-col' | '2-col';

const MOBILE_GRID_KEY = '22yards-shop-mobile-grid';
const DESKTOP_GRID_KEY = '22yards-shop-desktop-grid';
const GRID_EVENT = '22yards-shop-grid-change';

function subscribeGridStorage(callback: () => void) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('storage', callback);
  window.addEventListener(GRID_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(GRID_EVENT, callback);
  };
}

function getMobileGridSnapshot(): MobileGridView {
  try {
    const val = localStorage.getItem(MOBILE_GRID_KEY);
    if (val === '2-col' || val === '1-col' || val === 'list') return val;
  } catch {
    // Ignore storage read failure
  }
  return '2-col';
}

function getDesktopGridSnapshot(): DesktopGridView {
  try {
    const val = localStorage.getItem(DESKTOP_GRID_KEY);
    if (val === '4-col' || val === '3-col' || val === '2-col') return val;
  } catch {
    // Ignore storage read failure
  }
  return '4-col';
}

function getStockBadge(product: Product) {
  if (!product.is_available || product.stock <= 0) {
    return {
      label: 'Out of Stock',
      compactLabel: 'Out',
      className:
        'bg-[#4C0519]/90 text-[#FDA4AF] border-[#9F1239]',
    };
  }
  if (product.stock <= 5) {
    return {
      label: `Low Stock · ${product.stock} left`,
      compactLabel: `${product.stock} left`,
      className:
        'bg-[#451A03]/90 text-[#FBBF24] border-[#B45309]',
    };
  }
  return {
    label: `In Stock · ${product.stock}`,
    compactLabel: 'In Stock',
    className:
      'bg-[#064E3B]/85 text-[#34D399] border-[#047857]',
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

  const mobileView = useSyncExternalStore(
    subscribeGridStorage,
    getMobileGridSnapshot,
    () => '2-col'
  );
  const desktopView = useSyncExternalStore(
    subscribeGridStorage,
    getDesktopGridSnapshot,
    () => '4-col'
  );

  const setMobileView = (view: MobileGridView) => {
    try {
      localStorage.setItem(MOBILE_GRID_KEY, view);
      window.dispatchEvent(new Event(GRID_EVENT));
    } catch {
      // Ignore storage write failure
    }
  };

  const setDesktopView = (view: DesktopGridView) => {
    try {
      localStorage.setItem(DESKTOP_GRID_KEY, view);
      window.dispatchEvent(new Event(GRID_EVENT));
    } catch {
      // Ignore storage write failure
    }
  };

  const {
    items: cartItems,
    addItem,
    updateQuantity,
    getTotalItems,
    getTotalPrice,
    openDrawer,
    hasHydrated: cartHydrated,
  } = useCartStore();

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
  const totalCartPrice = cartHydrated ? getTotalPrice() : 0;

  const cartQtyMap = useMemo(() => {
    const map = new Map<number, number>();
    if (!cartHydrated) return map;
    for (const entry of cartItems) {
      map.set(entry.product.id, entry.quantity);
    }
    return map;
  }, [cartItems, cartHydrated]);

  const gridClassName = useMemo(() => {
    const mobileClass =
      mobileView === '1-col'
        ? 'grid-cols-1 gap-5'
        : mobileView === 'list'
        ? 'grid-cols-1 gap-3'
        : 'grid-cols-2 gap-x-3 gap-y-6';

    const desktopClass =
      desktopView === '2-col'
        ? 'md:grid-cols-2 md:gap-8'
        : desktopView === '3-col'
        ? 'md:grid-cols-2 lg:grid-cols-3 md:gap-6'
        : 'md:grid-cols-3 lg:grid-cols-4 md:gap-6';

    return `grid ${mobileClass} ${desktopClass}`;
  }, [mobileView, desktopView]);

  return (
    <div className="min-h-screen bg-studio-ground">
      {/* Unpinned Editorial Shop Header */}
      <header data-shop-hero="true" className="bg-studio-surface border-b border-studio-border">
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
            className="hidden sm:inline-flex min-h-[44px] items-center gap-2.5 px-4 py-2.5 bg-studio-muted border border-studio-border hover:border-studio-border-strong rounded-xl text-studio-ink transition-colors cursor-pointer shrink-0"
          >
            <ShoppingCart size={18} aria-hidden="true" />
            <span className="text-sm font-bold">Kit Bag</span>
            {totalCartItems > 0 && (
              <span className="bg-[#F59E0B] text-[#090A0D] text-xs font-extrabold min-w-[1.5rem] h-6 px-1.5 rounded-full flex items-center justify-center tabular-nums">
                {totalCartItems}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Compact 2-Row Sticky Toolbar with Grid View Switcher */}
      <div
        data-shop-filter-bar="true"
        className="sticky top-16 z-30 bg-studio-ground/95 backdrop-blur-md border-b border-studio-border"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 space-y-2">
          {/* Row 1: Search + Sort + Grid View Switcher */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-studio-subtle"
                size={16}
                aria-hidden="true"
              />
              <input
                type="text"
                aria-label="Search gear"
                placeholder="Search bats, balls, pads..."
                className="w-full min-h-[42px] pl-9 pr-9 py-1.5 rounded-xl border border-studio-border bg-studio-surface text-sm text-studio-ink placeholder:text-studio-subtle hover:border-studio-border-strong focus-visible:border-[#F59E0B] focus-visible:outline-none transition-colors"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search query"
                  className="absolute right-0 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-studio-subtle hover:text-studio-ink cursor-pointer"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="relative w-32 sm:w-44 shrink-0">
              <ArrowUpDown
                size={14}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-studio-subtle"
                aria-hidden="true"
              />
              <select
                aria-label="Sort gear"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="w-full min-h-[42px] pl-8 pr-2 py-1.5 rounded-xl border border-studio-border bg-studio-surface text-xs sm:text-sm font-semibold text-studio-ink hover:border-studio-border-strong focus-visible:border-[#F59E0B] focus-visible:outline-none cursor-pointer"
              >
                <option value="featured">Featured</option>
                <option value="price-asc">Price: Low</option>
                <option value="price-desc">Price: High</option>
                <option value="name-asc">Name: A–Z</option>
              </select>
            </div>

            {/* Mobile Grid View Switcher (< 768px) */}
            <div
              role="group"
              aria-label="Mobile layout switcher"
              className="flex md:hidden items-center bg-studio-surface border border-studio-border rounded-xl p-1 gap-0.5 shrink-0"
            >
              {(
                [
                  { id: '2-col', label: '2-Column Grid', icon: LayoutGrid },
                  { id: '1-col', label: '1-Column Showcase', icon: Square },
                  { id: 'list', label: 'Compact Spec List', icon: List },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                const active = mobileView === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-label={opt.label}
                    aria-pressed={active}
                    onClick={() => setMobileView(opt.id)}
                    className={`w-9 h-9 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                      active
                        ? 'bg-studio-ink text-studio-ground'
                        : 'text-studio-secondary hover:text-studio-ink'
                    }`}
                  >
                    <Icon size={15} aria-hidden="true" />
                  </button>
                );
              })}
            </div>

            {/* Desktop Grid View Switcher (>= 768px) */}
            <div
              role="group"
              aria-label="Desktop layout switcher"
              className="hidden md:flex items-center bg-studio-surface border border-studio-border rounded-xl p-1 gap-0.5 shrink-0"
            >
              {(
                [
                  { id: '4-col', label: '4-Col Catalog', icon: Grid2X2 },
                  { id: '3-col', label: '3-Col Studio', icon: Columns3 },
                  { id: '2-col', label: '2-Col Editorial', icon: Columns2 },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                const active = desktopView === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.label}
                    aria-label={opt.label}
                    aria-pressed={active}
                    onClick={() => setDesktopView(opt.id)}
                    className={`w-9 h-9 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                      active
                        ? 'bg-studio-ink text-studio-ground'
                        : 'text-studio-secondary hover:text-studio-ink'
                    }`}
                  >
                    <Icon size={15} aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 2: Horizontal Category Filter Pills */}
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
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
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

      {/* Main Catalog */}
      <main
        className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 ${
          totalCartItems > 0 ? 'pb-28 md:pb-12' : 'pb-12'
        }`}
      >
        {fetchError ? (
          <InlineErrorState
            title="Could not load shop catalog"
            message={fetchError}
            onRetry={() => setRetryKey((k) => k + 1)}
          />
        ) : loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="space-y-3">
                <SkeletonBlock className="aspect-[4/5] w-full rounded-2xl" />
                <SkeletonBlock className="h-3.5 w-20" />
                <SkeletonBlock className="h-4 w-full" />
                <SkeletonBlock className="h-5 w-24" />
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
          <div className={gridClassName}>
            {filteredProducts.map((product) => {
              const outOfStock = !product.is_available || product.stock <= 0;
              const stockBadge = getStockBadge(product);
              const cartQty = cartQtyMap.get(product.id) ?? 0;
              const imgSrc = getMediaUrl(product.main_image || product.image_url);

              if (mobileView === 'list') {
                return (
                  <React.Fragment key={product.id}>
                    {/* Mobile Compact Spec List Card */}
                    <article className="md:hidden flex items-center gap-3.5 p-3 rounded-2xl bg-studio-surface border border-studio-border">
                      <button
                        type="button"
                        onClick={() => openQuickView(product)}
                        aria-label={`Inspect ${product.name}`}
                        className="relative w-[88px] h-[88px] rounded-xl overflow-hidden bg-[#12151C] border border-white/10 shrink-0 cursor-pointer"
                      >
                        <img
                          src={imgSrc}
                          alt={product.name}
                          className="w-full h-full object-cover"
                        />
                      </button>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-studio-subtle truncate">
                            {product.category_name}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold border tabular-nums ${stockBadge.className}`}
                          >
                            {stockBadge.compactLabel}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => openQuickView(product)}
                          className="block text-left w-full"
                        >
                          <h2 className="text-sm font-extrabold text-studio-ink line-clamp-1">
                            {product.name}
                          </h2>
                        </button>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="text-sm font-black text-studio-ink tabular-nums">
                            {formatPKR(product.price)}
                          </span>

                          {outOfStock ? (
                            <span className="text-[11px] font-bold text-studio-subtle">Unavailable</span>
                          ) : cartQty > 0 ? (
                            <div className="inline-flex items-center bg-[#191D27] border border-[#F59E0B]/50 rounded-full p-0.5">
                              <button
                                type="button"
                                onClick={() => updateQuantity(product.id, cartQty - 1)}
                                aria-label={`Decrease ${product.name} quantity`}
                                className="w-8 h-8 inline-flex items-center justify-center rounded-full text-white hover:bg-white/10 cursor-pointer"
                              >
                                <Minus size={13} aria-hidden="true" />
                              </button>
                              <span className="w-6 text-center text-xs font-extrabold text-white tabular-nums">
                                {cartQty}
                              </span>
                              <button
                                type="button"
                                disabled={cartQty >= product.stock}
                                onClick={() => addItem(product, 1)}
                                aria-label={`Increase ${product.name} quantity`}
                                className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-[#F59E0B] text-[#090A0D] disabled:opacity-45 cursor-pointer"
                              >
                                <Plus size={13} aria-hidden="true" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                addItem(product, 1);
                                toast.success(`${product.name} added to kit bag.`);
                              }}
                              aria-label={`Add ${product.name} to cart`}
                              className="min-h-[36px] px-3.5 rounded-full bg-[#F59E0B] hover:bg-[#FBBF24] text-[#090A0D] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Plus size={14} aria-hidden="true" />
                              <span>Add</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </article>

                    {/* Desktop Editorial Plinth Card */}
                    <article className="hidden md:flex flex-col group">
                      <div className="relative aspect-[4/5] rounded-2xl overflow-hidden bg-[#12151C] border border-white/10">
                        <div
                          className="pointer-events-none absolute inset-0"
                          style={{
                            background:
                              'radial-gradient(circle at 50% 0%, rgba(245,158,11,0.16), transparent 65%)',
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => openQuickView(product)}
                          aria-label={`Quick view ${product.name}`}
                          className="block w-full h-full cursor-pointer"
                        >
                          <img
                            src={imgSrc}
                            alt={product.name}
                            className="w-full h-full object-cover motion-safe:group-hover:scale-105 transition-transform duration-500"
                          />
                        </button>

                        <span
                          className={`pointer-events-none absolute top-3 left-3 px-2.5 py-1 border text-[10px] font-extrabold uppercase tracking-wider rounded-lg tabular-nums ${stockBadge.className}`}
                        >
                          {stockBadge.compactLabel}
                        </span>

                        {!outOfStock && (
                          <div className="absolute bottom-3 right-3 z-10">
                            {cartQty > 0 ? (
                              <div className="inline-flex items-center bg-[#090A0D]/90 backdrop-blur-sm border border-[#F59E0B]/60 rounded-full p-1 shadow-lg">
                                <button
                                  type="button"
                                  onClick={() => updateQuantity(product.id, cartQty - 1)}
                                  aria-label={`Decrease ${product.name} quantity`}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-full text-white hover:bg-white/10 cursor-pointer"
                                >
                                  <Minus size={14} aria-hidden="true" />
                                </button>
                                <span className="w-6 text-center text-xs font-extrabold text-white tabular-nums">
                                  {cartQty}
                                </span>
                                <button
                                  type="button"
                                  disabled={cartQty >= product.stock}
                                  onClick={() => addItem(product, 1)}
                                  aria-label={`Increase ${product.name} quantity`}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-[#F59E0B] hover:bg-[#FBBF24] text-[#090A0D] disabled:opacity-45 cursor-pointer"
                                >
                                  <Plus size={14} aria-hidden="true" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  addItem(product, 1);
                                  toast.success(`${product.name} added to kit bag.`);
                                }}
                                aria-label={`Add ${product.name} to cart`}
                                className="w-10 h-10 inline-flex items-center justify-center rounded-full bg-[#F59E0B] hover:bg-[#FBBF24] text-[#090A0D] shadow-lg transition-transform hover:scale-105 cursor-pointer"
                              >
                                <Plus size={18} aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="pt-3 space-y-1">
                        <span className="block text-[10px] font-bold uppercase tracking-[0.15em] text-studio-subtle">
                          {product.category_name}
                        </span>
                        <button
                          type="button"
                          onClick={() => openQuickView(product)}
                          className="block text-left w-full cursor-pointer"
                        >
                          <h2 className="text-base font-extrabold text-studio-ink line-clamp-1 group-hover:text-turf-text transition-colors">
                            {product.name}
                          </h2>
                        </button>
                        <p className="text-base font-black text-studio-ink tabular-nums">
                          {formatPKR(product.price)}
                        </p>
                      </div>
                    </article>
                  </React.Fragment>
                );
              }

              return (
                <article key={product.id} className="group flex flex-col">
                  {/* Borderless Editorial Plinth Frame */}
                  <div className="relative aspect-[4/5] rounded-2xl overflow-hidden bg-[#12151C] border border-white/10">
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          'radial-gradient(circle at 50% 0%, rgba(245,158,11,0.16), transparent 65%)',
                      }}
                    />

                    <button
                      type="button"
                      onClick={() => openQuickView(product)}
                      aria-label={`Quick view ${product.name}`}
                      className="block w-full h-full cursor-pointer focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F59E0B] focus-visible:outline-none"
                    >
                      <img
                        src={imgSrc}
                        alt={product.name}
                        className="w-full h-full object-cover motion-safe:group-hover:scale-105 transition-transform duration-500"
                      />
                    </button>

                    <span
                      className={`pointer-events-none absolute top-2.5 left-2.5 px-2 py-0.5 border text-[10px] font-extrabold uppercase tracking-wider rounded-md tabular-nums ${stockBadge.className}`}
                    >
                      {stockBadge.compactLabel}
                    </span>

                    {/* Floating Quick-Add / Live Stepper Pill */}
                    {!outOfStock && (
                      <div className="absolute bottom-2.5 right-2.5 z-10">
                        {cartQty > 0 ? (
                          <div className="inline-flex items-center bg-[#090A0D]/90 backdrop-blur-sm border border-[#F59E0B]/60 rounded-full p-0.5 sm:p-1 shadow-lg">
                            <button
                              type="button"
                              onClick={() => updateQuantity(product.id, cartQty - 1)}
                              aria-label={`Decrease ${product.name} quantity`}
                              className="w-8 h-8 inline-flex items-center justify-center rounded-full text-white hover:bg-white/10 cursor-pointer"
                            >
                              <Minus size={13} aria-hidden="true" />
                            </button>
                            <span className="w-5 sm:w-6 text-center text-xs font-extrabold text-white tabular-nums">
                              {cartQty}
                            </span>
                            <button
                              type="button"
                              disabled={cartQty >= product.stock}
                              onClick={() => addItem(product, 1)}
                              aria-label={`Increase ${product.name} quantity`}
                              className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-[#F59E0B] hover:bg-[#FBBF24] text-[#090A0D] disabled:opacity-45 cursor-pointer"
                            >
                              <Plus size={13} aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              addItem(product, 1);
                              toast.success(`${product.name} added to kit bag.`);
                            }}
                            aria-label={`Add ${product.name} to cart`}
                            className="w-10 h-10 inline-flex items-center justify-center rounded-full bg-[#F59E0B] hover:bg-[#FBBF24] text-[#090A0D] shadow-lg transition-transform hover:scale-105 cursor-pointer"
                            title="Quick Add"
                          >
                            <Plus size={18} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Clean Borderless Typography Below */}
                  <div className="pt-2.5 sm:pt-3 space-y-0.5 sm:space-y-1">
                    <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-studio-subtle">
                      {product.category_name}
                    </span>
                    <button
                      type="button"
                      onClick={() => openQuickView(product)}
                      className="block text-left w-full cursor-pointer"
                    >
                      <h2 className="text-sm sm:text-base font-extrabold text-studio-ink line-clamp-1 group-hover:text-turf-text transition-colors">
                        {product.name}
                      </h2>
                    </button>
                    <p className="text-sm sm:text-base font-black text-studio-ink tabular-nums">
                      {formatPKR(product.price)}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Mobile Sticky Bottom Cart Bar */}
      {totalCartItems > 0 && (
        <div className="md:hidden fixed bottom-4 inset-x-4 z-40">
          <button
            type="button"
            onClick={openDrawer}
            className="w-full min-h-[52px] px-4 py-3 rounded-2xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#090A0D] font-extrabold text-sm shadow-2xl flex items-center justify-between gap-3 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag size={17} aria-hidden="true" />
              <span>View Kit Bag</span>
            </span>
            <span className="tabular-nums text-xs font-black">
              {totalCartItems} {totalCartItems === 1 ? 'item' : 'items'} · {formatPKR(totalCartPrice)}
            </span>
          </button>
        </div>
      )}

      {/* Quick-View Slide-Up Bottom Sheet (Mobile) / Centered Split Modal (Desktop) */}
      {quickViewProduct && (
        <div
          className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center sm:p-4 overscroll-contain"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-view-title"
        >
          <div
            className="absolute inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setQuickViewProduct(null)}
          />
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-studio-surface border-t sm:border border-studio-border rounded-t-3xl sm:rounded-2xl shadow-2xl grid grid-cols-1 md:grid-cols-2">
            {/* Mobile Sheet Drag Handle */}
            <div className="md:hidden col-span-full flex justify-center pt-3 pb-1">
              <div className="w-12 h-1.5 rounded-full bg-studio-border-strong" />
            </div>

            <button
              type="button"
              onClick={() => setQuickViewProduct(null)}
              aria-label="Close product quick view"
              className="absolute top-3 right-3 z-10 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-studio-muted border border-studio-border text-studio-ink hover:border-studio-border-strong transition-colors cursor-pointer"
            >
              <X size={18} aria-hidden="true" />
            </button>

            <div className="aspect-[4/5] bg-[#12151C] overflow-hidden border-b md:border-b-0 md:border-r border-studio-border relative">
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at 50% 0%, rgba(245,158,11,0.16), transparent 65%)',
                }}
              />
              <img
                src={getMediaUrl(quickViewProduct.main_image || quickViewProduct.image_url)}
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
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-studio-ink hover:bg-studio-surface disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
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
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-studio-ink hover:bg-studio-surface disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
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
                    toast.success(`${quickViewQty} × ${quickViewProduct.name} added to kit bag.`);
                    setQuickViewProduct(null);
                  }}
                  className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#090A0D] text-sm font-extrabold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed tabular-nums"
                >
                  {!quickViewProduct.is_available || quickViewProduct.stock <= 0
                    ? 'Out of Stock'
                    : `Add to Kit Bag · ${formatPKR(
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
