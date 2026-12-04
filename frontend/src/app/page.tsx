"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Search,
  MapPin,
  Star,
  ArrowRight,
  ShoppingBag,
  Clock,
  Moon,
  Sun,
  Sunset,
  Calendar,
  Plus,
  Wind,
  Car,
} from 'lucide-react';
import Link from 'next/link';
import apiClient from '@/lib/apiClient';
import { Court, Product } from '@/types';
import { formatPKR, formatSlotRange, getArenaImage, getMediaUrl } from '@/lib/format';
import { useAuthStore } from '@/store/useAuthStore';
import { useCartStore } from '@/store/useCartStore';
import { toast } from '@/store/useToastStore';
import { EmptyState, InlineErrorState, SkeletonBlock } from '@/components/ui/StatePrimitives';
import TiltCard from '@/components/ui/TiltCard';

type TimeOfDayFilter = '' | 'day' | 'dusk' | 'night';

const TOD_OPTIONS: Array<{ value: TimeOfDayFilter; label: string; icon?: typeof Sun }> = [
  { value: '', label: 'Any Time' },
  { value: 'day', label: 'Daylight', icon: Sun },
  { value: 'dusk', label: 'Dusk', icon: Sunset },
  { value: 'night', label: 'Floodlights', icon: Moon },
];

const MATCHDAY_STEPS = [
  {
    num: '01',
    eyebrow: 'DISCOVERY',
    title: 'SCOUT THE BAY',
    desc: 'Inspect real turf surfaces, AC cooling, parking, and hourly pricing across verified indoor arenas.',
  },
  {
    num: '02',
    eyebrow: 'TELEMETRY',
    title: 'LOCK UNDER LIGHTS',
    desc: 'Preview Daylight, Golden Dusk, or Prime Floodlight conditions live on the 2.5D Stadium Timeline Tape.',
  },
  {
    num: '03',
    eyebrow: 'MATCH PASS',
    title: 'STEP ON THE CREASE',
    desc: 'Mint an instant Match Pass with atomic double-booking protection and equip your squad at the Locker Room.',
  },
];

function isCourtFloodlit(court: Court): boolean {
  const closeH = parseInt(court.closing_time.split(':')[0], 10);
  const openH = parseInt(court.opening_time.split(':')[0], 10);
  if (Number.isNaN(closeH) || Number.isNaN(openH)) return true;
  return closeH <= openH || closeH >= 20;
}

export default function HomePage() {
  const router = useRouter();
  const { user, hasHydrated } = useAuthStore();
  const { addItem } = useCartStore();
  const prefersReducedMotion = useReducedMotion();

  const today = new Date().toISOString().split('T')[0];

  // Quick Turf Finder state
  const [city, setCity] = useState('');
  const [finderDate, setFinderDate] = useState(today);
  const [finderTod, setFinderTod] = useState<TimeOfDayFilter>('night');

  // Interactive 4-Bay Curtain state
  const [activeBay, setActiveBay] = useState(0);

  // Live API data
  const [courts, setCourts] = useState<Court[]>([]);
  const [loadingCourts, setLoadingCourts] = useState(true);
  const [courtsError, setCourtsError] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let ignore = false;
    const loadHomeData = async () => {
      setLoadingCourts(true);
      setLoadingProducts(true);
      setCourtsError('');
      try {
        const [courtsRes, productsRes] = await Promise.all([
          apiClient.get('/courts/?page=1'),
          apiClient.get('/products/?page=1').catch(() => ({ data: [] })),
        ]);
        if (ignore) return;
        const courtList: Court[] = courtsRes.data.results || courtsRes.data || [];
        const productList: Product[] = productsRes.data.results || productsRes.data || [];
        setCourts(courtList.slice(0, 4));
        setProducts(productList.slice(0, 4));
      } catch (err) {
        if (!ignore) {
          console.error('Home fetch error:', err);
          setCourtsError('Unable to reach the arenas directory right now.');
        }
      } finally {
        if (!ignore) {
          setLoadingCourts(false);
          setLoadingProducts(false);
        }
      }
    };
    loadHomeData();
    return () => {
      ignore = true;
    };
  }, [retryTick]);

  const handleQuickFind = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (city.trim()) params.set('city', city.trim());
    if (finderDate) params.set('date', finderDate);
    if (finderTod) params.set('tod', finderTod);
    const qs = params.toString();
    router.push(qs ? `/courts?${qs}` : '/courts');
  };

  return (
    <div className="w-full bg-studio-ground text-studio-ink overflow-x-clip">
      {/* ===================================================================== */}
      {/* HERO: EDITORIAL MASTHEAD + 4-BAY EXPANDING CURTAIN + QUICK FINDER     */}
      {/* ===================================================================== */}
      <section className="relative border-b border-studio-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-10 md:pt-12 md:pb-12 space-y-8">
          {/* Editorial Masthead */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-3xl">
              <div className="inline-flex items-center gap-2.5 px-3 py-1 rounded-full bg-studio-surface border border-studio-border text-[11px] font-bold uppercase tracking-[0.16em] text-studio-secondary">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#10B981] opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#10B981]" />
                </span>
                <span>The Floodlight Crease · Live Bay Network</span>
              </div>

              <h1 className="font-display text-5xl sm:text-7xl lg:text-[5.25rem] font-extrabold uppercase tracking-tight leading-[0.92] text-studio-ink">
                Lock Your{' '}
                <span className="text-turf-text">Floodlit</span>{' '}
                Crease
              </h1>
            </div>

            <div className="lg:text-right space-y-2 max-w-sm">
              <p className="text-sm text-studio-secondary leading-relaxed">
                Real indoor turf bays across Pakistan with live daylight-to-floodlight slot telemetry and atomic match confirmation.
              </p>
              <div className="flex lg:justify-end items-center gap-4 text-[11px] font-bold uppercase tracking-widest text-studio-subtle tabular-nums">
                <span>{courts.length > 0 ? `${courts.length} Featured Bays` : 'Live Venues'}</span>
                <span>·</span>
                <span className="text-floodlight-amber">Night Play Ready</span>
              </div>
            </div>
          </div>

          {/* Interactive 4-Bay Expanding Turf Curtain */}
          {loadingCourts ? (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 h-[420px]">
              {[1, 2, 3, 4].map((i) => (
                <SkeletonBlock key={i} className="h-full rounded-2xl" />
              ))}
            </div>
          ) : courtsError ? (
            <InlineErrorState
              title="Couldn't load arena bays"
              message={courtsError}
              onRetry={() => setRetryTick((t) => t + 1)}
            />
          ) : courts.length === 0 ? (
            <EmptyState
              icon={<MapPin size={22} aria-hidden="true" />}
              title="No arenas listed yet"
              description="Explore the full venue directory or list a court from the Owner Portal."
              actionLabel="Browse Arenas"
              actionHref="/courts"
            />
          ) : (
            <div
              className="flex flex-col md:flex-row gap-3 md:h-[430px] lg:h-[470px]"
              role="region"
              aria-label="Interactive Turf Bays"
            >
              {courts.map((court, idx) => {
                const isExpanded = activeBay === idx;
                const bayCode = `BAY 0${idx + 1}`;
                const floodlit = isCourtFloodlit(court);

                return (
                  <motion.div
                    key={court.id}
                    layout={!prefersReducedMotion}
                    transition={{ type: 'spring', stiffness: 240, damping: 28 }}
                    onMouseEnter={() => setActiveBay(idx)}
                    onFocus={() => setActiveBay(idx)}
                    onClick={() => setActiveBay(idx)}
                    tabIndex={0}
                    role="button"
                    aria-expanded={isExpanded}
                    aria-label={`${bayCode}: ${court.name} in ${court.city}`}
                    className={`group relative overflow-hidden rounded-2xl border cursor-pointer outline-none transition-colors duration-300 ${
                      isExpanded
                        ? 'md:flex-[3.2] min-h-[300px] md:min-h-0 border-floodlight-amber/60 shadow-2xl'
                        : 'md:flex-[0.95] min-h-[96px] md:min-h-0 border-studio-border hover:border-studio-border-strong'
                    } bg-[#0E0E10]`}
                  >
                    {/* Real Arena Photography */}
                    <img
                      src={getArenaImage(court.main_image, idx)}
                      alt={court.name}
                      className={`absolute inset-0 w-full h-full object-cover transition-transform duration-700 ${
                        isExpanded ? 'scale-105 brightness-90' : 'scale-100 brightness-55'
                      }`}
                    />

                    {/* Neutral Carbon Scrim for Guaranteed WCAG Contrast */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#09090B]/95 via-[#0E0E10]/45 to-[#09090B]/40"
                    />

                    {/* Top-Down Floodlight Gold Spotlight Beam on Active Bay */}
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
                        isExpanded ? 'opacity-100' : 'opacity-0'
                      }`}
                      style={{
                        background:
                          'radial-gradient(ellipse 75% 55% at 50% 0%, rgba(245, 158, 11, 0.34), transparent 70%), radial-gradient(ellipse 55% 40% at 85% 100%, rgba(16, 185, 129, 0.16), transparent 70%)',
                      }}
                    />

                    {/* Bay Content */}
                    <div className="relative z-10 h-full p-5 sm:p-6 flex flex-col justify-between text-[#F4F4F6]">
                      {/* Top Strip */}
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold uppercase tracking-widest tabular-nums border ${
                            isExpanded
                              ? 'bg-[#F59E0B] text-[#09090B] border-[#F59E0B]'
                              : 'bg-[#16161A]/90 text-[#F4F4F6] border-[#2A2A32]'
                          }`}
                        >
                          {bayCode}
                        </span>

                        {isExpanded && (
                          <div className="flex items-center gap-2">
                            {floodlit && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#16161A]/90 border border-[#F59E0B]/40 text-[#F59E0B] text-[11px] font-bold uppercase tracking-wider">
                                <Moon size={11} aria-hidden="true" />
                                Floodlit
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#16161A]/90 border border-[#2A2A32] text-xs font-bold tabular-nums">
                              <Star size={12} fill="currentColor" className="text-[#F59E0B]" aria-hidden="true" />
                              {court.average_rating || '5.0'}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Bottom Strip */}
                      {isExpanded ? (
                        <div className="space-y-4">
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[#B4B4BC] font-semibold mb-1.5">
                              <span className="inline-flex items-center gap-1 text-[#10B981]">
                                <MapPin size={13} aria-hidden="true" />
                                {court.city}
                              </span>
                              <span>·</span>
                              <span>{court.turf_type || 'ASTROTURF'}</span>
                              <span>·</span>
                              <span className="tabular-nums">
                                {formatSlotRange(court.opening_time, court.closing_time)}
                              </span>
                            </div>
                            <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight leading-none text-[#F4F4F6]">
                              {court.name}
                            </h2>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/15">
                            <div>
                              <span className="block text-[10px] uppercase tracking-widest text-[#9CA3AF] font-bold">
                                Bay Rate
                              </span>
                              <span className="text-xl font-extrabold tabular-nums text-[#F4F4F6]">
                                {formatPKR(court.price_per_hour)}
                                <span className="text-xs font-semibold text-[#9CA3AF]">/hr</span>
                              </span>
                            </div>

                            <Link
                              href={`/courts/${court.id}`}
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-turf-lime hover:bg-turf-lime-hover active:bg-turf-lime-active text-turf-ink text-xs font-extrabold uppercase tracking-wider transition-colors"
                            >
                              <span>Lock Bay</span>
                              <ArrowRight size={14} aria-hidden="true" />
                            </Link>
                          </div>
                        </div>
                      ) : (
                        <div className="flex md:flex-col md:items-start justify-between gap-1">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#10B981]">
                            {court.city}
                          </span>
                          <p className="font-display text-xl font-bold uppercase tracking-tight text-[#F4F4F6] line-clamp-1">
                            {court.name}
                          </p>
                          <span className="text-xs font-bold text-[#9CA3AF] tabular-nums">
                            {formatPKR(court.price_per_hour)}/hr
                          </span>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}

          {/* Anchored Quick Turf Finder Strip */}
          <form
            onSubmit={handleQuickFind}
            className="bg-studio-surface border border-studio-border rounded-2xl p-3 sm:p-4 shadow-sm"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
              <div className="lg:col-span-4 relative">
                <MapPin
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-turf-text"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  aria-label="Search city"
                  placeholder="City (Karachi, Lahore, Islamabad...)"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-studio-ground border border-studio-border text-sm text-studio-ink placeholder:text-studio-subtle focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none transition-colors"
                />
              </div>

              <div className="lg:col-span-3 relative">
                <Calendar
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-studio-subtle"
                  aria-hidden="true"
                />
                <input
                  type="date"
                  aria-label="Preferred match date"
                  min={today}
                  value={finderDate}
                  onChange={(e) => setFinderDate(e.target.value)}
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-studio-ground border border-studio-border text-sm text-studio-ink tabular-nums focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none transition-colors"
                />
              </div>

              <div className="lg:col-span-3 flex flex-wrap gap-1.5 bg-studio-ground p-1 rounded-xl border border-studio-border">
                {TOD_OPTIONS.map((opt) => {
                  const active = finderTod === opt.value;
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFinderTod(opt.value)}
                      className={`flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-turf-lime text-turf-ink font-extrabold'
                          : 'text-studio-secondary hover:text-studio-ink'
                      }`}
                    >
                      {Icon && <Icon size={12} aria-hidden="true" />}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-2">
                <button
                  type="submit"
                  className="w-full py-2.5 px-5 rounded-xl bg-turf-lime hover:bg-turf-lime-hover active:bg-turf-lime-active text-turf-ink font-extrabold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Search size={16} aria-hidden="true" />
                  <span>Find Bay</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 01 / 02 / 03 ARCHITECTURAL MATCHDAY STRIP                             */}
      {/* ===================================================================== */}
      <section className="border-b border-studio-border bg-studio-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 md:py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-studio-border">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-turf-text">
                Matchday Protocol
              </span>
              <h2 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight text-studio-ink mt-1">
                Three Moves to First Ball
              </h2>
            </div>
            <Link
              href="/courts"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-studio-ink hover:text-turf-text transition-colors"
            >
              <span>Inspect All Arenas</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-studio-border">
            {MATCHDAY_STEPS.map((step) => (
              <div key={step.num} className="py-8 md:py-10 md:px-8 first:md:pl-0 last:md:pr-0 space-y-3">
                <div className="flex items-baseline justify-between">
                  <span className="font-display text-6xl sm:text-7xl font-extrabold leading-none text-turf-text tabular-nums">
                    {step.num}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-studio-subtle">
                    {step.eyebrow}
                  </span>
                </div>
                <h3 className="font-display text-2xl font-extrabold uppercase tracking-tight text-studio-ink">
                  {step.title}
                </h3>
                <p className="text-xs sm:text-sm text-studio-secondary leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* ASYMMETRIC FEATURED ARENAS LEDGER                                     */}
      {/* ===================================================================== */}
      <section className="border-b border-studio-border bg-studio-ground">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 md:py-16 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-floodlight-amber">
                Live Venue Ledger
              </span>
              <h2 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight text-studio-ink mt-1">
                Featured Arenas
              </h2>
            </div>
            <Link
              href="/courts"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-studio-surface border border-studio-border hover:border-studio-border-strong text-xs font-extrabold uppercase tracking-wider text-studio-ink transition-colors"
            >
              <span>Full Directory</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          {loadingCourts ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <SkeletonBlock key={i} className="h-24 rounded-2xl" />
              ))}
            </div>
          ) : courts.length > 0 ? (
            <div className="space-y-3">
              {courts.map((court, idx) => {
                const floodlit = isCourtFloodlit(court);
                return (
                  <TiltCard key={court.id} maxTilt={5} className="rounded-2xl">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 sm:p-5 items-center bg-studio-surface border border-studio-border hover:border-studio-border-strong rounded-2xl transition-colors shadow-sm">
                      {/* Index & Thumbnail */}
                      <div className="lg:col-span-5 flex items-center gap-4 min-w-0">
                        <span className="font-display text-3xl font-extrabold text-studio-subtle tabular-nums w-8 shrink-0">
                          0{idx + 1}
                        </span>
                        <div className="w-24 h-16 rounded-xl overflow-hidden bg-studio-muted border border-studio-border shrink-0">
                          <img
                            src={getArenaImage(court.main_image, idx)}
                            alt={court.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-base sm:text-lg font-extrabold text-studio-ink truncate">
                            {court.name}
                          </h3>
                          <p className="text-xs text-studio-secondary flex items-center gap-1 truncate mt-0.5">
                            <MapPin size={12} className="text-turf-text shrink-0" aria-hidden="true" />
                            <span className="truncate">{court.city} · {court.address}</span>
                          </p>
                        </div>
                      </div>

                      {/* Surface & Telemetry Chips */}
                      <div className="lg:col-span-4 flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-1 rounded-md bg-studio-muted border border-studio-border text-[11px] font-bold text-studio-ink">
                          {court.turf_type || 'ASTROTURF'}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-studio-muted border border-studio-border text-[11px] font-semibold text-studio-secondary tabular-nums">
                          <Clock size={11} className="text-turf-text" aria-hidden="true" />
                          {formatSlotRange(court.opening_time, court.closing_time)}
                        </span>
                        {floodlit && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-floodlight-amber/15 border border-floodlight-amber/35 text-[11px] font-bold text-floodlight-amber">
                            <Moon size={11} aria-hidden="true" />
                            Night Slots
                          </span>
                        )}
                        {court.has_ac && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-studio-muted border border-studio-border text-[11px] font-semibold text-studio-secondary">
                            <Wind size={11} aria-hidden="true" /> AC
                          </span>
                        )}
                        {court.has_parking && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-studio-muted border border-studio-border text-[11px] font-semibold text-studio-secondary">
                            <Car size={11} aria-hidden="true" /> Park
                          </span>
                        )}
                      </div>

                      {/* Rate & CTA */}
                      <div className="lg:col-span-3 flex items-center justify-between lg:justify-end gap-4 pt-2 lg:pt-0 border-t lg:border-t-0 border-studio-border">
                        <div className="lg:text-right">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-studio-subtle">
                            Hourly
                          </span>
                          <span className="text-lg font-extrabold text-studio-ink tabular-nums">
                            {formatPKR(court.price_per_hour)}
                          </span>
                        </div>
                        <Link
                          href={`/courts/${court.id}`}
                          className="px-4 py-2.5 rounded-xl bg-turf-lime hover:bg-turf-lime-hover active:bg-turf-lime-active text-turf-ink text-xs font-extrabold uppercase tracking-wider transition-colors whitespace-nowrap"
                        >
                          Lock Bay
                        </Link>
                      </div>
                    </div>
                  </TiltCard>
                );
              })}
            </div>
          ) : null}
        </div>
      </section>

      {/* ===================================================================== */}
      {/* LOCKER ROOM GEAR RAIL                                                 */}
      {/* ===================================================================== */}
      <section className="border-b border-studio-border bg-studio-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 md:py-16 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-turf-text">
                Locker Room Kit
              </span>
              <h2 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight text-studio-ink mt-1">
                Match-Ready Gear Rail
              </h2>
            </div>
            <Link
              href="/shop"
              className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-studio-ink hover:text-turf-text transition-colors"
            >
              <ShoppingBag size={15} className="text-turf-text" aria-hidden="true" />
              <span>Visit Pro Shop</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          {loadingProducts ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <SkeletonBlock key={i} className="h-56 rounded-2xl" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <EmptyState
              icon={<ShoppingBag size={22} aria-hidden="true" />}
              title="Pro Shop restocking"
              description="Visit the full Locker Room shop to browse bats, tape balls, and protective gear."
              actionLabel="Open Pro Shop"
              actionHref="/shop"
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {products.map((product) => {
                const outOfStock = !product.is_available || product.stock <= 0;
                return (
                  <TiltCard key={product.id} maxTilt={8} className="h-full rounded-2xl">
                    <div className="h-full bg-studio-ground border border-studio-border hover:border-studio-border-strong rounded-2xl p-4 flex flex-col justify-between gap-4 transition-colors shadow-sm">
                      <div className="space-y-3">
                        <div className="relative h-36 rounded-xl overflow-hidden bg-studio-muted border border-studio-border">
                          <img
                            src={getMediaUrl(product.main_image)}
                            alt={product.name}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-studio-surface border border-studio-border text-[10px] font-bold uppercase tracking-wider text-studio-ink">
                            {product.category_name}
                          </span>
                        </div>
                        <div>
                          <h3 className="text-sm font-extrabold text-studio-ink line-clamp-1">
                            {product.name}
                          </h3>
                          <p className="text-xs text-studio-secondary line-clamp-2 mt-1 leading-relaxed">
                            {product.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-studio-border">
                        <span className="text-base font-extrabold text-studio-ink tabular-nums">
                          {formatPKR(product.price)}
                        </span>
                        <button
                          type="button"
                          disabled={outOfStock}
                          onClick={() => {
                            addItem(product, 1);
                            toast.success(`${product.name} added to cart.`);
                          }}
                          aria-label={outOfStock ? `${product.name} out of stock` : `Add ${product.name} to cart`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-turf-lime hover:bg-turf-lime-hover text-turf-ink text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          {!outOfStock && <Plus size={14} aria-hidden="true" />}
                          <span>{outOfStock ? 'Sold Out' : 'Add'}</span>
                        </button>
                      </div>
                    </div>
                  </TiltCard>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ===================================================================== */}
      {/* FINAL CARBON GRAPHITE CTA & FOOTER (4-PERSONA AUTH-AWARE)             */}
      {/* ===================================================================== */}
      <section className="relative w-full py-20 px-4 bg-[#0E0E10] text-[#F4F4F6] overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none opacity-30"
          style={{
            backgroundImage:
              'linear-gradient(to right, #2A2A32 1px, transparent 1px), linear-gradient(to bottom, #2A2A32 1px, transparent 1px)',
            backgroundSize: '56px 56px',
          }}
        />

        <div className="container mx-auto max-w-5xl relative z-10 flex flex-col items-center text-center space-y-7">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#16161A] text-[#10B981] border border-[#2A2A32] text-xs font-bold uppercase tracking-wider">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" aria-hidden="true" />
            <span>The Floodlight Crease · 22 Yards</span>
          </div>

          <h2 className="font-display text-5xl sm:text-6xl md:text-7xl font-extrabold uppercase tracking-tight leading-[0.94]">
            Ready to Step Onto{' '}
            <span className="text-[#10B981]">The Crease?</span>
          </h2>

          <p className="text-sm sm:text-base text-[#9CA3AF] max-w-xl mx-auto font-medium">
            Reserve a floodlit indoor pitch in seconds or gear up at the pro shop before tonight&apos;s fixture.
          </p>

          <div className="flex flex-col sm:flex-row gap-3.5 justify-center items-center w-full sm:w-auto">
            <Link
              href="/courts"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#10B981] hover:bg-[#34D399] active:bg-[#059669] text-[#09090B] font-extrabold py-3.5 px-7 rounded-xl transition-colors text-sm uppercase tracking-wider"
            >
              <span>Explore Arenas</span>
              <ArrowRight size={17} aria-hidden="true" />
            </Link>

            <Link
              href="/shop"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#16161A] hover:bg-[#1F1F24] text-[#F4F4F6] font-bold py-3.5 px-7 rounded-xl transition-colors border border-[#2A2A32] text-sm uppercase tracking-wider"
            >
              <ShoppingBag size={17} aria-hidden="true" />
              <span>Visit Pro Shop</span>
            </Link>

            {hasHydrated && user ? (
              <Link
                href={user.role === 'OWNER' || user.role === 'ADMIN' ? '/admin' : '/dashboard'}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-transparent hover:bg-[#16161A] text-[#F4F4F6] font-bold py-3.5 px-7 rounded-xl transition-colors border border-[#2A2A32] text-sm uppercase tracking-wider"
              >
                <span>
                  {user.role === 'OWNER'
                    ? 'Owner Portal'
                    : user.role === 'ADMIN'
                    ? 'Admin Portal'
                    : 'My Dashboard'}
                </span>
              </Link>
            ) : (
              <Link
                href="/register"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-transparent hover:bg-[#16161A] text-[#F4F4F6] font-bold py-3.5 px-7 rounded-xl transition-colors border border-[#2A2A32] text-sm uppercase tracking-wider"
              >
                <span>Sign Up Free</span>
              </Link>
            )}
          </div>

          <div className="w-full pt-8 mt-4 border-t border-[#2A2A32] flex flex-col sm:flex-row items-center justify-between text-xs text-[#9CA3AF] gap-2">
            <p className="tabular-nums">© 2026 22 Yards · The Floodlight Crease.</p>
            <div className="flex gap-5">
              <Link href="/courts" className="hover:text-[#F4F4F6] transition-colors">Arenas</Link>
              <Link href="/shop" className="hover:text-[#F4F4F6] transition-colors">Shop</Link>
              {hasHydrated && user ? (
                <>
                  <Link href="/dashboard" className="hover:text-[#F4F4F6] transition-colors">Dashboard</Link>
                  {(user.role === 'OWNER' || user.role === 'ADMIN') && (
                    <Link href="/admin" className="hover:text-[#F4F4F6] transition-colors">
                      {user.role === 'ADMIN' ? 'Admin Portal' : 'Owner Portal'}
                    </Link>
                  )}
                </>
              ) : (
                <>
                  <Link href="/login" className="hover:text-[#F4F4F6] transition-colors">Sign In</Link>
                  <Link href="/register" className="hover:text-[#F4F4F6] transition-colors">Register</Link>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
