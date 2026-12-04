"use client";

import React from 'react';
import { Booking, Order } from '@/types';
import { Calendar, Package, ChevronRight, Clock } from 'lucide-react';
import Link from 'next/link';
import { formatPKR, formatSlotRange } from '@/lib/format';

interface UserStatsProps {
  bookings: Booking[];
  orders: Order[];
}

export default function UserStats({ bookings, orders }: UserStatsProps) {
  const upcomingBooking = bookings[0];
  const recentOrder = orders[0];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* Upcoming Booking */}
      <div className="bg-studio-surface border border-studio-border shadow-sm p-6 rounded-2xl flex flex-col justify-between">
        <div className="flex justify-between items-start mb-5">
          <div className="p-2.5 bg-studio-muted border border-studio-border text-turf-text rounded-xl">
            <Calendar size={20} aria-hidden="true" />
          </div>
          <Link
            href="/courts"
            className="text-xs font-bold text-studio-secondary hover:text-studio-ink flex items-center gap-1 transition-colors"
          >
            <span>Book New</span>
            <ChevronRight size={14} aria-hidden="true" />
          </Link>
        </div>

        {upcomingBooking ? (
          <div>
            <h3 className="text-lg font-extrabold text-studio-ink mb-1.5 line-clamp-1">
              {upcomingBooking.court_details?.name || 'Cricket Court'}
            </h3>
            <div className="flex flex-wrap items-center gap-3 text-xs text-studio-secondary mb-4 tabular-nums">
              <span className="flex items-center gap-1.5">
                <Calendar size={13} className="text-turf-text" aria-hidden="true" />
                {upcomingBooking.date}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock size={13} className="text-turf-text" aria-hidden="true" />
                {formatSlotRange(upcomingBooking.start_time, upcomingBooking.end_time)}
              </span>
            </div>
            <div className="p-3 bg-studio-muted border border-studio-border rounded-xl text-xs font-bold text-studio-ink flex justify-between items-center">
              <span className="text-studio-secondary">Booking Total</span>
              <span className="tabular-nums font-extrabold text-sm">
                {formatPKR(upcomingBooking.total_price)}
              </span>
            </div>
          </div>
        ) : (
          <div className="text-center py-6">
            <p className="text-sm font-medium text-studio-secondary mb-3">No upcoming bookings</p>
            <Link
              href="/courts"
              className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-turf-lime hover:bg-turf-lime-hover text-turf-ink text-xs font-extrabold transition-colors"
            >
              Book a Court
            </Link>
          </div>
        )}
      </div>

      {/* Recent Order */}
      <div className="bg-studio-surface border border-studio-border shadow-sm p-6 rounded-2xl flex flex-col justify-between">
        <div className="flex justify-between items-start mb-5">
          <div className="p-2.5 bg-studio-muted border border-studio-border text-turf-text rounded-xl">
            <Package size={20} aria-hidden="true" />
          </div>
          <Link
            href="/shop"
            className="text-xs font-bold text-studio-secondary hover:text-studio-ink flex items-center gap-1 transition-colors"
          >
            <span>View Shop</span>
            <ChevronRight size={14} aria-hidden="true" />
          </Link>
        </div>

        {recentOrder ? (
          <div>
            <h3 className="text-lg font-extrabold text-studio-ink mb-1.5 tabular-nums">
              Order #{recentOrder.id}
            </h3>
            <p className="text-xs text-studio-secondary mb-4">
              {recentOrder.payment_status === 'PAID' ? 'Payment Confirmed' : 'Pending Payment'}
            </p>
            <div className="p-3 bg-studio-muted border border-studio-border rounded-xl text-xs font-bold text-studio-ink flex justify-between items-center">
              <span className="text-studio-secondary">Order Total</span>
              <span className="tabular-nums font-extrabold text-sm">
                {formatPKR(recentOrder.total_amount)}
              </span>
            </div>
          </div>
        ) : (
          <div className="text-center py-6">
            <p className="text-sm font-medium text-studio-secondary mb-3">No recent orders</p>
            <Link
              href="/shop"
              className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-studio-muted hover:bg-studio-border text-studio-ink border border-studio-border text-xs font-bold transition-colors"
            >
              Explore Gear Shop
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
