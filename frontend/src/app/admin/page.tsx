"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import apiClient, { extractApiError, fetchAllPages } from '@/lib/apiClient';
import {
  LayoutDashboard,
  Building2,
  Calendar,
  BarChart3,
  Plus,
  Edit,
  Trash2,
  Eye,
  ShoppingBag,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { toast } from '@/store/useToastStore';
import { Booking, Court } from '@/types';
import { formatPKR } from '@/lib/format';
import RequireAuth from '@/components/auth/RequireAuth';
import AdminPortalNav from '@/components/admin/AdminPortalNav';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { EmptyState, InlineErrorState, SkeletonBlock } from '@/components/ui/StatePrimitives';

function AdminDashboardContent() {
  const { user } = useAuthStore();
  const [courts, setCourts] = useState<Court[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState<Court | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [stats, setStats] = useState({
    totalCourts: 0,
    totalBookings: 0,
    totalRevenue: 0,
    unsettledPayments: 0,
  });

  useEffect(() => {
    if (!user) return;
    let ignore = false;

    const loadAdminData = async () => {
      try {
        setLoading(true);
        setFetchError('');
        const [allCourts, myBookings] = await Promise.all([
          fetchAllPages<Court>('/courts/'),
          fetchAllPages<Booking>('/bookings/?scope=owner'),
        ]);

        if (ignore) return;

        const myCourts =
          user.role === 'ADMIN'
            ? allCourts
            : allCourts.filter((c) => c.owner === user.id || c.owner_name === user.username);
        setCourts(myCourts);

        const totalRevenue = myBookings.reduce(
          (sum, b) => (b.status !== 'CANCELLED' ? sum + (parseFloat(b.total_price) || 0) : sum),
          0
        );
        const unsettledPayments = myBookings.filter(
          (b) => b.status !== 'CANCELLED' && b.payment_status === 'PENDING'
        ).length;

        setStats({
          totalCourts: myCourts.length,
          totalBookings: myBookings.length,
          totalRevenue,
          unsettledPayments,
        });
      } catch (error) {
        if (!ignore) {
          console.error('Failed to fetch admin data:', error);
          setFetchError('Failed to fetch court management metrics.');
          toast.error('Failed to fetch portal metrics.');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    loadAdminData();

    return () => {
      ignore = true;
    };
  }, [user, retryKey]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      await apiClient.delete(`/courts/${deleteTarget.id}/`);
      setCourts((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      setStats((prev) => ({ ...prev, totalCourts: Math.max(0, prev.totalCourts - 1) }));
      toast.success(`Deleted ${deleteTarget.name}.`);
      setDeleteTarget(null);
    } catch (error) {
      console.error('Failed to delete court:', error);
      toast.error(extractApiError(error, 'Failed to delete court. It may have existing bookings.'));
    } finally {
      setDeleteLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-studio-ground p-6 md:p-8">
        <div className="max-w-7xl mx-auto space-y-6">
          <SkeletonBlock className="h-14 rounded-2xl" />
          <div className="flex justify-between items-center">
            <SkeletonBlock className="h-10 w-64" />
            <SkeletonBlock className="h-11 w-40 rounded-xl" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <SkeletonBlock key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
          <SkeletonBlock className="h-72 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-studio-ground p-6 md:p-8">
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Arena"
        description={`Are you sure you want to permanently remove "${deleteTarget?.name ?? ''}"? This cannot be undone.`}
        confirmLabel="Delete Court"
        cancelLabel="Keep Court"
        variant="danger"
        loading={deleteLoading}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <div className="max-w-7xl mx-auto space-y-8">
        <AdminPortalNav />

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-black text-studio-ink tracking-tight">
              Court Management
            </h1>
            <p className="text-sm text-studio-secondary mt-1">
              Manage your arenas, bookings, and venue performance metrics
            </p>
          </div>
          <Link
            href="/admin/courts/add"
            className="self-start sm:self-auto inline-flex items-center gap-2 px-5 py-3 bg-turf-lime hover:bg-turf-lime-hover active:bg-turf-lime-active text-turf-ink text-sm font-extrabold rounded-xl transition-colors shadow-sm"
          >
            <Plus size={18} aria-hidden="true" />
            <span>Add New Court</span>
          </Link>
        </div>

        {fetchError ? (
          <InlineErrorState
            title="Could not load portal metrics"
            message={fetchError}
            onRetry={() => setRetryKey((k) => k + 1)}
          />
        ) : (
          <>
            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-5">
              <div className="bg-studio-surface border border-studio-border shadow-sm p-6 rounded-2xl">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-studio-muted border border-studio-border text-turf-text rounded-xl">
                    <Building2 size={20} aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-2xl font-black text-studio-ink tabular-nums">
                      {stats.totalCourts}
                    </p>
                    <p className="text-xs font-semibold text-studio-secondary">Total Courts</p>
                  </div>
                </div>
              </div>

              <div className="bg-studio-surface border border-studio-border shadow-sm p-6 rounded-2xl">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-studio-muted border border-studio-border text-turf-text rounded-xl">
                    <Calendar size={20} aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-2xl font-black text-studio-ink tabular-nums">
                      {stats.totalBookings}
                    </p>
                    <p className="text-xs font-semibold text-studio-secondary">Total Bookings</p>
                  </div>
                </div>
              </div>

              <div className="bg-studio-surface border border-studio-border shadow-sm p-6 rounded-2xl">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-turf-lime text-turf-ink rounded-xl">
                    <BarChart3 size={20} aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-2xl font-black text-studio-ink tabular-nums">
                      {formatPKR(stats.totalRevenue)}
                    </p>
                    <p className="text-xs font-semibold text-studio-secondary">Revenue</p>
                  </div>
                </div>
              </div>

              <div className="bg-studio-surface border border-studio-border shadow-sm p-6 rounded-2xl">
                <div className="flex items-center gap-4">
                  <div
                    className={`p-3 rounded-xl border ${
                      stats.unsettledPayments > 0
                        ? 'bg-studio-warning/15 border-studio-warning/30 text-studio-warning'
                        : 'bg-studio-muted border-studio-border text-studio-secondary'
                    }`}
                  >
                    <Calendar size={20} aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-2xl font-black text-studio-ink tabular-nums">
                      {stats.unsettledPayments}
                    </p>
                    <p className="text-xs font-semibold text-studio-secondary">Unsettled Payments</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Courts List */}
            <div className="bg-studio-surface border border-studio-border shadow-sm p-6 rounded-2xl">
              <h2 className="text-xl font-extrabold text-studio-ink mb-5 tracking-tight">
                {user?.role === 'ADMIN' ? 'All Platform Courts' : 'Your Courts'}
              </h2>

              {courts.length === 0 ? (
                <EmptyState
                  icon={<Building2 size={24} aria-hidden="true" />}
                  title="No courts listed yet"
                  description="Add your first indoor cricket turf to start receiving live slot bookings."
                  actionLabel="Add Your First Court"
                  actionHref="/admin/courts/add"
                  className="border-none bg-studio-ground/40"
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-studio-border text-xs uppercase tracking-wider text-studio-subtle">
                        <th className="p-4 font-bold">Court</th>
                        <th className="p-4 font-bold">City</th>
                        <th className="p-4 font-bold">Price/Hour</th>
                        <th className="p-4 font-bold">Rating</th>
                        <th className="text-right p-4 font-bold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-studio-border/80 text-sm">
                      {courts.map((court) => (
                        <tr
                          key={court.id}
                          className="hover:bg-studio-muted/40 transition-colors"
                        >
                          <td className="p-4 font-bold text-studio-ink">
                            {court.name}
                          </td>
                          <td className="p-4 text-studio-secondary">{court.city}</td>
                          <td className="p-4 font-bold text-studio-ink tabular-nums">
                            {formatPKR(court.price_per_hour)}
                          </td>
                          <td className="p-4 tabular-nums">
                            <span className="text-floodlight-amber font-bold">★ {court.average_rating}</span>
                            <span className="text-studio-subtle text-xs"> ({court.total_reviews})</span>
                          </td>
                          <td className="p-4">
                            <div className="flex items-center justify-end gap-1.5">
                              <Link
                                href={`/courts/${court.id}`}
                                className="p-2 text-studio-secondary hover:text-studio-ink hover:bg-studio-muted rounded-lg transition-colors"
                                aria-label={`View ${court.name}`}
                                title="View Public Listing"
                              >
                                <Eye size={17} aria-hidden="true" />
                              </Link>
                              <Link
                                href={`/admin/courts/edit/${court.id}`}
                                className="p-2 text-turf-text hover:bg-turf-lime/15 rounded-lg transition-colors"
                                aria-label={`Edit ${court.name}`}
                                title="Edit Court"
                              >
                                <Edit size={17} aria-hidden="true" />
                              </Link>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(court)}
                                className="p-2 text-studio-secondary hover:text-studio-danger hover:bg-studio-danger/10 rounded-lg transition-colors cursor-pointer"
                                aria-label={`Delete ${court.name}`}
                                title="Delete Court"
                              >
                                <Trash2 size={17} aria-hidden="true" />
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

            {/* Quick Links */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Link
                href="/admin/bookings"
                className="p-6 bg-studio-surface border border-studio-border hover:border-studio-border-strong shadow-sm rounded-2xl transition-colors"
              >
                <Calendar size={26} className="text-turf-text mb-4" aria-hidden="true" />
                <h3 className="text-lg font-extrabold text-studio-ink mb-1.5">
                  Manage Bookings
                </h3>
                <p className="text-studio-secondary text-xs leading-relaxed">
                  View and manage player reservations across your courts
                </p>
              </Link>

              <Link
                href="/admin/analytics"
                className="p-6 bg-studio-surface border border-studio-border hover:border-studio-border-strong shadow-sm rounded-2xl transition-colors"
              >
                <BarChart3 size={26} className="text-turf-text mb-4" aria-hidden="true" />
                <h3 className="text-lg font-extrabold text-studio-ink mb-1.5">
                  View Analytics
                </h3>
                <p className="text-studio-secondary text-xs leading-relaxed">
                  Track revenue velocity and occupancy trends
                </p>
              </Link>

              {user?.role === 'ADMIN' && (
                <Link
                  href="/admin/shop"
                  className="p-6 bg-studio-surface border border-studio-border hover:border-studio-border-strong shadow-sm rounded-2xl transition-colors"
                >
                  <ShoppingBag size={26} className="text-turf-text mb-4" aria-hidden="true" />
                  <h3 className="text-lg font-extrabold text-studio-ink mb-1.5">
                    Pro Shop Inventory
                  </h3>
                  <p className="text-studio-secondary text-xs leading-relaxed">
                    Add cricket gear products, update stock/prices, and fulfill customer orders
                  </p>
                </Link>
              )}

              <Link
                href="/dashboard"
                className="p-6 bg-studio-surface border border-studio-border hover:border-studio-border-strong shadow-sm rounded-2xl transition-colors"
              >
                <LayoutDashboard size={26} className="text-turf-text mb-4" aria-hidden="true" />
                <h3 className="text-lg font-extrabold text-studio-ink mb-1.5">
                  Player Dashboard
                </h3>
                <p className="text-studio-secondary text-xs leading-relaxed">
                  Switch back to your personal bookings &amp; orders view
                </p>
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  return (
    <RequireAuth allowedRoles={['OWNER', 'ADMIN']}>
      <AdminDashboardContent />
    </RequireAuth>
  );
}
