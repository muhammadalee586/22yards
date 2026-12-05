"use client";

import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  Package,
  ShoppingBag,
  X,
  CheckCircle2,
  Banknote,
  Loader2,
  MapPin,
} from 'lucide-react';
import apiClient, { extractApiError, fetchAllPages } from '@/lib/apiClient';
import { Category, Order, Product } from '@/types';
import { formatPKR, getMediaUrl } from '@/lib/format';
import { toast } from '@/store/useToastStore';
import RequireAuth from '@/components/auth/RequireAuth';
import AdminPortalNav from '@/components/admin/AdminPortalNav';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { EmptyState, InlineErrorState, SkeletonBlock } from '@/components/ui/StatePrimitives';

const STUDIO_GEAR_PRESETS = [
  { label: 'English Willow Bat', path: '/gear/english-willow-bat.jpg' },
  { label: 'Tape Balls Pack', path: '/gear/tape-balls-pack.jpg' },
  { label: 'Match Leather Ball', path: '/gear/match-leather-ball.jpg' },
  { label: 'Batting Gloves', path: '/gear/pro-batting-gloves.jpg' },
  { label: 'Batting Pads', path: '/gear/batting-pads.jpg' },
  { label: 'Titanium Helmet', path: '/gear/matte-grill-helmet.jpg' },
  { label: 'Indoor Turf Shoes', path: '/gear/indoor-turf-shoes.jpg' },
  { label: 'Duffel Kit Bag', path: '/gear/duffel-kit-bag.jpg' },
];

const ORDER_STATUS_OPTIONS = [
  'PENDING',
  'CONFIRMED',
  'DISPATCHED',
  'DELIVERED',
  'CANCELLED',
] as const;

interface ProductFormState {
  name: string;
  category: string;
  price: string;
  stock: string;
  description: string;
  image_url: string;
  is_featured: boolean;
  is_available: boolean;
}

const INITIAL_FORM: ProductFormState = {
  name: '',
  category: '',
  price: '',
  stock: '10',
  description: '',
  image_url: '/gear/english-willow-bat.jpg',
  is_featured: false,
  is_available: true,
};

function AdminShopContent() {
  const [activeTab, setActiveTab] = useState<'inventory' | 'orders'>('inventory');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formState, setFormState] = useState<ProductFormState>(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [orderActionId, setOrderActionId] = useState<number | null>(null);

  useEffect(() => {
    let ignore = false;
    const loadShopAdmin = async () => {
      try {
        setLoading(true);
        setFetchError('');
        const [allProducts, allCategories, allOrders] = await Promise.all([
          fetchAllPages<Product>('/products/'),
          fetchAllPages<Category>('/categories/'),
          fetchAllPages<Order>('/orders/'),
        ]);
        if (ignore) return;
        setProducts(allProducts);
        setCategories(allCategories);
        setOrders(allOrders);
      } catch (err) {
        if (!ignore) {
          console.error('Admin shop load error:', err);
          setFetchError('Could not load Pro Shop inventory and customer orders.');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    loadShopAdmin();
    return () => {
      ignore = true;
    };
  }, [retryKey]);

  const openCreateModal = () => {
    setEditingProduct(null);
    setFormState({
      ...INITIAL_FORM,
      category: categories[0] ? String(categories[0].id) : '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setFormState({
      name: product.name,
      category: String(product.category),
      price: String(product.price),
      stock: String(product.stock),
      description: product.description,
      image_url: product.image_url || product.main_image || '/gear/english-willow-bat.jpg',
      is_featured: product.is_featured,
      is_available: product.is_available,
    });
    setIsModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.category) {
      toast.error('Please select a gear category.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: formState.name.trim(),
        category: Number(formState.category),
        price: formState.price,
        stock: Number(formState.stock),
        description: formState.description.trim(),
        image_url: formState.image_url.trim(),
        is_featured: formState.is_featured,
        is_available: formState.is_available,
      };

      if (editingProduct) {
        const res = await apiClient.patch(`/products/${editingProduct.id}/`, payload);
        const updated: Product = res.data;
        setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        toast.success(`Updated "${updated.name}".`);
      } else {
        const res = await apiClient.post('/products/', payload);
        const created: Product = res.data;
        setProducts((prev) => [created, ...prev]);
        toast.success(`Added "${created.name}" to Pro Shop.`);
      }
      setIsModalOpen(false);
    } catch (err: unknown) {
      toast.error(extractApiError(err, 'Could not save product changes.'));
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteProduct = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      await apiClient.delete(`/products/${deleteTarget.id}/`);
      setProducts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      toast.success(`Deleted "${deleteTarget.name}".`);
      setDeleteTarget(null);
    } catch (err: unknown) {
      toast.error(extractApiError(err, 'Could not delete product.'));
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleOrderStatusChange = async (orderId: number, nextStatus: string) => {
    setOrderActionId(orderId);
    try {
      const res = await apiClient.post(`/orders/${orderId}/update_status/`, {
        status: nextStatus,
      });
      const updatedOrder: Order = res.data;
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));
      toast.success(`Order #${orderId} updated to ${updatedOrder.status}.`);
    } catch (err: unknown) {
      toast.error(extractApiError(err, 'Could not update order status.'));
    } finally {
      setOrderActionId(null);
    }
  };

  const handleMarkOrderPaid = async (orderId: number) => {
    setOrderActionId(orderId);
    try {
      await apiClient.post(`/orders/${orderId}/mark_paid/`);
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, payment_status: 'PAID' } : o))
      );
      toast.success(`Order #${orderId} marked as PAID.`);
    } catch (err: unknown) {
      toast.error(extractApiError(err, 'Could not mark order as paid.'));
    } finally {
      setOrderActionId(null);
    }
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category_name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }, [products, searchQuery]);

  if (loading) {
    return (
      <div className="min-h-screen bg-studio-ground p-6 md:p-8">
        <div className="max-w-7xl mx-auto space-y-6">
          <SkeletonBlock className="h-14 rounded-2xl" />
          <SkeletonBlock className="h-10 w-72" />
          <SkeletonBlock className="h-72 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-studio-ground p-6 md:p-8">
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Pro Shop Product"
        description={`Remove "${deleteTarget?.name ?? ''}" from the Pro Shop catalog? This cannot be undone.`}
        confirmLabel="Delete Product"
        cancelLabel="Keep Product"
        variant="danger"
        loading={deleteLoading}
        onConfirm={confirmDeleteProduct}
        onCancel={() => setDeleteTarget(null)}
      />

      {isModalOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
        >
          <div
            className="absolute inset-0 bg-black/70"
            onClick={() => !saving && setIsModalOpen(false)}
          />
          <div className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto bg-studio-surface border border-studio-border rounded-2xl shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-studio-border">
              <h2 id="product-modal-title" className="text-xl font-black text-studio-ink">
                {editingProduct ? 'Edit Gear Item' : 'Add New Pro Gear'}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close modal"
                className="p-2 rounded-xl bg-studio-muted text-studio-secondary hover:text-studio-ink cursor-pointer"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-studio-secondary">
                  Product Name
                </label>
                <input
                  type="text"
                  required
                  value={formState.name}
                  onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
                  placeholder="e.g., Gray-Nicolls Vapor Bat"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-studio-secondary">
                    Category
                  </label>
                  <select
                    required
                    value={formState.category}
                    onChange={(e) => setFormState((s) => ({ ...s, category: e.target.value }))}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink"
                  >
                    <option value="">Select category</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={String(cat.id)}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-studio-secondary">
                    Price (PKR)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={formState.price}
                    onChange={(e) => setFormState((s) => ({ ...s, price: e.target.value }))}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-studio-secondary">
                    Stock Qty
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={formState.stock}
                    onChange={(e) => setFormState((s) => ({ ...s, stock: e.target.value }))}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-studio-secondary">
                  Description
                </label>
                <textarea
                  rows={3}
                  required
                  value={formState.description}
                  onChange={(e) => setFormState((s) => ({ ...s, description: e.target.value }))}
                  placeholder="Key material, match certification, and grip details..."
                  className="w-full px-3.5 py-2 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-studio-secondary">
                  Studio Image Path / URL
                </label>
                <input
                  type="text"
                  value={formState.image_url}
                  onChange={(e) => setFormState((s) => ({ ...s, image_url: e.target.value }))}
                  placeholder="/gear/english-willow-bat.jpg"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink"
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {STUDIO_GEAR_PRESETS.map((preset) => (
                    <button
                      key={preset.path}
                      type="button"
                      onClick={() => setFormState((s) => ({ ...s, image_url: preset.path }))}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        formState.image_url === preset.path
                          ? 'bg-studio-ink text-studio-ground border-studio-ink'
                          : 'bg-studio-muted text-studio-secondary border-studio-border hover:text-studio-ink'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-5 pt-1">
                <label className="inline-flex items-center gap-2 text-sm font-bold text-studio-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formState.is_available}
                    onChange={(e) => setFormState((s) => ({ ...s, is_available: e.target.checked }))}
                    className="w-4 h-4 accent-[#F59E0B] rounded"
                  />
                  <span>Available for Sale</span>
                </label>
                <label className="inline-flex items-center gap-2 text-sm font-bold text-studio-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formState.is_featured}
                    onChange={(e) => setFormState((s) => ({ ...s, is_featured: e.target.checked }))}
                    className="w-4 h-4 accent-[#F59E0B] rounded"
                  />
                  <span>Featured in Pro Shop</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-studio-border">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setIsModalOpen(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-studio-border bg-studio-muted text-studio-ink text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#090A0D] text-xs font-extrabold cursor-pointer inline-flex items-center gap-2"
                >
                  {saving && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
                  <span>{editingProduct ? 'Save Changes' : 'Create Product'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto space-y-6">
        <AdminPortalNav currentPageLabel="Pro Shop Manager" />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#F59E0B]">
              Super Admin Exclusive
            </span>
            <h1 className="text-3xl md:text-4xl font-black text-studio-ink tracking-tight mt-0.5">
              Pro Shop Inventory &amp; Orders
            </h1>
            <p className="text-sm text-studio-secondary mt-1">
              Manage 22 Yards cricket equipment pricing, studio photography, stock levels, and fulfillment.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex gap-1 bg-studio-surface border border-studio-border p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setActiveTab('inventory')}
                className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                  activeTab === 'inventory'
                    ? 'bg-studio-ink text-studio-ground'
                    : 'text-studio-secondary hover:text-studio-ink'
                }`}
              >
                Inventory ({products.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('orders')}
                className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                  activeTab === 'orders'
                    ? 'bg-studio-ink text-studio-ground'
                    : 'text-studio-secondary hover:text-studio-ink'
                }`}
              >
                Customer Orders ({orders.length})
              </button>
            </div>

            {activeTab === 'inventory' && (
              <button
                type="button"
                onClick={openCreateModal}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#090A0D] text-xs font-extrabold transition-colors cursor-pointer"
              >
                <Plus size={16} aria-hidden="true" />
                <span>Add Product</span>
              </button>
            )}
          </div>
        </div>

        {fetchError ? (
          <InlineErrorState
            title="Could not load Pro Shop management console"
            message={fetchError}
            onRetry={() => setRetryKey((k) => k + 1)}
          />
        ) : activeTab === 'inventory' ? (
          <div className="space-y-4">
            <div className="bg-studio-surface border border-studio-border p-4 rounded-2xl">
              <div className="relative max-w-md">
                <Search
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-studio-subtle"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Pro Shop products or category..."
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink"
                />
              </div>
            </div>

            <div className="bg-studio-surface border border-studio-border rounded-2xl overflow-hidden shadow-sm">
              {filteredProducts.length === 0 ? (
                <EmptyState
                  icon={<ShoppingBag size={22} aria-hidden="true" />}
                  title="No products in this view"
                  description="Add a cricket gear item or clear your search filter."
                  actionLabel="Add Product"
                  onAction={openCreateModal}
                  className="border-none bg-transparent"
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-studio-border text-xs uppercase tracking-wider text-studio-subtle bg-studio-muted/35">
                        <th className="p-4 font-bold">Product</th>
                        <th className="p-4 font-bold">Category</th>
                        <th className="p-4 font-bold">Price</th>
                        <th className="p-4 font-bold">Stock</th>
                        <th className="p-4 font-bold">Visibility</th>
                        <th className="p-4 text-right font-bold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-studio-border/80 text-sm">
                      {filteredProducts.map((product) => (
                        <tr key={product.id} className="hover:bg-studio-muted/35 transition-colors">
                          <td className="p-4">
                            <div className="flex items-center gap-3 min-w-[220px]">
                              <div className="w-12 h-14 rounded-xl overflow-hidden bg-[#12151C] border border-studio-border shrink-0">
                                <img
                                  src={getMediaUrl(product.main_image || product.image_url)}
                                  alt={product.name}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="font-extrabold text-studio-ink truncate max-w-[260px]">
                                  {product.name}
                                </p>
                                {product.is_featured && (
                                  <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider text-[#F59E0B]">
                                    Featured Plinth
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="p-4 text-studio-secondary font-semibold">
                            {product.category_name}
                          </td>
                          <td className="p-4 font-extrabold text-studio-ink tabular-nums">
                            {formatPKR(product.price)}
                          </td>
                          <td className="p-4 tabular-nums font-bold text-studio-ink">
                            {product.stock}
                          </td>
                          <td className="p-4">
                            <span
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold uppercase tracking-wider border ${
                                product.is_available && product.stock > 0
                                  ? 'bg-[#10B981]/15 text-[#047857] dark:text-[#34D399] border-[#10B981]/35'
                                  : 'bg-studio-danger/10 text-studio-danger border-studio-danger/30'
                              }`}
                            >
                              {product.is_available && product.stock > 0 ? 'Active' : 'Paused / Out'}
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => openEditModal(product)}
                                className="px-3 py-1.5 rounded-lg bg-studio-muted hover:bg-studio-ink hover:text-studio-ground border border-studio-border text-xs font-bold transition-colors inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Edit3 size={13} aria-hidden="true" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(product)}
                                className="px-3 py-1.5 rounded-lg bg-studio-muted hover:bg-studio-danger/15 text-studio-secondary hover:text-studio-danger border border-studio-border hover:border-studio-danger/30 text-xs font-bold transition-colors inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 size={13} aria-hidden="true" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-studio-surface border border-studio-border rounded-2xl overflow-hidden shadow-sm">
            {orders.length === 0 ? (
              <EmptyState
                icon={<Package size={22} aria-hidden="true" />}
                title="No Pro Shop orders yet"
                description="Customer purchases from the Pro Shop will appear here for fulfillment and settlement."
                className="border-none bg-transparent"
              />
            ) : (
              <div className="divide-y divide-studio-border">
                {orders.map((order) => {
                  const currentStatus = order.status ?? 'PENDING';
                  const isBusy = orderActionId === order.id;

                  return (
                    <div
                      key={order.id}
                      className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-studio-muted/25 transition-colors"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-black text-studio-ink tabular-nums">
                            Order #{order.id}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-studio-muted border border-studio-border text-[11px] font-bold text-studio-secondary">
                            <MapPin size={11} aria-hidden="true" />
                            <span>
                              {order.fulfillment_type === 'PICKUP'
                                ? `Arena Pickup · ${order.pickup_court_name || 'Counter'}`
                                : 'Home Delivery'}
                            </span>
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider border ${
                              order.payment_status === 'PAID'
                                ? 'bg-[#10B981]/15 text-[#047857] dark:text-[#34D399] border-[#10B981]/35'
                                : order.payment_status === 'CANCELLED' ||
                                  order.payment_status === 'REFUNDED' ||
                                  order.payment_status === 'FAILED'
                                ? 'bg-studio-danger/10 text-studio-danger border-studio-danger/30'
                                : 'bg-studio-warning/10 text-studio-warning border-studio-warning/30'
                            }`}
                          >
                            {order.payment_status}
                          </span>
                        </div>
                        <p className="text-xs text-studio-secondary truncate">
                          {order.shipping_address}
                        </p>
                        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-studio-subtle tabular-nums">
                          {order.items?.map((item) => (
                            <span key={item.id}>
                              {item.product_name} × {item.quantity}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <span className="text-base font-black text-studio-ink tabular-nums">
                          {formatPKR(order.total_amount)}
                        </span>

                        {order.payment_status === 'PENDING' && currentStatus !== 'CANCELLED' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleMarkOrderPaid(order.id)}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-studio-ink text-studio-ground text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                          >
                            <Banknote size={13} aria-hidden="true" />
                            <span>Mark Paid</span>
                          </button>
                        )}

                        <select
                          aria-label={`Order #${order.id} fulfillment status`}
                          disabled={isBusy}
                          value={currentStatus}
                          onChange={(e) => handleOrderStatusChange(order.id, e.target.value)}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-studio-border bg-studio-ground text-xs font-bold text-studio-ink cursor-pointer disabled:opacity-45"
                        >
                          {ORDER_STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>

                        {currentStatus === 'DELIVERED' && (
                          <CheckCircle2 size={16} className="text-[#10B981]" aria-hidden="true" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminShopPage() {
  return (
    <RequireAuth
      allowedRoles={['ADMIN']}
      redirectTo="/admin"
      deniedMessage="Shop inventory is managed exclusively by 22Yards Super Admins. Visit Pro Shop to order gear for your arena."
    >
      <AdminShopContent />
    </RequireAuth>
  );
}
