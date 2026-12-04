"use client";

import React, { useEffect } from 'react';
import { X, Plus, Minus, Trash2, ShoppingBag } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCartStore } from '@/store/useCartStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useUndoStore } from '@/store/useUndoStore';
import { toast } from '@/store/useToastStore';
import { formatPKR, getMediaUrl } from '@/lib/format';
import { CartItem } from '@/types';
import { EmptyState } from '@/components/ui/StatePrimitives';

export default function CartDrawer({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const router = useRouter();
  const { user } = useAuthStore();
  const { items, updateQuantity, removeItem, restoreItem, getTotalPrice } = useCartStore();
  const scheduleUndo = useUndoStore((state) => state.scheduleUndo);

  useEffect(() => {
    if (!isOpen) return;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const handleRemoveWithUndo = (item: CartItem, index: number) => {
    const snapshot: CartItem = { product: item.product, quantity: item.quantity };
    removeItem(item.product.id);
    scheduleUndo({
      message: `Removed ${item.product.name}`,
      detail: `${item.quantity} × ${formatPKR(item.product.price)}`,
      durationMs: 6000,
      onUndo: () => {
        restoreItem(snapshot, index);
      },
    });
  };

  const handleCheckout = () => {
    onClose();
    if (!user) {
      toast.info('Sign in to complete checkout — your cart is saved.');
      router.push('/login?next=/checkout');
      return;
    }
    router.push('/checkout');
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] overflow-hidden overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart"
    >
      <div
        className="absolute inset-0 bg-black/60 transition-opacity"
        onClick={onClose}
      />
      <div className="absolute inset-y-0 right-0 max-w-md w-full bg-studio-surface border-l border-studio-border shadow-2xl flex flex-col">
        <div className="p-6 border-b border-studio-border flex justify-between items-center">
          <h2 className="text-xl font-extrabold text-studio-ink flex items-center gap-2.5 tracking-tight">
            <ShoppingBag size={20} className="text-turf-text" aria-hidden="true" />
            <span>Your Cart</span>
            {items.length > 0 && (
              <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-studio-muted border border-studio-border text-studio-secondary tabular-nums">
                {items.reduce((sum, i) => sum + i.quantity, 0)}
              </span>
            )}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart drawer"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center hover:bg-studio-muted rounded-xl text-studio-secondary hover:text-studio-ink transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-turf-lime focus-visible:outline-none"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {items.length === 0 ? (
            <div className="h-full flex items-center justify-center">
              <EmptyState
                icon={<ShoppingBag size={24} aria-hidden="true" />}
                title="Your cart is empty"
                description="Add certified bats, tape balls, or protective gear to get match-ready."
                actionLabel="Browse Pro Shop"
                actionHref="/shop"
                onAction={onClose}
                className="w-full border-none bg-transparent p-4"
              />
            </div>
          ) : (
            <div className="space-y-4">
              {items.map((item, idx) => {
                const atStockLimit =
                  typeof item.product.stock === 'number' &&
                  item.product.stock > 0 &&
                  item.quantity >= item.product.stock;

                return (
                  <div
                    key={item.product.id}
                    className="flex gap-4 p-4 bg-studio-muted border border-studio-border rounded-2xl"
                  >
                    <div className="w-20 h-20 bg-studio-surface rounded-xl overflow-hidden shrink-0 border border-studio-border">
                      <img
                        src={getMediaUrl(item.product.main_image)}
                        alt={item.product.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 flex flex-col justify-between min-w-0">
                      <div className="flex justify-between items-start gap-2">
                        <div className="min-w-0">
                          <h4 className="font-bold text-sm text-studio-ink line-clamp-1">
                            {item.product.name}
                          </h4>
                          <p className="text-xs font-bold text-turf-text tabular-nums mt-0.5">
                            {formatPKR(item.product.price)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveWithUndo(item, idx)}
                          aria-label={`Remove ${item.product.name} from cart`}
                          className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-studio-subtle hover:text-studio-danger hover:bg-studio-danger/10 transition-colors cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-turf-lime focus-visible:outline-none"
                        >
                          <Trash2 size={16} aria-hidden="true" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between mt-3">
                        <div className="flex items-center gap-1 bg-studio-surface border border-studio-border rounded-xl p-1">
                          <button
                            type="button"
                            onClick={() => {
                              if (item.quantity <= 1) {
                                handleRemoveWithUndo(item, idx);
                              } else {
                                updateQuantity(item.product.id, item.quantity - 1);
                              }
                            }}
                            aria-label={`Decrease quantity of ${item.product.name}`}
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center hover:bg-studio-muted rounded-lg text-studio-ink transition-colors cursor-pointer active:scale-95 focus-visible:ring-2 focus-visible:ring-turf-lime focus-visible:outline-none"
                          >
                            <Minus size={14} aria-hidden="true" />
                          </button>
                          <span className="text-xs font-bold w-6 text-center tabular-nums text-studio-ink">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={atStockLimit}
                            onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                            aria-label={`Increase quantity of ${item.product.name}`}
                            title={atStockLimit ? `Max stock (${item.product.stock}) reached` : 'Increase quantity'}
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center hover:bg-studio-muted rounded-lg text-studio-ink transition-colors cursor-pointer active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-turf-lime focus-visible:outline-none"
                          >
                            <Plus size={14} aria-hidden="true" />
                          </button>
                        </div>
                        <p className="text-sm font-extrabold text-studio-ink tabular-nums">
                          {formatPKR((parseFloat(item.product.price) || 0) * item.quantity)}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 bg-studio-surface border-t border-studio-border space-y-5">
            <div className="space-y-2">
              <div className="flex justify-between text-sm text-studio-secondary">
                <span>Subtotal</span>
                <span className="tabular-nums font-medium">{formatPKR(getTotalPrice())}</span>
              </div>
              <div className="flex justify-between text-sm text-studio-secondary">
                <span>Shipping</span>
                <span className="text-turf-text font-bold">Free</span>
              </div>
              <div className="flex justify-between text-lg font-extrabold text-studio-ink pt-2.5 border-t border-studio-border">
                <span>Total</span>
                <span className="tabular-nums">{formatPKR(getTotalPrice())}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCheckout}
              className="block w-full min-h-[44px] py-3.5 bg-turf-lime hover:bg-turf-lime-hover active:bg-turf-lime-active text-turf-ink text-center text-sm font-extrabold rounded-xl transition-colors shadow-sm cursor-pointer focus-visible:ring-2 focus-visible:ring-turf-lime focus-visible:outline-none"
            >
              {user ? 'Proceed to Checkout' : 'Sign In to Checkout'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
