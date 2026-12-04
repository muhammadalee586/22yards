"use client";

import React, { useState, useEffect } from 'react';
import { useAuthStore } from '@/store/useAuthStore';
import Link from 'next/link';
import { fetchAllPages } from '@/lib/apiClient';
import {
  BarChart3,
  TrendingUp,
  DollarSign,
  Calendar,
  Building2,
} from 'lucide-react';
import { formatPKR } from '@/lib/format';
import { Booking, Court } from '@/types';
import RequireAuth from '@/components/auth/RequireAuth';
import AdminPortalNav from '@/components/admin/AdminPortalNav';
import { EmptyState, InlineErrorState, SkeletonBlock } from '@/components/ui/StatePrimitives';

function AdminAnalyticsContent() {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [courts, setCourts] = useState<Court[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);

  useEffect(() => {
    if (!user) return;
    let ignore = false;

    const loadAnalytics = async () => {
      try {
        setLoading(true);
        setFetchError('');
        const [allCourts, allBookings] = await Promise.all([
          fetchAllPages<Court>('/courts/'),
          fetchAllPages<Booking>('/bookings/'),
        ]);

        if (ignore) return;

        const myCourts =
          user.role === 'ADMIN'
            ? allCourts
            : allCourts.filter((c) => c.owner === user.id || c.owner_name === user.username);
        setCourts(myCourts);

        const myCourtIds = new Set(myCourts.map((c) => c.id));
        const myBookings =
          user.role === 'ADMIN'
            ? allBookings
            : allBookings.filter(
                (b) =>
                  myCourtIds.has(b.court) ||
                  (b.court_details ? myCourtIds.has(b.court_details.id) : false)
              );
        setBookings(myBookings);
      } catch (err) {
        if (!ignore) {
          console.error('Failed to load analytics:', err);
          setFetchError('Failed to load financial and booking analytics.');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    loadAnalytics();

    return () => {
      ignore = true;
    };
  }, [user, retryKey]);

  const totalRevenue = bookings.reduce(
    (sum, b) => (b.status !== 'CANCELLED' ? sum + parseFloat(b.total_price || '0') : sum),
    0
  );
  const confirmedBookings = bookings.filter((b) => b.status === 'CONFIRMED').length;
  const completedBookings = bookings.filter((b) => b.status === 'COMPLETED').length;
  const cancelledBookings = bookings.filter((b) => b.status === 'CANCELLED').length;
  const activeBookingsCount = confirmedBookings + completedBookings;
  const avgOrderValue = activeBookingsCount > 0 ? totalRevenue / activeBookingsCount : 0;

  const courtBreakdown = courts
    .map((court) => {
      const courtBookings = bookings.filter(
        (b) => b.court === court.id || b.court_details?.id === court.id
      );
      const rev = courtBookings.reduce(
        (sum, b) => (b.status !== 'CANCELLED' ? sum + parseFloat(b.total_price || '0') : sum),
        0
      );
      return {
        id: court.id,
        name: court.name,
        city: court.city,
        turf_type: court.turf_type,
        bookingsCount: courtBookings.length,
        revenue: rev,
        rating: court.average_rating,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  if (loading) {
    return (
      <div className="min-h-screen bg-studio-ground p-6 md:p-8">
        <div className="max-w-7xl mx-auto space-y-6">
          <SkeletonBlock className="h-14 rounded-2xl" />
          <SkeletonBlock className="h-9 w-56" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <SkeletonBlock key={i} className="h-32 rounded-2xl" />
            ))}
          </div>
          <SkeletonBlock className="h-72 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-studio-ground p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        <AdminPortalNav currentPageLabel="Analytics" />

        {/* Header */}
        <div>
          <h1 className="text-3xl md:text-4xl font-black text-studio-ink flex items-center gap-3 tracking-tight">
            <BarChart3 className="text-turf-text" size={30} aria-hidden="true" />
            <span>Arena Analytics</span>
          </h1>
          <p className="text-studio-secondary text-sm mt-1">
            Financial performance, booking velocity, and court revenue breakdown
          </p>
        </div>

        {fetchError ? (
          <InlineErrorState
            title="Could not load analytics"
            message={fetchError}
            onRetry={() => setRetryKey((k) => k + 1)}
          />
        ) : (
          <>
            {/* Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="bg-studio-surface border border-studio-border shadow-sm p-6 rounded-2xl">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2.5 bg-turf-lime text-turf-ink rounded-xl">
                    <DollarSign size={18} aria-hidden="true" />
                  </div>
                  <p className="text-xs font-bold text-studio-subtle uppercase tracking-wider">
                    Total Revenue
                  </p>
                </div>
                <p className="text-2xl sm:text-3xl font-black text-studio-ink tabular-nums">
                  {formatPKR(totalRevenue)}
                </p>
                <p className="text-xs text-studio-secondary mt-1.5">Active & completed bookings</p>
              </div>

              <div className="bg-studio-surface border border-studio-border shadow-sm p-6 rounded-2xl">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2.5 bg-studio-muted border border-studio-border text-turf-text rounded-xl">
                    <Calendar size={18} aria-hidden="true" />
                  </div>
                  <p className="text-xs font-bold text-studio-subtle uppercase tracking-wider">
                    Total Bookings
                  </p>
                </div>
                <p className="text-2xl sm:text-3xl font-black text-studio-ink tabular-nums">
                  {bookings.length}
                </p>
                <p className="text-xs text-studio-secondary mt-1.5 tabular-nums">
                  {completedBookings} successfully played
                </p>
              </div>

              <div className="bg-studio-surface border border-studio-border shadow-sm p-6 rounded-2xl">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2.5 bg-studio-muted border border-studio-border text-turf-text rounded-xl">
                    <TrendingUp size={18} aria-hidden="true" />
                  </div>
                  <p className="text-xs font-bold text-studio-subtle uppercase tracking-wider">
                    Avg Slot Value
                  </p>
                </div>
                <p className="text-2xl sm:text-3xl font-black text-studio-ink tabular-nums">
                  {formatPKR(avgOrderValue)}
                </p>
                <p className="text-xs text-studio-secondary mt-1.5">Per confirmed match</p>
              </div>

              <div className="bg-studio-surface border border-studio-border shadow-sm p-6 rounded-2xl">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2.5 bg-studio-muted border border-studio-border text-turf-text rounded-xl">
                    <Building2 size={18} aria-hidden="true" />
                  </div>
                  <p className="text-xs font-bold text-studio-subtle uppercase tracking-wider">
                    Active Courts
                  </p>
                </div>
                <p className="text-2xl sm:text-3xl font-black text-studio-ink tabular-nums">
                  {courts.length}
                </p>
                <p className="text-xs text-studio-secondary mt-1.5">Generating player bookings</p>
              </div>
            </div>

            {/* Court Revenue Breakdown */}
            <div className="bg-studio-surface border border-studio-border shadow-sm p-6 md:p-7 rounded-2xl">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                <div>
                  <h2 className="text-xl font-extrabold text-studio-ink tracking-tight">
                    Revenue by Court
                  </h2>
                  <p className="text-xs text-studio-secondary mt-0.5">
                    Top performing venues ranked by revenue
                  </p>
                </div>
                <span className="text-xs font-bold text-studio-ink bg-studio-muted border border-studio-border px-3 py-1 rounded-full">
                  Highest to Lowest
                </span>
              </div>

              {courtBreakdown.length === 0 ? (
                <EmptyState
                  icon={<Building2 size={22} aria-hidden="true" />}
                  title="No courts listed yet"
                  description="Add a court to start tracking per-venue revenue and booking counts."
                  actionLabel="Add Court"
                  actionHref="/admin/courts/add"
                  className="border-none bg-studio-ground/40"
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-studio-border text-xs uppercase tracking-wider text-studio-subtle bg-studio-muted/35">
                        <th className="p-4 font-bold">Arena Name</th>
                        <th className="p-4 font-bold">City</th>
                        <th className="p-4 font-bold">Turf Type</th>
                        <th className="p-4 font-bold">Rating</th>
                        <th className="p-4 font-bold">Bookings</th>
                        <th className="p-4 text-right font-bold">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-studio-border/80 text-sm">
                      {courtBreakdown.map((c) => (
                        <tr key={c.id} className="hover:bg-studio-muted/35 transition-colors">
                          <td className="p-4 font-bold text-studio-ink">
                            <Link href={`/courts/${c.id}`} className="hover:text-turf-text transition-colors">
                              {c.name}
                            </Link>
                          </td>
                          <td className="p-4 text-studio-secondary">{c.city}</td>
                          <td className="p-4">
                            <span className="px-2.5 py-1 rounded-md bg-studio-muted border border-studio-border text-xs font-bold text-studio-ink">
                              {c.turf_type}
                            </span>
                          </td>
                          <td className="p-4 font-bold text-floodlight-amber tabular-nums">
                            ★ {c.rating}
                          </td>
                          <td className="p-4 font-semibold text-studio-ink tabular-nums">
                            {c.bookingsCount}
                          </td>
                          <td className="p-4 text-right font-extrabold text-studio-ink tabular-nums">
                            {formatPKR(c.revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Status Distribution */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-studio-surface border border-studio-border shadow-sm p-6 rounded-2xl">
                <h3 className="text-xs font-extrabold text-turf-text uppercase tracking-wider mb-2">
                  Confirmed / Upcoming
                </h3>
                <p className="text-4xl font-black text-studio-ink tabular-nums">{confirmedBookings}</p>
                <p className="text-xs text-studio-secondary mt-1.5">Scheduled match slots</p>
              </div>

              <div className="bg-studio-surface border border-studio-border shadow-sm p-6 rounded-2xl">
                <h3 className="text-xs font-extrabold text-studio-secondary uppercase tracking-wider mb-2">
                  Completed
                </h3>
                <p className="text-4xl font-black text-studio-ink tabular-nums">{completedBookings}</p>
                <p className="text-xs text-studio-secondary mt-1.5">Successfully played matches</p>
              </div>

              <div className="bg-studio-surface border border-studio-border shadow-sm p-6 rounded-2xl">
                <h3 className="text-xs font-extrabold text-studio-danger uppercase tracking-wider mb-2">
                  Cancelled
                </h3>
                <p className="text-4xl font-black text-studio-ink tabular-nums">{cancelledBookings}</p>
                <p className="text-xs text-studio-secondary mt-1.5">Cancelled by user or owner</p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function AdminAnalyticsPage() {
  return (
    <RequireAuth allowedRoles={['OWNER', 'ADMIN']}>
      <AdminAnalyticsContent />
    </RequireAuth>
  );
}
