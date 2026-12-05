"use client";

import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import {
  ShoppingBag,
  ArrowLeft,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Truck,
  MapPin,
} from 'lucide-react';
import apiClient, { extractApiError, fetchAllPages } from '@/lib/apiClient';
import { useCartStore } from '@/store/useCartStore';
import { useAuthStore } from '@/store/useAuthStore';
import { toast } from '@/store/useToastStore';
import { formatPKR } from '@/lib/format';
import { Court } from '@/types';
import Link from 'next/link';
import { EmptyState, SkeletonBlock } from '@/components/ui/StatePrimitives';

const CHECKOUT_DRAFT_KEY = 'pending-checkout-draft';
const emptySubscribe = () => () => {};

export default function CheckoutPage() {
  const router = useRouter();
  const { user, hasHydrated: authHydrated } = useAuthStore();
  const {
    items,
    hasHydrated: cartHydrated,
    getTotalPrice,
    clearCart,
  } = useCartStore();
  const [step, setStep] = useState<'details' | 'success'>('details');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [courts, setCourts] = useState<Court[]>([]);
  const [courtsLoading, setCourtsLoading] = useState(true);
  const [phoneOverride, setPhoneOverride] = useState<string | null>(null);
  const [addressOverride, setAddressOverride] = useState<string | null>(null);
  const [fulfillmentOverride, setFulfillmentOverride] = useState<'DELIVERY' | 'PICKUP' | null>(null);
  const [pickupCourtOverride, setPickupCourtOverride] = useState<string | null>(null);

  const rawDraft = useSyncExternalStore(
    emptySubscribe,
    () => sessionStorage.getItem(CHECKOUT_DRAFT_KEY),
    () => null
  );

  const draft = useMemo(() => {
    if (!rawDraft) return null;
    try {
      return JSON.parse(rawDraft) as {
        phone?: string;
        address?: string;
        fulfillmentType?: 'DELIVERY' | 'PICKUP';
        pickupCourtId?: string;
      };
    } catch {
      return null;
    }
  }, [rawDraft]);

  const phone = phoneOverride ?? draft?.phone ?? (authHydrated ? user?.phone_number : '') ?? '';
  const address = addressOverride ?? draft?.address ?? '';
  const fulfillmentType: 'DELIVERY' | 'PICKUP' =
    fulfillmentOverride ?? draft?.fulfillmentType ?? 'DELIVERY';
  const pickupCourtId = pickupCourtOverride ?? draft?.pickupCourtId ?? '';

  useEffect(() => {
    let ignore = false;
    fetchAllPages<Court>('/courts/')
      .then((list) => {
        if (!ignore) setCourts(list);
      })
      .catch(() => {
        if (!ignore) setCourts([]);
      })
      .finally(() => {
        if (!ignore) setCourtsLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, []);

  const saveDraftAndGoToLogin = () => {
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem(
          CHECKOUT_DRAFT_KEY,
          JSON.stringify({
            phone: phone.trim(),
            address: address.trim(),
            fulfillmentType,
            pickupCourtId,
          })
        );
      } catch {
        // Ignore storage errors
      }
    }
    toast.info('Sign in to place your order — your cart & details are saved.');
    router.push('/login?next=/checkout');
  };

  const handleOrderCreation = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) {
      saveDraftAndGoToLogin();
      return;
    }

    if (fulfillmentType === 'PICKUP' && !pickupCourtId) {
      setError('Please select an arena for counter pickup.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const orderItems = items.map((item) => ({
        product_id: item.product.id,
        quantity: item.quantity,
      }));

      const payload =
        fulfillmentType === 'PICKUP'
          ? {
              items: orderItems,
              fulfillment_type: 'PICKUP',
              pickup_court: Number(pickupCourtId),
              contact_phone: phone.trim(),
              shipping_address: '',
            }
          : {
              items: orderItems,
              fulfillment_type: 'DELIVERY',
              contact_phone: phone.trim(),
              shipping_address: `${address.trim()} | Phone: ${phone.trim()}`,
            };

      await apiClient.post('/orders/', payload);

      clearCart();
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem(CHECKOUT_DRAFT_KEY);
      }
      toast.success(
        fulfillmentType === 'PICKUP'
          ? 'Your gear order is confirmed for Arena Counter Pickup.'
          : 'Your gear order has been placed.'
      );
      setStep('success');
    } catch (err: unknown) {
      const msg = extractApiError(err, 'Order creation failed. Please try again.');
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  if (!cartHydrated || !authHydrated) {
    return (
      <div className="min-h-screen bg-studio-ground py-10 px-4">
        <div className="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
          <SkeletonBlock className="lg:col-span-2 h-80 rounded-2xl" />
          <SkeletonBlock className="h-64 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (step === 'success') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 text-center space-y-6 bg-studio-ground">
        <div className="p-5 bg-studio-surface border border-studio-border shadow-sm text-turf-text rounded-2xl">
          <CheckCircle2 size={52} aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-3xl sm:text-4xl font-black text-studio-ink tracking-tight mb-2">
            Order Placed
          </h1>
          <p className="text-sm text-studio-secondary max-w-md">
            Your gear is confirmed and being prepared for dispatch.
          </p>
        </div>
        <Link
          href="/dashboard"
          className="px-7 py-3.5 bg-turf-lime hover:bg-turf-lime-hover text-turf-ink text-sm font-extrabold rounded-xl transition-colors"
        >
          Back to Dashboard
        </Link>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-studio-ground">
        <div className="max-w-md w-full">
          <EmptyState
            icon={<ShoppingBag size={26} aria-hidden="true" />}
            title="Your cart is empty"
            description="Add cricket bats, balls, or protective gear before proceeding to checkout."
            actionLabel="Go to Shop"
            actionHref="/shop"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-studio-ground py-10 px-4">
      <div className="max-w-4xl mx-auto">
        <Link
          href="/shop"
          className="inline-flex items-center gap-1.5 min-h-[44px] px-2 -ml-2 rounded-lg text-sm text-studio-secondary hover:text-studio-ink mb-6 transition-colors font-semibold focus-visible:ring-2 focus-visible:ring-turf-lime focus-visible:outline-none"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to Shop</span>
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Checkout Form */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-studio-surface border border-studio-border shadow-sm p-6 sm:p-8 rounded-2xl">
              <h1 className="text-2xl font-extrabold text-studio-ink mb-6 flex items-center gap-2.5 tracking-tight">
                <CreditCard size={22} className="text-turf-text" aria-hidden="true" />
                <span>Fulfillment &amp; Details</span>
              </h1>

              {!user && (
                <div className="mb-6 p-4 rounded-xl bg-studio-muted border border-studio-border flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold text-studio-ink">Sign in required to place order</p>
                    <p className="text-xs text-studio-secondary">Your cart and delivery details stay saved across sign-in.</p>
                  </div>
                  <button
                    type="button"
                    onClick={saveDraftAndGoToLogin}
                    className="min-h-[44px] px-4 py-2 bg-turf-lime hover:bg-turf-lime-hover text-turf-ink rounded-xl text-xs font-extrabold transition-colors flex-shrink-0 cursor-pointer focus-visible:ring-2 focus-visible:ring-turf-lime focus-visible:outline-none"
                  >
                    Sign In
                  </button>
                </div>
              )}

              <form onSubmit={handleOrderCreation} className="space-y-5">
                <div className="space-y-2">
                  <span className="block text-sm font-bold text-studio-ink">
                    Fulfillment Method
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Fulfillment Method">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={fulfillmentType === 'DELIVERY'}
                      onClick={() => setFulfillmentOverride('DELIVERY')}
                      className={`min-h-[60px] p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                        fulfillmentType === 'DELIVERY'
                          ? 'bg-turf-lime/12 border-turf-lime text-studio-ink ring-1 ring-turf-lime/50'
                          : 'bg-studio-ground border-studio-border text-studio-secondary hover:border-studio-border-strong'
                      }`}
                    >
                      <div
                        className={`p-2 rounded-lg shrink-0 ${
                          fulfillmentType === 'DELIVERY'
                            ? 'bg-turf-lime text-turf-ink'
                            : 'bg-studio-muted text-studio-subtle'
                        }`}
                      >
                        <Truck size={16} aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-studio-ink">Home Delivery</p>
                        <p className="text-[11px] text-studio-secondary mt-0.5">
                          Delivered directly to your door
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="radio"
                      aria-checked={fulfillmentType === 'PICKUP'}
                      onClick={() => setFulfillmentOverride('PICKUP')}
                      className={`min-h-[60px] p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                        fulfillmentType === 'PICKUP'
                          ? 'bg-turf-lime/12 border-turf-lime text-studio-ink ring-1 ring-turf-lime/50'
                          : 'bg-studio-ground border-studio-border text-studio-secondary hover:border-studio-border-strong'
                      }`}
                    >
                      <div
                        className={`p-2 rounded-lg shrink-0 ${
                          fulfillmentType === 'PICKUP'
                            ? 'bg-turf-lime text-turf-ink'
                            : 'bg-studio-muted text-studio-subtle'
                        }`}
                      >
                        <MapPin size={16} aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-studio-ink">
                          Arena Counter Pickup · PKR 0
                        </p>
                        <p className="text-[11px] text-studio-secondary mt-0.5">
                          Collect gear at your match arena
                        </p>
                      </div>
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="checkout-phone" className="block text-sm font-bold text-studio-ink">
                    Phone Number
                  </label>
                  <input
                    id="checkout-phone"
                    name="phone"
                    required={Boolean(user)}
                    value={phone}
                    onChange={(e) => setPhoneOverride(e.target.value)}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink tabular-nums placeholder:text-studio-subtle hover:border-studio-border-strong focus-visible:ring-2 focus-visible:ring-turf-lime focus-visible:border-turf-lime focus-visible:outline-none transition-colors"
                    placeholder="03xx-xxxxxxx"
                  />
                </div>

                {fulfillmentType === 'PICKUP' ? (
                  <div className="space-y-2">
                    <label htmlFor="checkout-pickup-court" className="block text-sm font-bold text-studio-ink">
                      Pickup Arena Counter
                    </label>
                    <select
                      id="checkout-pickup-court"
                      name="pickup_court"
                      required={Boolean(user)}
                      disabled={courtsLoading}
                      value={pickupCourtId}
                      onChange={(e) => setPickupCourtOverride(e.target.value)}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink hover:border-studio-border-strong focus-visible:ring-2 focus-visible:ring-turf-lime focus-visible:border-turf-lime focus-visible:outline-none transition-colors"
                    >
                      <option value="">
                        {courtsLoading ? 'Loading active arenas...' : 'Select an arena counter'}
                      </option>
                      {courts.map((court) => (
                        <option key={court.id} value={String(court.id)}>
                          {court.name} — {court.city}
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-studio-subtle">
                      Pick up directly from the arena front desk before your match. Zero shipping fee.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <label htmlFor="checkout-address" className="block text-sm font-bold text-studio-ink">
                      Delivery Address
                    </label>
                    <textarea
                      id="checkout-address"
                      name="address"
                      required={Boolean(user)}
                      rows={3}
                      value={address}
                      onChange={(e) => setAddressOverride(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink placeholder:text-studio-subtle hover:border-studio-border-strong focus-visible:ring-2 focus-visible:ring-turf-lime focus-visible:border-turf-lime focus-visible:outline-none transition-colors"
                      placeholder="House #, Street, Area, City"
                    />
                  </div>
                )}

                {error && (
                  <div role="alert" className="flex items-center gap-2 p-3.5 bg-studio-danger/10 text-studio-danger rounded-xl text-xs font-semibold border border-studio-danger/30">
                    <AlertCircle size={16} aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  aria-busy={loading}
                  className="w-full min-h-[44px] py-3.5 bg-turf-lime hover:bg-turf-lime-hover active:bg-turf-lime-active text-turf-ink text-sm font-extrabold rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer tabular-nums focus-visible:ring-2 focus-visible:ring-turf-lime focus-visible:outline-none"
                >
                  {loading ? (
                    <Loader2 className="animate-spin" size={18} aria-hidden="true" />
                  ) : user ? (
                    `Confirm Order · ${formatPKR(getTotalPrice())}`
                  ) : (
                    `Sign In to Place Order · ${formatPKR(getTotalPrice())}`
                  )}
                </button>
              </form>
            </div>
          </div>

          {/* Order Summary */}
          <div className="space-y-6">
            <div className="bg-studio-surface border border-studio-border shadow-sm p-6 rounded-2xl">
              <h2 className="text-lg font-extrabold text-studio-ink mb-5 tracking-tight">
                Order Summary
              </h2>
              <div className="space-y-3 mb-5">
                {items.map((item) => (
                  <div key={item.product.id} className="flex justify-between gap-2 text-xs">
                    <span className="text-studio-secondary line-clamp-1">
                      {item.product.name} <span className="tabular-nums">× {item.quantity}</span>
                    </span>
                    <span className="font-bold text-studio-ink tabular-nums shrink-0">
                      {formatPKR((parseFloat(item.product.price) || 0) * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="pt-4 border-t border-studio-border space-y-2">
                <div className="flex justify-between text-xs text-studio-secondary">
                  <span>Subtotal</span>
                  <span className="tabular-nums font-medium">{formatPKR(getTotalPrice())}</span>
                </div>
                <div className="flex justify-between text-xs text-studio-secondary">
                  <span>{fulfillmentType === 'PICKUP' ? 'Arena Pickup' : 'Shipping'}</span>
                  <span className="text-turf-text font-bold">
                    {fulfillmentType === 'PICKUP' ? 'Free (PKR 0)' : 'Free'}
                  </span>
                </div>
                <div className="flex justify-between text-lg font-extrabold text-studio-ink pt-2 border-t border-studio-border">
                  <span>Total</span>
                  <span className="tabular-nums">{formatPKR(getTotalPrice())}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
