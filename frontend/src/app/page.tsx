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
import { getPktToday } from '@/lib/slots';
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

const FAST_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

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

  const today = getPktToday();

  const [city, setCity] = useState('');
  const [finderDate, setFinderDate] = useState(today);
  const [finderTod, setFinderTod] = useState<TimeOfDayFilter>('night');

  const [activeBay, setActiveBay] = useState(0);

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
      {/* HERO: EDITORIAL MASTHEAD + 4-BAY CURTAIN / MOBILE SNAP RAIL + FINDER  */}
      {/* ===================================================================== */}
      <section className="relative min-h-[calc(100svh-4rem)] md:min-h-0 border-b border-studio-border flex flex-col justify-between">
        {/* Zero-cost radial floodlight ambient wash (no CSS blur filters) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 70% 42% at 50% 0%, rgba(245, 158, 11, 0.08), transparent 70%)',
          }}
        />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-8 md:pt-10 md:pb-12 space-y-6 md:space-y-8">
          {/* Editorial Masthead + Conversion CTA Pair */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="space-y-3 max-w-3xl">
              <div className="inline-flex items-center gap-2.5 px-3 py-1 rounded-full bg-studio-surface border border-studio-border text-[11px] font-bold uppercase tracking-[0.16em] text-studio-secondary">
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#10B981] opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#10B981]" />
                </span>
                <span>The Floodlight Crease · Live Bay Network</span>
              </div>

              <h1 className="font-display text-4xl sm:text-6xl lg:text-[5.25rem] font-extrabold uppercase tracking-tight leading-[0.94] text-studio-ink">
                Lock Your{' '}
                <span className="text-turf-text">Floodlit</span>{' '}
                Crease
              </h1>
            </div>

            <div className="lg:text-right space-y-3 max-w-md">
              <p className="text-sm text-studio-secondary leading-relaxed">
                Real indoor turf bays across Pakistan with PKT slot timing telemetry and atomic match confirmation.
              </p>
              <div className="flex flex-wrap lg:justify-end items-center gap-2.5">
                <Link
                  href="/courts"
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-turf-lime hover:bg-turf-lime-hover active:bg-turf-lime-active text-turf-ink text-xs font-extrabold uppercase tracking-wider transition-colors shadow-sm"
                >
                  <span>Book a Pitch</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <Link
                  href="/shop"
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#12151C] hover:bg-[#191D27] text-[#F8FAFC] dark:bg-[#F8FAFC] dark:hover:bg-white dark:text-[#090A0D] text-xs font-extrabold uppercase tracking-wider transition-colors"
                >
                  <ShoppingBag size={14} aria-hidden="true" />
                  <span>Browse Pro Kit</span>
                </Link>
              </div>
            </div>
          </div>

          {/* 4-Bay Curtain (Desktop) / 60fps Native Snap Rail (Mobile) */}
          {loadingCourts ? (
            <div className="flex md:grid md:grid-cols-4 gap-3 overflow-x-auto no-scrollbar h-[310px] md:h-[430px]">
              {[1, 2, 3, 4].map((i) => (
                <SkeletonBlock key={i} className="min-w-[82vw] md:min-w-0 h-full rounded-2xl shrink-0" />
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
              className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar gap-3 pb-1 -mx-4 px-4 md:mx-0 md:px-0 md:overflow-visible md:h-[420px] lg:h-[450px]"
              role="region"
              aria-label="Interactive Turf Bays"
            >
              {courts.map((court, idx) => {
                const isExpanded = activeBay === idx;
                const bayCode = `BAY 0${idx + 1}`;
                const floodlit = isCourtFloodlit(court);

                return (
                  <div
                    key={court.id}
                    onMouseEnter={() => setActiveBay(idx)}
                    onFocus={() => setActiveBay(idx)}
                    onClick={() => setActiveBay(idx)}
                    tabIndex={0}
                    role="button"
                    aria-expanded={isExpanded}
                    aria-label={`${bayCode}: ${court.name} in ${court.city}`}
                    className={`group relative overflow-hidden rounded-2xl border cursor-pointer outline-none min-w-[84vw] sm:min-w-[64vw] min-h-[300px] snap-center shrink-0 md:min-w-0 md:min-h-0 md:shrink md:transition-[flex-grow,border-color] md:duration-300 md:ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isExpanded
                        ? 'md:flex-[3.2] border-floodlight-amber/60 shadow-2xl'
                        : 'md:flex-[0.95] border-studio-border hover:border-studio-border-strong'
                    } bg-[#090A0D]`}
                  >
                    <img
                      src={getArenaImage(court.main_image, idx)}
                      alt={court.name}
                      className={`absolute inset-0 w-full h-full object-cover md:transition-transform md:duration-500 ${
                        isExpanded ? 'brightness-90 md:scale-[1.03]' : 'brightness-75 md:brightness-55'
                      }`}
                    />

                    {/* Deep Obsidian Scrim for Guaranteed WCAG Contrast */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#090A0D]/95 via-[#090A0D]/45 to-[#090A0D]/35"
                    />

                    {/* Top-Down Floodlight Amber Radial Wash */}
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
                        isExpanded ? 'opacity-100' : 'opacity-100 md:opacity-0'
                      }`}
                      style={{
                        background:
                          'radial-gradient(ellipse 75% 55% at 50% 0%, rgba(245, 158, 11, 0.28), transparent 72%)',
                      }}
                    />

                    {/* Bay Content */}
                    <div className="relative z-10 h-full p-5 sm:p-6 flex flex-col justify-between text-[#F8FAFC]">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold uppercase tracking-widest tabular-nums border ${
                            isExpanded
                              ? 'bg-[#F59E0B] text-[#090A0D] border-[#F59E0B]'
                              : 'bg-[#12151C]/90 text-[#F8FAFC] border-white/15'
                          }`}
                        >
                          {bayCode}
                        </span>

                        <div className={`flex items-center gap-2 ${isExpanded ? 'flex' : 'flex md:hidden'}`}>
                          {floodlit && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#12151C]/90 border border-[#F59E0B]/40 text-[#F59E0B] text-[11px] font-bold uppercase tracking-wider">
                              <Moon size={11} aria-hidden="true" />
                              Floodlit
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#12151C]/90 border border-white/15 text-xs font-bold tabular-nums">
                            <Star size={12} fill="currentColor" className="text-[#F59E0B]" aria-hidden="true" />
                            {court.average_rating || '5.0'}
                          </span>
                        </div>
                      </div>

                      {/* Expanded Content: Always visible on Mobile Snap Rail, active bay on Desktop */}
                      <div className={isExpanded ? 'space-y-4' : 'space-y-4 md:hidden'}>
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#B4BCC8] font-semibold mb-1.5">
                            <span className="inline-flex items-center gap-1.5 text-[#F8FAFC]">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" aria-hidden="true" />
                              {court.city}
                            </span>
                            <span>·</span>
                            <span>{court.turf_type || 'ASTROTURF'}</span>
                            <span>·</span>
                            <span className="tabular-nums">
                              {formatSlotRange(court.opening_time, court.closing_time)}
                            </span>
                          </div>
                          <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold uppercase tracking-tight leading-none text-[#F8FAFC]">
                            {court.name}
                          </h2>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/15">
                          <div>
                            <span className="block text-[10px] uppercase tracking-widest text-[#94A3B8] font-bold">
                              Bay Rate
                            </span>
                            <span className="text-xl font-extrabold tabular-nums text-[#F8FAFC]">
                              {formatPKR(court.price_per_hour)}
                              <span className="text-xs font-semibold text-[#94A3B8]">/hr</span>
                            </span>
                          </div>

                          <Link
                            href={`/courts/${court.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-turf-lime hover:bg-turf-lime-hover active:bg-turf-lime-active text-turf-ink text-xs font-extrabold uppercase tracking-wider transition-colors"
                          >
                            <span>Lock Bay</span>
                            <ArrowRight size={14} aria-hidden="true" />
                          </Link>
                        </div>
                      </div>

                      {/* Desktop Collapsed Label */}
                      {!isExpanded && (
                        <div className="hidden md:flex md:flex-col md:items-start justify-between gap-1">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F8FAFC]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" aria-hidden="true" />
                            {court.city}
                          </span>
                          <p className="font-display text-xl font-bold uppercase tracking-tight text-[#F8FAFC] line-clamp-1">
                            {court.name}
                          </p>
                          <span className="text-xs font-bold text-[#94A3B8] tabular-nums">
                            {formatPKR(court.price_per_hour)}/hr
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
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
              <div className="lg:col-span-3 relative">
                <MapPin
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-turf-text"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  aria-label="Search city"
                  placeholder="City (Karachi, Lahore...)"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl bg-studio-ground border border-studio-border text-sm text-studio-ink placeholder:text-studio-subtle focus-visible:border-turf-lime outline-none transition-colors"
                />
              </div>

              <div className="lg:col-span-3 relative">
                <Calendar
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-studio-subtle"
                  aria-hidden="true"
                />
                <input
                  type="date"
                  aria-label="Preferred match date"
                  min={today}
                  value={finderDate}
                  onChange={(e) => setFinderDate(e.target.value)}
                  className="w-full min-h-[44px] pl-10 pr-3 py-2.5 rounded-xl bg-studio-ground border border-studio-border text-sm text-studio-ink tabular-nums focus-visible:border-turf-lime outline-none transition-colors"
                />
              </div>

              <div className="lg:col-span-4 grid grid-cols-2 sm:flex gap-1.5 bg-studio-ground p-1 rounded-xl border border-studio-border">
                {TOD_OPTIONS.map((opt) => {
                  const active = finderTod === opt.value;
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFinderTod(opt.value)}
                      className={`min-h-[40px] flex-1 inline-flex items-center justify-center gap-1 px-2 py-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-studio-ink text-studio-ground font-extrabold'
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
                  className="w-full min-h-[44px] py-2.5 px-5 rounded-xl bg-turf-lime hover:bg-turf-lime-hover active:bg-turf-lime-active text-turf-ink font-extrabold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-studio-border">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-turf-text">
                Matchday Protocol
              </span>
              <h2 className="font-display text-3xl sm:text-5xl font-extrabold uppercase tracking-tight text-studio-ink mt-1">
                Three Moves to First Ball
              </h2>
            </div>
            <Link
              href="/courts"
              className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-studio-ink hover:text-turf-text transition-colors"
            >
              <span>Inspect All Arenas</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-studio-border">
            {MATCHDAY_STEPS.map((step, idx) => (
              <motion.div
                key={step.num}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{
                  duration: 0.24,
                  delay: prefersReducedMotion ? 0 : idx * 0.035,
                  ease: FAST_EASE,
                }}
                className="py-7 md:py-10 md:px-8 first:md:pl-0 last:md:pr-0 space-y-3"
              >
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
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* ASYMMETRIC FEATURED ARENAS LEDGER                                     */}
      {/* ===================================================================== */}
      <section className="border-b border-studio-border bg-studio-ground">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-turf-text">
                Live Venue Ledger
              </span>
              <h2 className="font-display text-3xl sm:text-5xl font-extrabold uppercase tracking-tight text-studio-ink mt-1">
                Featured Arenas
              </h2>
            </div>
            <Link
              href="/courts"
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-studio-surface border border-studio-border hover:border-studio-border-strong text-xs font-extrabold uppercase tracking-wider text-studio-ink transition-colors self-start sm:self-auto"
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
                  <motion.div
                    key={court.id}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{
                      duration: 0.24,
                      delay: prefersReducedMotion ? 0 : idx * 0.035,
                      ease: FAST_EASE,
                    }}
                  >
                    <TiltCard maxTilt={5} className="rounded-2xl">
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
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-floodlight-amber/15 border border-floodlight-amber/35 text-[11px] font-bold text-turf-text">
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
                            className="min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-turf-lime hover:bg-turf-lime-hover active:bg-turf-lime-active text-turf-ink text-xs font-extrabold uppercase tracking-wider transition-colors whitespace-nowrap"
                          >
                            Lock Bay
                          </Link>
                        </div>
                      </div>
                    </TiltCard>
                  </motion.div>
                );
              })}
            </div>
          ) : null}
        </div>
      </section>

      {/* ===================================================================== */}
      {/* LOCKER ROOM GEAR RAIL (SNAP RAIL ON MOBILE, 4-COL GRID ON DESKTOP)    */}
      {/* ===================================================================== */}
      <section className="border-b border-studio-border bg-studio-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-turf-text">
                Locker Room Kit
              </span>
              <h2 className="font-display text-3xl sm:text-5xl font-extrabold uppercase tracking-tight text-studio-ink mt-1">
                Match-Ready Gear Rail
              </h2>
            </div>
            <Link
              href="/shop"
              className="min-h-[44px] inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-studio-ink hover:text-turf-text transition-colors"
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
            <div className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar gap-4 pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:overflow-visible">
              {products.map((product, idx) => {
                const outOfStock = !product.is_available || product.stock <= 0;
                return (
                  <motion.div
                    key={product.id}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{
                      duration: 0.24,
                      delay: prefersReducedMotion ? 0 : idx * 0.035,
                      ease: FAST_EASE,
                    }}
                    className="min-w-[76vw] sm:min-w-0 snap-center shrink-0 sm:shrink"
                  >
                    <TiltCard maxTilt={8} className="h-full rounded-2xl">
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
                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1 px-4 py-2 rounded-xl bg-turf-lime hover:bg-turf-lime-hover text-turf-ink text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                          >
                            {!outOfStock && <Plus size={14} aria-hidden="true" />}
                            <span>{outOfStock ? 'Sold Out' : 'Add'}</span>
                          </button>
                        </div>
                      </div>
                    </TiltCard>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ===================================================================== */}
      {/* FINAL OBSIDIAN CTA & FOOTER (4-PERSONA AUTH-AWARE)                    */}
      {/* ===================================================================== */}
      <section className="relative w-full py-16 md:py-20 px-4 bg-[#090A0D] text-[#F8FAFC] overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none opacity-30"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
            backgroundSize: '56px 56px',
          }}
        />

        <div className="container mx-auto max-w-5xl relative z-10 flex flex-col items-center text-center space-y-7">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#12151C] text-[#F8FAFC] border border-white/10 text-xs font-bold uppercase tracking-wider">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" aria-hidden="true" />
            <span>The Floodlight Crease · 22 Yards</span>
          </div>

          <h2 className="font-display text-4xl sm:text-6xl md:text-7xl font-extrabold uppercase tracking-tight leading-[0.94]">
            Ready to Step Onto{' '}
            <span className="text-[#F59E0B]">The Crease?</span>
          </h2>

          <p className="text-sm sm:text-base text-[#94A3B8] max-w-xl mx-auto font-medium">
            Reserve a floodlit indoor pitch in seconds or gear up at the pro shop before tonight&apos;s fixture.
          </p>

          <div className="flex flex-col sm:flex-row gap-3.5 justify-center items-center w-full sm:w-auto">
            <Link
              href="/courts"
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 bg-[#F59E0B] hover:bg-[#FBBF24] active:bg-[#D97706] text-[#090A0D] font-extrabold py-3 px-7 rounded-xl transition-colors text-sm uppercase tracking-wider"
            >
              <span>Book a Pitch</span>
              <ArrowRight size={17} aria-hidden="true" />
            </Link>

            <Link
              href="/shop"
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 bg-[#F8FAFC] hover:bg-white text-[#090A0D] font-extrabold py-3 px-7 rounded-xl transition-colors text-sm uppercase tracking-wider"
            >
              <ShoppingBag size={17} aria-hidden="true" />
              <span>Visit Pro Shop</span>
            </Link>

            {hasHydrated && user ? (
              <Link
                href={user.role === 'OWNER' || user.role === 'ADMIN' ? '/admin' : '/dashboard'}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 bg-[#181C24] hover:bg-[#222834] text-[#F8FAFC] font-bold py-3 px-7 rounded-xl transition-colors border border-white/10 text-sm uppercase tracking-wider"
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
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 bg-[#181C24] hover:bg-[#222834] text-[#F8FAFC] font-bold py-3 px-7 rounded-xl transition-colors border border-white/10 text-sm uppercase tracking-wider"
              >
                <span>Sign Up Free</span>
              </Link>
            )}
          </div>

          <div className="w-full pt-8 mt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between text-xs text-[#94A3B8] gap-3">
            <p className="tabular-nums">© 2026 22 Yards · The Floodlight Crease.</p>
            <div className="flex flex-wrap justify-center gap-5">
              <Link href="/courts" className="hover:text-[#F8FAFC] transition-colors">Arenas</Link>
              <Link href="/shop" className="hover:text-[#F8FAFC] transition-colors">Shop</Link>
              {hasHydrated && user ? (
                <>
                  <Link href="/dashboard" className="hover:text-[#F8FAFC] transition-colors">Dashboard</Link>
                  {(user.role === 'OWNER' || user.role === 'ADMIN') && (
                    <Link href="/admin" className="hover:text-[#F8FAFC] transition-colors">
                      {user.role === 'ADMIN' ? 'Admin Portal' : 'Owner Portal'}
                    </Link>
                  )}
                </>
              ) : (
                <>
                  <Link href="/login" className="hover:text-[#F8FAFC] transition-colors">Sign In</Link>
                  <Link href="/register" className="hover:text-[#F8FAFC] transition-colors">Register</Link>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
