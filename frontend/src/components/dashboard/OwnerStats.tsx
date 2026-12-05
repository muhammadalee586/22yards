"use client";

import React from 'react';
import { DollarSign, Calendar, Clock } from 'lucide-react';
import { formatPKR } from '@/lib/format';

interface OwnerStatsProps {
  revenue: number;
  totalBookings: number;
  unsettledPayments: number;
}

export default function OwnerStats({ revenue, totalBookings, unsettledPayments }: OwnerStatsProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="bg-studio-surface border border-studio-border shadow-sm p-6 rounded-2xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2.5 bg-turf-lime text-turf-ink rounded-xl">
            <DollarSign size={18} aria-hidden="true" />
          </div>
          <p className="text-xs font-bold text-studio-subtle uppercase tracking-wider">
            Total Revenue
          </p>
        </div>
        <h3 className="text-2xl sm:text-3xl font-black text-studio-ink tabular-nums">
          {formatPKR(revenue)}
        </h3>
      </div>

      <div className="bg-studio-surface border border-studio-border shadow-sm p-6 rounded-2xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2.5 bg-studio-muted border border-studio-border text-studio-ink rounded-xl">
            <Calendar size={18} aria-hidden="true" />
          </div>
          <p className="text-xs font-bold text-studio-subtle uppercase tracking-wider">
            Total Bookings
          </p>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-2xl sm:text-3xl font-black text-studio-ink tabular-nums">
            {totalBookings}
          </h3>
          <span className="text-xs text-studio-subtle">All time</span>
        </div>
      </div>

      <div className="bg-studio-surface border border-studio-border shadow-sm p-6 rounded-2xl">
        <div className="flex items-center gap-3 mb-4">
          <div
            className={`p-2.5 rounded-xl border ${
              unsettledPayments > 0
                ? 'bg-studio-warning/15 border-studio-warning/30 text-studio-warning'
                : 'bg-studio-muted border-studio-border text-studio-secondary'
            }`}
          >
            <Clock size={18} aria-hidden="true" />
          </div>
          <p className="text-xs font-bold text-studio-subtle uppercase tracking-wider">
            Unsettled Payments
          </p>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-2xl sm:text-3xl font-black text-studio-ink tabular-nums">
            {unsettledPayments}
          </h3>
          <span
            className={`text-xs font-bold ${
              unsettledPayments > 0 ? 'text-studio-warning' : 'text-studio-subtle'
            }`}
          >
            {unsettledPayments > 0 ? 'Awaiting settlement' : 'All settled'}
          </span>
        </div>
      </div>
    </div>
  );
}
