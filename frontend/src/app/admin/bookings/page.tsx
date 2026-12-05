"use client";

import React, { useState, useEffect } from 'react';
import { useAuthStore } from '@/store/useAuthStore';
import { useUndoStore } from '@/store/useUndoStore';
import apiClient, { extractApiError, fetchAllPages } from '@/lib/apiClient';
import {
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  Phone,
  Search,
  Building2,
  Banknote,
} from 'lucide-react';
import { formatPKR, formatSlotRange } from '@/lib/format';
import { isBookingBeforeEndPkt } from '@/lib/slots';
import { toast } from '@/store/useToastStore';
import { Booking } from '@/types';
import RequireAuth from '@/components/auth/RequireAuth';
import AdminPortalNav from '@/components/admin/AdminPortalNav';
import { EmptyState, InlineErrorState, SkeletonBlock } from '@/components/ui/StatePrimitives';

function AdminBookingsContent() {
  const { user } = useAuthStore();
  const scheduleUndo = useUndoStore((state) => state.scheduleUndo);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED'>('ALL');
  const [search, setSearch] = useState('');
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [pendingCancelIds, setPendingCancelIds] = useState<number[]>([]);

  useEffect(() => {
    if (!user) return;
    let ignore = false;

    const loadBookings = async () => {
      try {
        setLoading(true);
        setFetchError('');
        const ownerBookings = await fetchAllPages<Booking>('/bookings/?scope=owner');
        if (ignore) return;
        setBookings(ownerBookings);
      } catch (err) {
        if (!ignore) {
          console.error('Failed to fetch bookings:', err);
          setFetchError('Failed to load bookings.');
          toast.error('Failed to load bookings.');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    loadBookings();

    return () => {
      ignore = true;
    };
  }, [user, retryKey]);

  const handleComplete = async (bookingId: number) => {
    try {
      setActionLoading(bookingId);
      await apiClient.post(`/bookings/${bookingId}/complete/`);
      toast.success('Booking marked as COMPLETED.');
      setBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, status: 'COMPLETED' } : b))
      );
    } catch (err: unknown) {
      toast.error(extractApiError(err, 'Failed to complete booking'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleMarkPaid = async (bookingId: number) => {
    try {
      setActionLoading(bookingId);
      await apiClient.post(`/bookings/${bookingId}/mark_paid/`);
      toast.success('Booking payment marked as PAID.');
      setBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, payment_status: 'PAID' } : b))
      );
    } catch (err: unknown) {
      toast.error(extractApiError(err, 'Failed to mark payment as paid'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleCancelWithUndo = (booking: Booking) => {
    setPendingCancelIds((prev) =>
      prev.includes(booking.id) ? prev : [...prev, booking.id]
    );

    scheduleUndo({
      message: `Cancelled booking #${booking.id}`,
      detail: `${booking.court_details?.name || `Court #${booking.court}`} · ${formatSlotRange(booking.start_time, booking.end_time)}`,
      durationMs: 6000,
      onUndo: () => {
        setPendingCancelIds((prev) => prev.filter((id) => id !== booking.id));
      },
      onCommit: async () => {
        try {
          await apiClient.post(`/bookings/${booking.id}/cancel/`);
          setBookings((prev) =>
            prev.map((b) =>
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
            )
          );
          toast.success('Booking cancelled.');
        } catch (err: unknown) {
          toast.error(extractApiError(err, 'Failed to cancel booking'));
        } finally {
          setPendingCancelIds((prev) => prev.filter((id) => id !== booking.id));
        }
      },
    });
  };

  const filteredBookings = bookings.filter((b) => {
    const matchesStatus = statusFilter === 'ALL' || b.status === statusFilter;
    const courtName = b.court_details?.name?.toLowerCase() || '';
    const contact = b.contact_number?.toLowerCase() || '';
    const matchesSearch =
      !search ||
      courtName.includes(search.toLowerCase()) ||
      contact.includes(search.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-studio-ground p-6 md:p-8">
        <div className="max-w-7xl mx-auto space-y-6">
          <SkeletonBlock className="h-14 rounded-2xl" />
          <SkeletonBlock className="h-9 w-56" />
          <SkeletonBlock className="h-16 rounded-2xl" />
          <SkeletonBlock className="h-72 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-studio-ground p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <AdminPortalNav currentPageLabel="Bookings" />

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-black text-studio-ink tracking-tight">
              Booking Management
            </h1>
            <p className="text-studio-secondary text-sm mt-1">
              View player reservations, track attendance, and manage schedule
            </p>
          </div>
          <div className="self-start sm:self-auto flex items-center gap-2 bg-studio-surface border border-studio-border px-4 py-2 rounded-xl text-sm font-bold tabular-nums shadow-sm">
            <Calendar size={16} className="text-turf-text" aria-hidden="true" />
            <span>{bookings.length} Total Bookings</span>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="bg-studio-surface border border-studio-border shadow-sm p-4 rounded-2xl flex flex-col md:flex-row gap-4 justify-between items-center">
          <div className="relative w-full md:w-80">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-studio-subtle" aria-hidden="true" />
            <input
              type="text"
              aria-label="Search bookings by court or phone"
              placeholder="Search by court or phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink placeholder:text-studio-subtle hover:border-studio-border-strong focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none transition-colors"
            />
          </div>

          <div className="flex flex-wrap gap-2 w-full md:w-auto">
            {(['ALL', 'CONFIRMED', 'COMPLETED', 'CANCELLED'] as const).map((st) => (
              <button
                key={st}
                type="button"
                aria-pressed={statusFilter === st}
                onClick={() => setStatusFilter(st)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-colors border cursor-pointer ${
                  statusFilter === st
                    ? 'bg-studio-ink text-studio-ground border-studio-ink'
                    : 'bg-studio-muted border-studio-border text-studio-secondary hover:text-studio-ink hover:border-studio-border-strong'
                }`}
              >
                {st === 'ALL' ? 'All' : st}
              </button>
            ))}
          </div>
        </div>

        {fetchError ? (
          <InlineErrorState
            title="Unable to load bookings"
            message={fetchError}
            onRetry={() => setRetryKey((k) => k + 1)}
          />
        ) : (
          <div className="bg-studio-surface border border-studio-border shadow-sm rounded-2xl overflow-hidden">
            {filteredBookings.length === 0 ? (
              <EmptyState
                icon={<Calendar size={22} aria-hidden="true" />}
                title="No bookings match this filter"
                description="Try clearing your search input or switching back to all booking statuses."
                actionLabel="Reset Filters"
                onAction={() => {
                  setStatusFilter('ALL');
                  setSearch('');
                }}
                className="border-none bg-transparent"
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-studio-border text-xs uppercase tracking-wider text-studio-subtle bg-studio-muted/35">
                      <th className="p-4 font-bold">Booking ID</th>
                      <th className="p-4 font-bold">Court</th>
                      <th className="p-4 font-bold">Date & Time</th>
                      <th className="p-4 font-bold">Customer Contact</th>
                      <th className="p-4 font-bold">Total Price</th>
                      <th className="p-4 font-bold">Status</th>
                      <th className="p-4 text-right font-bold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-studio-border/80 text-sm">
                    {filteredBookings.map((b) => {
                      const isPendingCancel = pendingCancelIds.includes(b.id);
                      const displayStatus = isPendingCancel ? 'CANCELLING' : b.status;
                      const canCancel = b.status === 'CONFIRMED' && isBookingBeforeEndPkt(b);
                      const canMarkPaid =
                        (b.status === 'CONFIRMED' || b.status === 'COMPLETED') &&
                        b.payment_status === 'PENDING' &&
                        !isPendingCancel;

                      return (
                        <tr
                          key={b.id}
                          className={`transition-colors ${
                            isPendingCancel ? 'opacity-60 bg-studio-muted/20' : 'hover:bg-studio-muted/35'
                          }`}
                        >
                          <td className="p-4 font-extrabold text-studio-ink tabular-nums">
                            #{b.id}
                          </td>
                          <td className="p-4 font-bold text-studio-ink">
                            <div className="flex items-center gap-2">
                              <Building2 size={15} className="text-turf-text flex-shrink-0" aria-hidden="true" />
                              <span>{b.court_details?.name || `Court #${b.court}`}</span>
                            </div>
                          </td>
                          <td className="p-4 tabular-nums">
                            <div className="font-semibold text-studio-ink">{b.date}</div>
                            <div className="text-xs text-studio-secondary flex items-center gap-1 mt-0.5">
                              <Clock size={12} aria-hidden="true" />
                              <span>{formatSlotRange(b.start_time, b.end_time)}</span>
                            </div>
                          </td>
                          <td className="p-4 text-studio-secondary tabular-nums">
                            <div className="flex items-center gap-1.5 font-medium">
                              <Phone size={13} className="text-studio-subtle flex-shrink-0" aria-hidden="true" />
                              <span>{b.contact_number || 'Not provided'}</span>
                            </div>
                          </td>
                          <td className="p-4 font-extrabold text-studio-ink tabular-nums">
                            {formatPKR(b.total_price)}
                          </td>
                          <td className="p-4">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold uppercase tracking-wider border inline-block ${
                                  displayStatus === 'CONFIRMED'
                                    ? 'bg-[#10B981]/15 text-[#047857] dark:text-[#34D399] border-[#10B981]/35'
                                    : displayStatus === 'COMPLETED'
                                    ? 'bg-studio-muted text-studio-ink border-studio-border'
                                    : 'bg-studio-danger/10 text-studio-danger border-studio-danger/30'
                                }`}
                              >
                                {displayStatus}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider border inline-block ${
                                  b.payment_status === 'PAID' || b.payment_status === 'COMPLETED'
                                    ? 'bg-[#10B981]/15 text-[#047857] dark:text-[#34D399] border-[#10B981]/30'
                                    : b.payment_status === 'REFUNDED' || b.payment_status === 'CANCELLED'
                                    ? 'bg-studio-danger/10 text-studio-danger border-studio-danger/25'
                                    : 'bg-studio-warning/10 text-studio-warning border-studio-warning/30'
                                }`}
                              >
                                {b.payment_status}
                              </span>
                            </div>
                          </td>
                          <td className="p-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              {canMarkPaid && (
                                <button
                                  type="button"
                                  disabled={actionLoading === b.id}
                                  onClick={() => handleMarkPaid(b.id)}
                                  title="Settle booking payment"
                                  className="px-3 py-1.5 rounded-lg bg-studio-ink text-studio-ground hover:opacity-90 text-xs font-extrabold transition-opacity flex items-center gap-1 cursor-pointer disabled:opacity-45"
                                >
                                  <Banknote size={13} aria-hidden="true" />
                                  <span>Mark Paid</span>
                                </button>
                              )}
                              {b.status === 'CONFIRMED' && !isPendingCancel ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={actionLoading === b.id}
                                    onClick={() => handleComplete(b.id)}
                                    title="Mark as Completed"
                                    className="px-3 py-1.5 rounded-lg bg-turf-lime hover:bg-turf-lime-hover text-turf-ink text-xs font-extrabold transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-45"
                                  >
                                    <CheckCircle2 size={13} aria-hidden="true" />
                                    <span>Complete</span>
                                  </button>
                                  {canCancel && (
                                    <button
                                      type="button"
                                      disabled={actionLoading === b.id}
                                      onClick={() => handleCancelWithUndo(b)}
                                      title="Cancel Booking"
                                      className="px-3 py-1.5 rounded-lg bg-studio-muted hover:bg-studio-danger/10 text-studio-secondary hover:text-studio-danger border border-studio-border hover:border-studio-danger/30 text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-45"
                                    >
                                      <XCircle size={13} aria-hidden="true" />
                                      <span>Cancel</span>
                                    </button>
                                  )}
                                </>
                              ) : !canMarkPaid ? (
                                <span className="text-xs text-studio-subtle font-medium">
                                  {isPendingCancel ? 'Pending undo' : 'No action'}
                                </span>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminBookingsPage() {
  return (
    <RequireAuth allowedRoles={['OWNER', 'ADMIN']}>
      <AdminBookingsContent />
    </RequireAuth>
  );
}
