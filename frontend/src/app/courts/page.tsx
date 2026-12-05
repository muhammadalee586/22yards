"use client";

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import apiClient from '@/lib/apiClient';
import { Court } from '@/types';
import { Search, MapPin, Star, Wind, ParkingCircle, Clock, RotateCcw, Moon, Sun, Sunset } from 'lucide-react';
import { formatPKR, formatSlotRange, getArenaImage } from '@/lib/format';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import TiltCard from '@/components/ui/TiltCard';
import WeatherWidget from '@/components/dashboard/WeatherWidget';
import { EmptyState, InlineErrorState, SkeletonBlock } from '@/components/ui/StatePrimitives';

const TURF_TYPE_LABELS: Record<string, string> = {
  ASTROTURF: 'AstroTurf',
  CARPET: 'Carpet',
  WOOD: 'Wood',
  CONCRETE: 'Concrete',
};

function matchesTimeOfDay(court: Court, tod: string): boolean {
  if (!tod) return true;
  const openH = parseInt(court.opening_time.split(':')[0], 10);
  const closeH = parseInt(court.closing_time.split(':')[0], 10);
  if (Number.isNaN(openH) || Number.isNaN(closeH)) return true;

  const isOvernight = closeH <= openH;
  if (tod === 'night') {
    return isOvernight || closeH >= 19;
  }
  if (tod === 'dusk') {
    return isOvernight || (openH <= 18 && closeH >= 18);
  }
  if (tod === 'day') {
    return openH < 17;
  }
  return true;
}

interface CourtCardProps {
  court: Court;
  index: number;
  selectedDate?: string;
}

function CourtCard({ court, index, selectedDate }: CourtCardProps) {
  const detailHref = selectedDate
    ? `/courts/${court.id}?date=${encodeURIComponent(selectedDate)}`
    : `/courts/${court.id}`;

  return (
    <TiltCard className="h-full rounded-2xl">
      <div className="h-full bg-studio-surface rounded-2xl border border-studio-border hover:border-studio-border-strong overflow-hidden transition-colors group flex flex-col shadow-sm">
        <div className="relative h-48 overflow-hidden bg-studio-muted">
          <img
            src={getArenaImage(court.main_image, index)}
            alt={court.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          <div className="absolute top-3.5 right-3.5 bg-studio-surface px-2.5 py-1 rounded-lg border border-studio-border flex items-center gap-1 text-xs font-bold text-studio-ink tabular-nums shadow-sm">
            <Star size={12} fill="currentColor" className="text-floodlight-amber" aria-hidden="true" />
            <span>{court.average_rating || '5.0'}</span>
          </div>
          <div className="absolute bottom-3 left-3 bg-[#0E0E10]/90 text-[#F4F4F6] border border-[#2A2A32] px-2.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider">
            {TURF_TYPE_LABELS[court.turf_type] || court.turf_type}
          </div>
        </div>
        <div className="p-5 flex-1 flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-start gap-3 mb-1.5">
              <h3 className="text-lg font-extrabold text-studio-ink line-clamp-1">{court.name}</h3>
              <span className="text-sm font-extrabold text-turf-text tabular-nums whitespace-nowrap">
                {formatPKR(court.price_per_hour)}/hr
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-studio-secondary text-xs mb-3">
              <MapPin size={13} className="text-turf-text shrink-0" aria-hidden="true" />
              <span className="truncate">{court.city}</span>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-studio-ink mb-4 bg-studio-muted border border-studio-border px-2.5 py-1 rounded-lg tabular-nums">
              <Clock size={13} className="text-turf-text shrink-0" aria-hidden="true" />
              <span>{formatSlotRange(court.opening_time, court.closing_time)}</span>
            </div>
            <div className="flex flex-wrap gap-2 mb-5">
              {court.has_ac && (
                <div className="flex items-center gap-1 text-[11px] font-semibold text-studio-secondary bg-studio-muted border border-studio-border px-2 py-1 rounded-md">
                  <Wind size={12} aria-hidden="true" /> AC
                </div>
              )}
              {court.has_parking && (
                <div className="flex items-center gap-1 text-[11px] font-semibold text-studio-secondary bg-studio-muted border border-studio-border px-2 py-1 rounded-md">
                  <ParkingCircle size={12} aria-hidden="true" /> Parking
                </div>
              )}
            </div>
          </div>
          <Link
            href={detailHref}
            className="block w-full py-2.5 text-center bg-turf-lime hover:bg-turf-lime-hover active:bg-turf-lime-active text-turf-ink text-sm font-extrabold rounded-xl transition-colors cursor-pointer"
          >
            Lock Bay
          </Link>
        </div>
      </div>
    </TiltCard>
  );
}

function CourtsContent() {
  const searchParams = useSearchParams();
  const initialCity = searchParams.get('city') || '';
  const initialSearch = searchParams.get('search') || '';
  const initialDate = searchParams.get('date') || '';
  const initialTod = searchParams.get('tod') || '';

  const [courts, setCourts] = useState<Court[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [retryKey, setRetryKey] = useState(0);

  const [searchInput, setSearchInput] = useState(initialSearch);
  const [cityInput, setCityInput] = useState(initialCity);
  const [todFilter, setTodFilter] = useState(initialTod);
  const [filters, setFilters] = useState({
    city: initialCity,
    search: initialSearch,
    turf_type: '',
    has_ac: '',
    has_parking: '',
  });
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) => ({ ...prev, search: searchInput, city: cityInput }));
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput, cityInput]);

  useEffect(() => {
    let ignore = false;
    const fetchCourts = async () => {
      setLoading(true);
      setFetchError('');
      try {
        const params = new URLSearchParams();
        if (filters.city) params.append('city', filters.city);
        if (filters.search) params.append('search', filters.search);
        if (filters.turf_type) params.append('turf_type', filters.turf_type);
        if (filters.has_ac) params.append('has_ac', filters.has_ac);
        if (filters.has_parking) params.append('has_parking', filters.has_parking);
        params.append('page', page.toString());
        const response = await apiClient.get(`/courts/?${params.toString()}`);
        if (!ignore) {
          setCourts(response.data.results || response.data);
        }
      } catch (err) {
        if (!ignore) {
          console.error('Error fetching courts:', err);
          setFetchError('Could not load indoor cricket courts. Please check your connection and try again.');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };
    fetchCourts();
    return () => {
      ignore = true;
    };
  }, [filters, page, retryKey]);

  const visibleCourts = useMemo(
    () => courts.filter((c) => matchesTimeOfDay(c, todFilter)),
    [courts, todFilter]
  );

  const hasActiveFilters = Boolean(
    searchInput || cityInput || todFilter || filters.turf_type || filters.has_ac || filters.has_parking
  );

  const handleResetFilters = () => {
    setSearchInput('');
    setCityInput('');
    setTodFilter('');
    setFilters({
      city: '',
      search: '',
      turf_type: '',
      has_ac: '',
      has_parking: '',
    });
    setPage(1);
  };

  return (
    <div className="min-h-screen bg-studio-ground">
      {/* Studio Header */}
      <div className="bg-studio-surface border-b border-studio-border py-12 px-4">
        <div className="container mx-auto max-w-6xl flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-studio-secondary bg-studio-muted border border-studio-border px-3 py-1 rounded-full mb-3">
              <span className="w-1.5 h-1.5 rounded-full bg-turf-live" aria-hidden="true" />
              The Floodlight Crease · Verified Bays
            </span>
            <h1 className="font-display text-4xl md:text-6xl font-extrabold uppercase text-studio-ink tracking-tight mb-2">
              Find Your Perfect Turf
            </h1>
            <p className="text-sm md:text-base text-studio-secondary max-w-2xl">
              Explore certified indoor cricket pitches with live daylight, dusk, and floodlight slot availability.
            </p>
          </div>
          <div className="w-full lg:w-80 shrink-0">
            <WeatherWidget />
          </div>
        </div>
      </div>

      <div className="container mx-auto max-w-6xl px-4 py-10">
        {/* Filters Bar */}
        <div className="bg-studio-surface p-5 rounded-2xl border border-studio-border mb-10 shadow-sm space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-studio-subtle" size={16} aria-hidden="true" />
              <input
                type="text"
                aria-label="Search courts"
                placeholder="Search arenas..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink placeholder:text-studio-subtle hover:border-studio-border-strong focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none transition-colors"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>

            <input
              type="text"
              aria-label="Filter by city"
              placeholder="City (e.g. Karachi)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink placeholder:text-studio-subtle hover:border-studio-border-strong focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none transition-colors"
              value={cityInput}
              onChange={(e) => setCityInput(e.target.value)}
            />

            <select
              aria-label="Filter by turf type"
              className="w-full px-3.5 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink hover:border-studio-border-strong focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none transition-colors cursor-pointer"
              value={filters.turf_type}
              onChange={(e) => {
                setFilters((prev) => ({ ...prev, turf_type: e.target.value }));
                setPage(1);
              }}
            >
              <option value="">All Turf Types</option>
              <option value="ASTROTURF">AstroTurf</option>
              <option value="CARPET">Carpet</option>
              <option value="WOOD">Wood</option>
            </select>

            <select
              aria-label="Filter by lighting window"
              className="w-full px-3.5 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink hover:border-studio-border-strong focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none transition-colors cursor-pointer"
              value={todFilter}
              onChange={(e) => setTodFilter(e.target.value)}
            >
              <option value="">Any Lighting</option>
              <option value="day">Daylight (06:00–16:59)</option>
              <option value="dusk">Golden Dusk (17:00–18:59)</option>
              <option value="night">Floodlights (19:00+)</option>
            </select>

            <button
              type="button"
              aria-pressed={filters.has_ac === 'true'}
              onClick={() => {
                setFilters((prev) => ({ ...prev, has_ac: prev.has_ac === 'true' ? '' : 'true' }));
                setPage(1);
              }}
              className={`min-h-[44px] flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-bold border transition-colors cursor-pointer ${
                filters.has_ac === 'true'
                  ? 'bg-studio-ink text-studio-ground border-studio-ink'
                  : 'bg-studio-muted text-studio-secondary border-studio-border hover:text-studio-ink hover:border-studio-border-strong'
              }`}
            >
              <Wind size={15} aria-hidden="true" />
              <span>AC Cooled</span>
            </button>

            <button
              type="button"
              aria-pressed={filters.has_parking === 'true'}
              onClick={() => {
                setFilters((prev) => ({
                  ...prev,
                  has_parking: prev.has_parking === 'true' ? '' : 'true',
                }));
                setPage(1);
              }}
              className={`min-h-[44px] flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-bold border transition-colors cursor-pointer ${
                filters.has_parking === 'true'
                  ? 'bg-studio-ink text-studio-ground border-studio-ink'
                  : 'bg-studio-muted text-studio-secondary border-studio-border hover:text-studio-ink hover:border-studio-border-strong'
              }`}
            >
              <ParkingCircle size={15} aria-hidden="true" />
              <span>Parking</span>
            </button>
          </div>

          {(hasActiveFilters || initialDate) && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-studio-border text-xs">
              <div className="flex flex-wrap items-center gap-2 text-studio-secondary tabular-nums">
                <span>
                  Showing {loading ? '...' : visibleCourts.length} matching bay
                  {visibleCourts.length === 1 ? '' : 's'}
                </span>
                {initialDate && (
                  <span className="px-2 py-0.5 rounded-md bg-studio-muted border border-studio-border font-semibold text-studio-ink">
                    Target Date: {initialDate}
                  </span>
                )}
                {todFilter && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-floodlight-amber/15 border border-floodlight-amber/35 font-semibold text-floodlight-amber">
                    {todFilter === 'night' && <Moon size={11} aria-hidden="true" />}
                    {todFilter === 'dusk' && <Sunset size={11} aria-hidden="true" />}
                    {todFilter === 'day' && <Sun size={11} aria-hidden="true" />}
                    <span className="uppercase">{todFilter}</span>
                  </span>
                )}
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1.5 font-bold text-studio-ink hover:text-turf-text transition-colors cursor-pointer"
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  <span>Reset Filters</span>
                </button>
              )}
            </div>
          )}
        </div>

        {fetchError ? (
          <InlineErrorState
            title="Failed to load venues"
            message={fetchError}
            onRetry={() => setRetryKey((k) => k + 1)}
          />
        ) : loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="bg-studio-surface rounded-2xl border border-studio-border overflow-hidden p-5 space-y-4"
              >
                <SkeletonBlock className="h-44 w-full rounded-xl" />
                <div className="flex justify-between">
                  <SkeletonBlock className="h-5 w-1/2" />
                  <SkeletonBlock className="h-5 w-20" />
                </div>
                <SkeletonBlock className="h-4 w-1/3" />
                <SkeletonBlock className="h-7 w-32" />
                <SkeletonBlock className="h-10 w-full rounded-xl" />
              </div>
            ))}
          </div>
        ) : visibleCourts.length === 0 ? (
          <EmptyState
            icon={<Search size={24} aria-hidden="true" />}
            title="No courts match these filters"
            description="Try clearing your city search or lighting filters to see all available arenas."
            actionLabel={hasActiveFilters ? 'Reset Filters' : 'Back to Home'}
            onAction={hasActiveFilters ? handleResetFilters : undefined}
            actionHref={hasActiveFilters ? undefined : '/'}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {visibleCourts.map((court, idx) => (
              <CourtCard
                key={court.id}
                court={court}
                index={idx}
                selectedDate={initialDate || undefined}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function CourtsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-studio-ground container mx-auto max-w-6xl px-4 py-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {[1, 2, 3].map((i) => (
              <SkeletonBlock key={i} className="h-80 rounded-2xl" />
            ))}
          </div>
        </div>
      }
    >
      <CourtsContent />
    </Suspense>
  );
}
