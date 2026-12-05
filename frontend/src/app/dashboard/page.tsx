"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';
import { useUndoStore } from '@/store/useUndoStore';
import apiClient, { extractApiError, fetchAllPages } from '@/lib/apiClient';
import { Booking, Order, OwnerStatsData } from '@/types';
import { formatPKR, formatSlotRange } from '@/lib/format';
import {
  canPlayerCancelBookingPkt,
  isBookingInsideCancelLockPkt,
} from '@/lib/slots';
import { toast } from '@/store/useToastStore';
import {
  LayoutDashboard,
  CalendarDays,
  ShoppingBag,
  ArrowRight,
  Zap,
  LogOut,
  XCircle,
  Lock,
  User as UserIcon,
  Mail,
  Phone,
  Package,
  MapPin,
} from 'lucide-react';
import Link from 'next/link';
import RequireAuth from '@/components/auth/RequireAuth';
import WeatherWidget from '@/components/dashboard/WeatherWidget';
import UserStats from '@/components/dashboard/UserStats';
import OwnerStats from '@/components/dashboard/OwnerStats';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { EmptyState, InlineErrorState, SkeletonBlock } from '@/components/ui/StatePrimitives';

interface DashboardData {
  bookings: Booking[];
  orders: Order[];
  ownerStats?: OwnerStatsData;
}

function DashboardContent() {
  const router = useRouter();
  const { user, refreshToken, clearAuth } = useAuthStore();
  const scheduleUndo = useUndoStore((state) => state.scheduleUndo);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [pendingCancelIds, setPendingCancelIds] = useState<number[]>([]);
  const [cancelOrderTarget, setCancelOrderTarget] = useState<Order | null>(null);
  const [cancelOrderLoading, setCancelOrderLoading] = useState(false);
  const [activityView, setActivityView] = useState<'upcoming' | 'history' | 'orders'>('upcoming');

  const [userData, setUserData] = useState<DashboardData>({
    bookings: [],
    orders: [],
  });

  const handleLogout = async () => {
    try {
      await apiClient
        .post('/auth/logout/', refreshToken ? { refresh: refreshToken } : {})
        .catch(() => {});
    } finally {
      clearAuth();
      toast.info('Signed out successfully.');
      router.push('/');
    }
  };

  useEffect(() => {
    if (!user) return;
    let ignore = false;
    const isElevated = user.role === 'OWNER' || user.role === 'ADMIN';

    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        setFetchError('');
        const bookingEndpoint =
          activityView === 'orders'
            ? '/bookings/?scope=personal&view=upcoming'
            : `/bookings/?scope=personal&view=${activityView}`;

        const [bookingsRes, ordersRes, ownerBookings] = await Promise.all([
          apiClient.get(bookingEndpoint),
          apiClient.get('/orders/'),
          isElevated ? fetchAllPages<Booking>('/bookings/?scope=owner') : Promise.resolve([] as Booking[]),
        ]);

        if (ignore) return;

        const bookings: Booking[] = bookingsRes.data.results ?? bookingsRes.data;
        const orders: Order[] = ordersRes.data.results ?? ordersRes.data;

        let ownerStats: OwnerStatsData | undefined;
        if (isElevated) {
          const revenue = ownerBookings.reduce(
            (acc, b) => (b.status !== 'CANCELLED' ? acc + (parseFloat(b.total_price) || 0) : acc),
            0
          );
          ownerStats = {
            revenue,
            totalBookings: ownerBookings.length,
            unsettledPayments: ownerBookings.filter(
              (b) => b.status !== 'CANCELLED' && b.payment_status === 'PENDING'
            ).length,
          };
        }

        setUserData({ bookings, orders, ownerStats });
      } catch (err) {
        if (!ignore) {
          console.error('Dashboard fetch error:', err);
          setFetchError('Unable to load your bookings and order activity.');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    fetchDashboardData();
    return () => {
      ignore = true;
    };
  }, [user, activityView, retryKey]);

  const handleCancelWithUndo = (booking: Booking) => {
    setPendingCancelIds((prev) =>
      prev.includes(booking.id) ? prev : [...prev, booking.id]
    );

    const courtTitle = booking.court_details?.name || 'Cricket Court';
    const timeRange = formatSlotRange(booking.start_time, booking.end_time);

    scheduleUndo({
      message: `Cancelled ${courtTitle}`,
      detail: `${booking.date} · ${timeRange}`,
      durationMs: 6000,
      onUndo: () => {
        setPendingCancelIds((prev) => prev.filter((id) => id !== booking.id));
      },
      onCommit: async () => {
        try {
          await apiClient.post(`/bookings/${booking.id}/cancel/`);
          setUserData((prev) => ({
            ...prev,
            bookings: prev.bookings.map((b) =>
              b.id === booking.id
                ? {
                    ...b,
                    status: 'CANCELLED',
                    payment_status:
                      b.payment_status === 'PAID' ||
                      b.payment_status === 'COMPLETED' ||
                      b.payment_status === 'PARTIAL'
                        ? 'REFUNDED'
                        : 'CANCELLED',
                  }
                : b
            ),
          }));
          toast.success('Booking cancelled.');
        } catch (err: unknown) {
          toast.error(extractApiError(err, 'Could not cancel booking.'));
        } finally {
          setPendingCancelIds((prev) => prev.filter((id) => id !== booking.id));
        }
      },
    });
  };

  const confirmCancelOrder = async () => {
    if (!cancelOrderTarget) return;
    setCancelOrderLoading(true);
    try {
      const res = await apiClient.post(`/orders/${cancelOrderTarget.id}/cancel/`);
      const updatedOrder: Order | undefined = res.data;
      setUserData((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === cancelOrderTarget.id
            ? {
                ...o,
                ...(updatedOrder || {}),
                status: updatedOrder?.status ?? 'CANCELLED',
                payment_status:
                  updatedOrder?.payment_status ??
                  (o.payment_status === 'PAID' ? 'REFUNDED' : 'CANCELLED'),
              }
            : o
        ),
      }));
      toast.success(`Order #${cancelOrderTarget.id} cancelled and stock restored.`);
      setCancelOrderTarget(null);
    } catch (err: unknown) {
      toast.error(extractApiError(err, 'Could not cancel order.'));
    } finally {
      setCancelOrderLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-studio-ground">
        <div className="container mx-auto max-w-6xl px-4 py-8 space-y-8">
          <div className="flex justify-between items-center">
            <div className="space-y-2">
              <SkeletonBlock className="h-9 w-64" />
              <SkeletonBlock className="h-4 w-80" />
            </div>
            <SkeletonBlock className="h-10 w-28 rounded-xl" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-1 space-y-6">
              <SkeletonBlock className="h-20 rounded-2xl" />
              <SkeletonBlock className="h-52 rounded-2xl" />
            </div>
            <div className="lg:col-span-2 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <SkeletonBlock className="h-44 rounded-2xl" />
                <SkeletonBlock className="h-44 rounded-2xl" />
              </div>
              <SkeletonBlock className="h-64 rounded-2xl" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isElevated = user?.role === 'OWNER' || user?.role === 'ADMIN';
  const portalTitle = user?.role === 'ADMIN' ? 'Admin Portal' : 'Owner Portal';

  return (
    <div className="min-h-screen bg-studio-ground">
      <ConfirmModal
        isOpen={Boolean(cancelOrderTarget)}
        title="Cancel Gear Order"
        description={`Cancel Order #${cancelOrderTarget?.id ?? ''}? All reserved items will be returned to pro shop stock immediately.`}
        confirmLabel="Cancel Order"
        cancelLabel="Keep Order"
        variant="danger"
        loading={cancelOrderLoading}
        onConfirm={confirmCancelOrder}
        onCancel={() => setCancelOrderTarget(null)}
      />

      <div className="container mx-auto max-w-6xl px-4 py-8">
        <header className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-black text-studio-ink tracking-tight">
              Welcome back, {user?.username ?? 'Player'}
            </h1>
            <p className="text-sm text-studio-secondary mt-1">
              {isElevated
                ? 'Manage your arenas, bookings, and match revenue from one console.'
                : 'Track your upcoming pitch slots, match history, and gear orders.'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-studio-surface hover:bg-studio-danger/10 text-studio-secondary hover:text-studio-danger font-bold text-sm transition-colors border border-studio-border hover:border-studio-danger/30 cursor-pointer"
          >
            <LogOut size={16} aria-hidden="true" />
            <span>Log Out</span>
          </button>
        </header>

        {fetchError ? (
          <InlineErrorState
            title="Could not load dashboard"
            message={fetchError}
            onRetry={() => setRetryKey((k) => k + 1)}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left Column */}
            <div className="lg:col-span-1 space-y-6">
              {/* Profile Summary */}
              <div className="bg-studio-surface border border-studio-border shadow-sm p-5 rounded-2xl space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2.5 bg-studio-muted border border-studio-border rounded-xl text-turf-text shrink-0">
                      <UserIcon size={18} aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-studio-ink truncate">
                        {user?.first_name || user?.last_name
                          ? `${user?.first_name ?? ''} ${user?.last_name ?? ''}`.trim()
                          : user?.username}
                      </p>
                      <p className="text-xs text-studio-subtle truncate">@{user?.username}</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-md bg-turf-lime/15 text-turf-text border border-turf-lime/35 text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                    {user?.role || 'USER'}
                  </span>
                </div>
                <div className="pt-3 border-t border-studio-border/80 space-y-1.5 text-xs text-studio-secondary">
                  <div className="flex items-center gap-2 truncate">
                    <Mail size={13} className="text-studio-subtle shrink-0" aria-hidden="true" />
                    <span className="truncate">{user?.email || 'No email on file'}</span>
                  </div>
                  <div className="flex items-center gap-2 tabular-nums">
                    <Phone size={13} className="text-studio-subtle shrink-0" aria-hidden="true" />
                    <span>{user?.phone_number || 'Add phone at checkout'}</span>
                  </div>
                </div>
              </div>

              <WeatherWidget />

              <div className="bg-studio-surface border border-studio-border shadow-sm p-6 rounded-2xl">
                <h3 className="text-base font-extrabold text-studio-ink mb-4 flex items-center gap-2">
                  <Zap size={18} className="text-turf-text" aria-hidden="true" />
                  <span>Quick Actions</span>
                </h3>
                <div className="grid grid-cols-1 gap-2.5">
                  <Link
                    href="/courts"
                    className="flex items-center justify-between p-3.5 bg-turf-lime hover:bg-turf-lime-hover active:bg-turf-lime-active text-turf-ink transition-colors rounded-xl group font-extrabold text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <CalendarDays size={17} aria-hidden="true" />
                      <span>Book a Court</span>
                    </div>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                  <Link
                    href="/shop"
                    className="flex items-center justify-between p-3.5 bg-studio-muted hover:bg-studio-ground border border-studio-border hover:border-studio-border-strong text-studio-ink transition-colors rounded-xl group font-bold text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <ShoppingBag size={17} className="text-turf-text" aria-hidden="true" />
                      <span>Shop Gear</span>
                    </div>
                    <ArrowRight
                      size={15}
                      className="text-studio-subtle group-hover:text-studio-ink transition-colors"
                      aria-hidden="true"
                    />
                  </Link>
                  {isElevated && (
                    <Link
                      href="/admin"
                      className="flex items-center justify-between p-3.5 bg-studio-muted hover:bg-studio-ground border border-studio-border hover:border-studio-border-strong text-studio-ink transition-colors rounded-xl group font-bold text-sm"
                    >
                      <div className="flex items-center gap-3">
                        <LayoutDashboard size={17} className="text-turf-text" aria-hidden="true" />
                        <span>{portalTitle}</span>
                      </div>
                      <ArrowRight
                        size={15}
                        className="text-studio-subtle group-hover:text-studio-ink transition-colors"
                        aria-hidden="true"
                      />
                    </Link>
                  )}
                </div>
              </div>
            </div>

            {/* Right Column */}
            <div className="lg:col-span-2 space-y-6">
              {isElevated ? (
                <OwnerStats
                  revenue={userData.ownerStats?.revenue ?? 0}
                  totalBookings={userData.ownerStats?.totalBookings ?? 0}
                  unsettledPayments={userData.ownerStats?.unsettledPayments ?? 0}
                />
              ) : (
                <UserStats bookings={userData.bookings} orders={userData.orders} />
              )}

              <div className="bg-studio-surface border border-studio-border shadow-sm p-6 sm:p-7 rounded-2xl">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                  <h3 className="text-xl font-extrabold text-studio-ink tracking-tight">
                    Your Activity
                  </h3>
                  <div className="flex gap-1 bg-studio-muted border border-studio-border p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setActivityView('upcoming')}
                      aria-pressed={activityView === 'upcoming'}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        activityView === 'upcoming'
                          ? 'bg-turf-lime text-turf-ink font-extrabold'
                          : 'text-studio-secondary hover:text-studio-ink'
                      }`}
                    >
                      Upcoming
                    </button>
                    <button
                      type="button"
                      onClick={() => setActivityView('history')}
                      aria-pressed={activityView === 'history'}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        activityView === 'history'
                          ? 'bg-turf-lime text-turf-ink font-extrabold'
                          : 'text-studio-secondary hover:text-studio-ink'
                      }`}
                    >
                      History
                    </button>
                    <button
                      type="button"
                      onClick={() => setActivityView('orders')}
                      aria-pressed={activityView === 'orders'}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        activityView === 'orders'
                          ? 'bg-turf-lime text-turf-ink font-extrabold'
                          : 'text-studio-secondary hover:text-studio-ink'
                      }`}
                    >
                      Orders ({userData.orders.length})
                    </button>
                  </div>
                </div>

                {activityView === 'orders' ? (
                  <div className="space-y-3">
                    {userData.orders.length === 0 ? (
                      <EmptyState
                        icon={<Package size={22} aria-hidden="true" />}
                        title="No gear orders yet"
                        description="Equip yourself with English willow bats, tape balls, and protective gear from our pro shop."
                        actionLabel="Browse Shop"
                        actionHref="/shop"
                        className="bg-studio-ground/40"
                      />
                    ) : (
                      userData.orders.map((order) => {
                        const orderStatus = order.status ?? 'PENDING';
                        const isPickup = order.fulfillment_type === 'PICKUP';
                        const canCancelOrder = orderStatus === 'PENDING';

                        return (
                          <div
                            key={order.id}
                            className="p-4 bg-studio-ground border border-studio-border rounded-xl space-y-2.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5">
                                <div className="p-2 bg-studio-muted border border-studio-border text-turf-text rounded-lg">
                                  <Package size={16} aria-hidden="true" />
                                </div>
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="font-bold text-sm text-studio-ink tabular-nums">
                                      Order #{order.id}
                                    </p>
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-studio-muted border border-studio-border text-[10px] font-bold text-studio-secondary">
                                      <MapPin size={10} aria-hidden="true" />
                                      <span>
                                        {isPickup
                                          ? `Arena Pickup · ${order.pickup_court_name || 'Counter'}`
                                          : 'Home Delivery'}
                                      </span>
                                    </span>
                                  </div>
                                  <p className="text-xs text-studio-subtle tabular-nums mt-0.5">
                                    {order.created_at ? order.created_at.slice(0, 10) : ''} · {order.total_items} item{order.total_items === 1 ? '' : 's'}
                                  </p>
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-extrabold text-studio-ink tabular-nums">
                                  {formatPKR(order.total_amount)}
                                </span>
                                <span
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold uppercase tracking-wider border ${
                                    orderStatus === 'CANCELLED'
                                      ? 'bg-studio-danger/10 text-studio-danger border-studio-danger/30'
                                      : orderStatus === 'DELIVERED' || orderStatus === 'CONFIRMED'
                                      ? 'bg-[#10B981]/15 text-[#047857] dark:text-[#34D399] border-[#10B981]/35'
                                      : 'bg-studio-muted text-studio-ink border-studio-border'
                                  }`}
                                >
                                  {orderStatus}
                                </span>
                                <span
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold uppercase tracking-wider border ${
                                    order.payment_status === 'PAID'
                                      ? 'bg-[#10B981]/15 text-[#047857] dark:text-[#34D399] border-[#10B981]/35'
                                      : order.payment_status === 'FAILED' ||
                                        order.payment_status === 'CANCELLED' ||
                                        order.payment_status === 'REFUNDED'
                                      ? 'bg-studio-danger/10 text-studio-danger border-studio-danger/30'
                                      : 'bg-studio-warning/10 text-studio-warning border-studio-warning/30'
                                  }`}
                                >
                                  {order.payment_status}
                                </span>
                                {canCancelOrder && (
                                  <button
                                    type="button"
                                    onClick={() => setCancelOrderTarget(order)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-studio-muted hover:bg-studio-danger/10 text-studio-secondary hover:text-studio-danger border border-studio-border hover:border-studio-danger/30 text-xs font-bold transition-colors cursor-pointer"
                                  >
                                    <XCircle size={13} aria-hidden="true" />
                                    <span>Cancel Order</span>
                                  </button>
                                )}
                              </div>
                            </div>
                            {order.items && order.items.length > 0 && (
                              <div className="text-xs text-studio-secondary flex flex-wrap gap-x-4 gap-y-1 pt-2 border-t border-studio-border/60">
                                {order.items.map((item) => (
                                  <span key={item.id} className="tabular-nums">
                                    {item.product_name} × {item.quantity}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {userData.bookings.length === 0 ? (
                      <EmptyState
                        icon={<CalendarDays size={22} aria-hidden="true" />}
                        title={
                          activityView === 'upcoming'
                            ? 'No upcoming matches'
                            : 'No past bookings yet'
                        }
                        description={
                          activityView === 'upcoming'
                            ? 'Reserve a turf pitch in seconds to see your upcoming match schedule here.'
                            : 'Completed and cancelled bookings will appear in your history log.'
                        }
                        actionLabel={
                          activityView === 'upcoming' ? 'Book a Court' : 'View Upcoming'
                        }
                        actionHref={activityView === 'upcoming' ? '/courts' : undefined}
                        onAction={
                          activityView === 'history'
                            ? () => setActivityView('upcoming')
                            : undefined
                        }
                        className="bg-studio-ground/40"
                      />
                    ) : (
                      userData.bookings.slice(0, 6).map((booking) => {
                        const isPendingCancel = pendingCancelIds.includes(booking.id);
                        const displayStatus = isPendingCancel ? 'CANCELLING' : booking.status;
                        const isActiveState =
                          booking.status === 'CONFIRMED' || booking.status === 'PENDING';
                        const canCancel =
                          isActiveState &&
                          canPlayerCancelBookingPkt(booking) &&
                          !isPendingCancel;
                        const isInsideCancelLock =
                          isActiveState &&
                          !canCancel &&
                          !isPendingCancel &&
                          isBookingInsideCancelLockPkt(booking);

                        return (
                          <div
                            key={booking.id}
                            className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border border-studio-border rounded-xl transition-colors ${
                              isPendingCancel
                                ? 'bg-studio-muted/30 opacity-60'
                                : 'bg-studio-ground hover:border-studio-border-strong'
                            }`}
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              <div className="p-2.5 bg-studio-muted border border-studio-border text-turf-text rounded-xl shrink-0">
                                <CalendarDays size={17} aria-hidden="true" />
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-sm text-studio-ink truncate">
                                  {booking.court_details?.name || 'Cricket Court'}
                                </p>
                                <p className="text-xs text-studio-secondary tabular-nums mt-0.5">
                                  {booking.date} · {formatSlotRange(booking.start_time, booking.end_time)}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 shrink-0">
                              <span className="text-sm font-extrabold text-studio-ink tabular-nums">
                                {formatPKR(booking.total_price)}
                              </span>

                              <span
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold uppercase tracking-wider border ${
                                  displayStatus === 'CONFIRMED'
                                    ? 'bg-[#10B981]/15 text-[#047857] dark:text-[#34D399] border-[#10B981]/35'
                                    : displayStatus === 'COMPLETED'
                                    ? 'bg-studio-muted text-studio-ink border-studio-border'
                                    : displayStatus === 'CANCELLED' || displayStatus === 'CANCELLING'
                                    ? 'bg-studio-danger/10 text-studio-danger border-studio-danger/30'
                                    : 'bg-studio-warning/10 text-studio-warning border-studio-warning/30'
                                }`}
                              >
                                {displayStatus}
                              </span>

                              {canCancel && (
                                <button
                                  type="button"
                                  onClick={() => handleCancelWithUndo(booking)}
                                  aria-label={`Cancel booking at ${booking.court_details?.name || 'court'}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-studio-muted hover:bg-studio-danger/10 text-studio-secondary hover:text-studio-danger border border-studio-border hover:border-studio-danger/30 text-xs font-bold transition-colors cursor-pointer"
                                >
                                  <XCircle size={13} aria-hidden="true" />
                                  <span>Cancel</span>
                                </button>
                              )}

                              {isInsideCancelLock && (
                                <button
                                  type="button"
                                  disabled
                                  title="Cannot cancel within 2 hours of match start in PKT."
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-studio-muted/60 text-studio-subtle border border-studio-border text-xs font-bold cursor-not-allowed opacity-80"
                                >
                                  <Lock size={12} aria-hidden="true" />
                                  <span>Locked (&lt;2h to match)</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <RequireAuth>
      <DashboardContent />
    </RequireAuth>
  );
}
