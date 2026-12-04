"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { Search, Plus, ShoppingCart } from 'lucide-react';
import apiClient from '@/lib/apiClient';
import { Product } from '@/types';
import { useCartStore } from '@/store/useCartStore';
import { formatPKR, getMediaUrl } from '@/lib/format';
import { toast } from '@/store/useToastStore';
import TiltCard from '@/components/ui/TiltCard';
import { EmptyState, InlineErrorState, SkeletonBlock } from '@/components/ui/StatePrimitives';

export default function ShopPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [retryKey, setRetryKey] = useState(0);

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

  const filteredProducts = useMemo(() => {
    let result = products;
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(query) ||
          p.description.toLowerCase().includes(query)
      );
    }
    if (category !== 'All') {
      result = result.filter((p) => p.category_name === category);
    }
    return result;
  }, [searchQuery, category, products]);

  const categories = ['All', ...new Set(products.map((p) => p.category_name))];
  const totalCartItems = cartHydrated ? getTotalItems() : 0;

  return (
    <div className="min-h-screen bg-studio-ground">
      {/* Shop Header */}
      <div className="bg-studio-surface border-b border-studio-border sticky top-16 z-30 shadow-xs">
        <div className="container mx-auto max-w-6xl px-4 py-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl md:text-4xl font-black text-studio-ink tracking-tight mb-1">
                Pro Gear Shop
              </h1>
              <p className="text-sm text-studio-secondary">
                Match-certified bats, tape balls, and protective equipment.
              </p>
            </div>
            <button
              type="button"
              onClick={openDrawer}
              aria-label={`Open shopping cart (${totalCartItems} items)`}
              className="self-start md:self-auto relative inline-flex items-center gap-2.5 px-4 py-3 bg-studio-muted border border-studio-border rounded-xl text-studio-ink hover:border-studio-border-strong transition-colors cursor-pointer"
            >
              <ShoppingCart size={20} aria-hidden="true" />
              <span className="text-sm font-bold">Cart</span>
              {totalCartItems > 0 && (
                <span className="bg-turf-lime text-turf-ink text-xs font-extrabold min-w-[1.5rem] h-6 px-1.5 rounded-full flex items-center justify-center tabular-nums">
                  {totalCartItems}
                </span>
              )}
            </button>
          </div>

          {/* Filters Bar */}
          <div className="mt-6 flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-studio-subtle" size={17} aria-hidden="true" />
              <input
                type="text"
                aria-label="Search gear"
                placeholder="Search for bats, balls, pads..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink placeholder:text-studio-subtle hover:border-studio-border-strong focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none transition-colors"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={category === cat}
                  onClick={() => setCategory(cat)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors cursor-pointer ${
                    category === cat
                      ? 'bg-turf-lime text-turf-ink border-turf-lime font-extrabold'
                      : 'bg-studio-muted border-studio-border text-studio-secondary hover:text-studio-ink hover:border-studio-border-strong'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Products Grid */}
      <div className="container mx-auto max-w-6xl px-4 py-10">
        {fetchError ? (
          <InlineErrorState
            title="Could not load shop catalog"
            message={fetchError}
            onRetry={() => setRetryKey((k) => k + 1)}
          />
        ) : loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-7">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div
                key={i}
                className="bg-studio-surface rounded-2xl border border-studio-border overflow-hidden p-5 space-y-4"
              >
                <SkeletonBlock className="h-52 w-full rounded-xl" />
                <SkeletonBlock className="h-5 w-3/4" />
                <SkeletonBlock className="h-8 w-full" />
                <div className="flex justify-between items-center pt-2">
                  <SkeletonBlock className="h-6 w-24" />
                  <SkeletonBlock className="h-10 w-10 rounded-xl" />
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
            }}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-7">
            {filteredProducts.map((product) => {
              const outOfStock = !product.is_available || product.stock <= 0;
              return (
                <TiltCard key={product.id} className="h-full rounded-2xl">
                  <div className="group h-full bg-studio-surface border border-studio-border hover:border-studio-border-strong shadow-sm rounded-2xl overflow-hidden flex flex-col transition-colors">
                    <div className="relative h-56 overflow-hidden bg-studio-muted">
                      <img
                        src={getMediaUrl(product.main_image)}
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute top-3.5 right-3.5">
                        <span className="px-2.5 py-1 bg-studio-surface border border-studio-border shadow-sm text-[11px] font-bold rounded-lg text-studio-ink">
                          {product.category_name}
                        </span>
                      </div>
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between">
                      <div>
                        <h3 className="text-base font-extrabold text-studio-ink mb-1.5 line-clamp-1">
                          {product.name}
                        </h3>
                        <p className="text-xs text-studio-secondary mb-4 line-clamp-2 h-8 leading-relaxed">
                          {product.description}
                        </p>
                      </div>
                      <div className="flex items-center justify-between pt-3 border-t border-studio-border">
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
                          aria-label={outOfStock ? `${product.name} is out of stock` : `Add ${product.name} to cart`}
                          className="inline-flex items-center gap-1.5 px-3 py-2 bg-turf-lime hover:bg-turf-lime-hover active:bg-turf-lime-active text-turf-ink text-xs font-extrabold rounded-xl transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                          title={outOfStock ? 'Out of Stock' : 'Add to Cart'}
                        >
                          {!outOfStock && <Plus size={16} aria-hidden="true" />}
                          <span>{outOfStock ? 'Out of Stock' : 'Add'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </TiltCard>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
