"use client";

import React, { useMemo, useState } from 'react';
import { Lightbulb, Wind, Car, Moon, Sun, Sunset, CalendarDays } from 'lucide-react';
import { BookedSlot, Court } from '@/types';
import { SlotItem, SlotTimeOfDay, getSlotTimeOfDay, isSlotBooked } from '@/lib/slots';
import { formatSlotRange, formatTime24h } from '@/lib/format';

interface TurfVisualizerProps {
  court: Court;
  allSlots: SlotItem[];
  bookingDate: string;
  bookedSlots: BookedSlot[];
  selectedSlots: string[];
  isDayAvailable: boolean;
  isOvernight: boolean;
  onToggleSlot: (hour: string) => void;
}

const TURF_STYLES: Record<
  Court['turf_type'],
  {
    label: string;
    surfaceBg: string;
    pitchBg: string;
    borderAccent: string;
  }
> = {
  ASTROTURF: {
    label: 'AstroTurf',
    surfaceBg:
      'repeating-linear-gradient(90deg, rgba(16, 72, 46, 0.96) 0px, rgba(16, 72, 46, 0.96) 28px, rgba(20, 92, 58, 0.96) 28px, rgba(20, 92, 58, 0.96) 56px)',
    pitchBg: 'linear-gradient(180deg, #b29d74 0%, #c4af84 50%, #b29d74 100%)',
    borderAccent: 'border-white/25',
  },
  CARPET: {
    label: 'Carpet Turf',
    surfaceBg:
      'repeating-linear-gradient(0deg, rgba(14, 68, 56, 0.96) 0px, rgba(14, 68, 56, 0.96) 22px, rgba(18, 84, 68, 0.96) 22px, rgba(18, 84, 68, 0.96) 44px)',
    pitchBg: 'linear-gradient(180deg, #8aa99a 0%, #9ab8a9 50%, #8aa99a 100%)',
    borderAccent: 'border-white/25',
  },
  WOOD: {
    label: 'Indoor Wood',
    surfaceBg:
      'repeating-linear-gradient(90deg, rgba(124, 78, 42, 0.96) 0px, rgba(124, 78, 42, 0.96) 18px, rgba(142, 90, 50, 0.96) 18px, rgba(142, 90, 50, 0.96) 36px)',
    pitchBg: 'linear-gradient(180deg, #d2ad81 0%, #dcba91 50%, #d2ad81 100%)',
    borderAccent: 'border-white/25',
  },
};

const TIME_OF_DAY_META: Record<
  SlotTimeOfDay,
  {
    label: string;
    badgeClass: string;
    stageBg: string;
    stageBorder: string;
  }
> = {
  day: {
    label: 'Daylight · 06:00–16:59',
    badgeClass: 'bg-studio-muted border-studio-border text-studio-ink',
    stageBg: 'linear-gradient(180deg, #E7E4DC 0%, #D5D0C5 100%)',
    stageBorder: 'border-studio-border-strong',
  },
  dusk: {
    label: 'Golden Dusk · 17:00–18:59',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35',
    stageBg: 'linear-gradient(180deg, #3A2212 0%, #1F1714 58%, #16161A 100%)',
    stageBorder: 'border-amber-500/40',
  },
  night: {
    label: 'Prime Floodlights · 19:00+',
    badgeClass: 'bg-floodlight-amber/15 text-floodlight-amber border-floodlight-amber/35',
    stageBg: 'linear-gradient(180deg, #09090B 0%, #0E0E10 60%, #16161A 100%)',
    stageBorder: 'border-[#2A2A32]',
  },
};

const TIMELINE_BANDS: Array<{
  key: SlotTimeOfDay;
  title: string;
  windowLabel: string;
}> = [
  { key: 'day', title: 'Daylight', windowLabel: '06:00 – 16:59' },
  { key: 'dusk', title: 'Golden Dusk', windowLabel: '17:00 – 18:59' },
  { key: 'night', title: 'Prime Floodlights', windowLabel: '19:00+' },
];

export default function TurfVisualizer({
  court,
  allSlots,
  bookingDate,
  bookedSlots,
  selectedSlots,
  isDayAvailable,
  isOvernight,
  onToggleSlot,
}: TurfVisualizerProps) {
  const [hoveredHour, setHoveredHour] = useState<string | null>(null);

  const turfTheme = TURF_STYLES[court.turf_type] || TURF_STYLES.ASTROTURF;

  const timeOfDay: SlotTimeOfDay = useMemo(() => {
    if (hoveredHour) {
      return getSlotTimeOfDay(hoveredHour);
    }
    if (selectedSlots.length > 0) {
      const modes = selectedSlots.map((h) => getSlotTimeOfDay(h));
      if (modes.includes('night')) return 'night';
      if (modes.includes('dusk')) return 'dusk';
      return 'day';
    }
    return isOvernight ? 'night' : 'day';
  }, [hoveredHour, selectedSlots, isOvernight]);

  const orderedSelected = useMemo(
    () => allSlots.filter((s) => selectedSlots.includes(s.hour)),
    [allSlots, selectedSlots]
  );

  const slotsByBand = useMemo(() => {
    const grouped: Record<SlotTimeOfDay, SlotItem[]> = {
      day: [],
      dusk: [],
      night: [],
    };
    for (const slot of allSlots) {
      grouped[getSlotTimeOfDay(slot.hour)].push(slot);
    }
    return grouped;
  }, [allSlots]);

  const activeRangeLabel = useMemo(() => {
    if (hoveredHour) {
      return `Previewing ${formatSlotRange(hoveredHour)}`;
    }
    if (orderedSelected.length > 0) {
      const first = orderedSelected[0];
      const last = orderedSelected[orderedSelected.length - 1];
      const lastH = parseInt(last.hour.split(':')[0], 10);
      const nextH = `${String((lastH + 1) % 24).padStart(2, '0')}:00`;
      return `${formatTime24h(first.hour)} – ${formatTime24h(nextH)} (${orderedSelected.length} hr${orderedSelected.length > 1 ? 's' : ''})`;
    }
    return isDayAvailable
      ? 'Hover or tap any timeline band below to preview stadium lighting'
      : 'Venue closed on selected day';
  }, [hoveredHour, orderedSelected, isDayAvailable]);

  const modeMeta = TIME_OF_DAY_META[timeOfDay];
  const isNight = timeOfDay === 'night';
  const isDusk = timeOfDay === 'dusk';
  const isDay = timeOfDay === 'day';

  return (
    <div className="bg-studio-surface border border-studio-border shadow-sm rounded-2xl p-6 md:p-8 space-y-6">
      {/* Header & Live Environment Badges */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl md:text-2xl font-extrabold text-studio-ink tracking-tight">
            Interactive Pitch Preview
          </h2>
          <p className="text-xs text-studio-secondary mt-0.5 tabular-nums">
            {activeRangeLabel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-studio-muted border border-studio-border text-studio-ink">
            {turfTheme.label}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-colors ${modeMeta.badgeClass}`}
          >
            {isNight ? (
              <Moon size={12} aria-hidden="true" />
            ) : isDusk ? (
              <Sunset size={12} aria-hidden="true" />
            ) : (
              <Sun size={12} aria-hidden="true" />
            )}
            <span>{modeMeta.label}</span>
          </span>
          {court.has_ac && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-studio-muted border border-studio-border text-studio-secondary">
              <Wind size={12} aria-hidden="true" /> AC Cooled
            </span>
          )}
          {court.has_parking && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-studio-muted border border-studio-border text-studio-secondary">
              <Car size={12} aria-hidden="true" /> Parking
            </span>
          )}
        </div>
      </div>

      {/* Angled 2.5D Time-of-Day Indoor Court Stage */}
      <div
        className={`relative rounded-2xl p-4 sm:p-6 overflow-hidden border transition-all duration-500 ${modeMeta.stageBorder}`}
        style={{ background: modeMeta.stageBg }}
      >
        {/* Daylight Crisp Sun Wash (06:00 - 16:59) */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
            isDay ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            background:
              'radial-gradient(ellipse 80% 55% at 22% 8%, rgba(255, 255, 255, 0.72), transparent 62%), linear-gradient(125deg, rgba(255, 252, 240, 0.35) 0%, transparent 55%)',
          }}
        />

        {/* Golden Dusk Horizon Sweep (17:00 - 18:59) */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
            isDusk ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            background:
              'radial-gradient(ellipse 90% 65% at 15% 15%, rgba(245, 158, 11, 0.36), transparent 65%), radial-gradient(circle at 88% 20%, rgba(234, 88, 12, 0.24), transparent 52%)',
          }}
        />

        {/* Night Stadium Floodlight Corner Glows (19:00+) */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
            isNight ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            background:
              'radial-gradient(circle at 8% 12%, rgba(245, 158, 11, 0.30), transparent 36%), radial-gradient(circle at 92% 12%, rgba(245, 158, 11, 0.30), transparent 36%), radial-gradient(circle at 8% 88%, rgba(245, 158, 11, 0.22), transparent 34%), radial-gradient(circle at 92% 88%, rgba(245, 158, 11, 0.22), transparent 34%)',
          }}
        />

        {/* Perspective Container */}
        <div className="[perspective:1100px] py-2 sm:py-4">
          <div
            className={`relative mx-auto max-w-xl h-48 sm:h-56 rounded-2xl border-2 ${turfTheme.borderAccent} transition-all duration-500 overflow-hidden`}
            style={{
              transform: 'rotateX(34deg) scale(0.96)',
              transformStyle: 'preserve-3d',
              background: turfTheme.surfaceBg,
              boxShadow: isDay
                ? '14px 26px 38px rgba(17, 17, 19, 0.28), inset 0 1px 0 rgba(255,255,255,0.35)'
                : isDusk
                ? '18px 28px 44px rgba(20, 10, 4, 0.55), inset 0 0 28px rgba(245, 158, 11, 0.18)'
                : '0 24px 48px rgba(0, 0, 0, 0.72), 0 0 28px rgba(16, 185, 129, 0.18)',
            }}
          >
            {/* 4 Diagonal Stadium Floodlight Beams (Night Only) */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
                isNight ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <div
                className="absolute top-0 left-0 w-1/2 h-1/2"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(254, 243, 199, 0.24) 0%, rgba(245, 158, 11, 0.08) 42%, transparent 72%)',
                }}
              />
              <div
                className="absolute top-0 right-0 w-1/2 h-1/2"
                style={{
                  background:
                    'linear-gradient(225deg, rgba(254, 243, 199, 0.24) 0%, rgba(245, 158, 11, 0.08) 42%, transparent 72%)',
                }}
              />
              <div
                className="absolute bottom-0 left-0 w-1/2 h-1/2"
                style={{
                  background:
                    'linear-gradient(45deg, rgba(254, 243, 199, 0.2) 0%, rgba(245, 158, 11, 0.06) 40%, transparent 70%)',
                }}
              />
              <div
                className="absolute bottom-0 right-0 w-1/2 h-1/2"
                style={{
                  background:
                    'linear-gradient(315deg, rgba(254, 243, 199, 0.2) 0%, rgba(245, 158, 11, 0.06) 40%, transparent 70%)',
                }}
              />
            </div>

            {/* Golden Dusk Directional Shadow Overlay */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
                isDusk ? 'opacity-100' : 'opacity-0'
              }`}
              style={{
                background:
                  'linear-gradient(115deg, rgba(251, 191, 36, 0.2) 0%, transparent 48%, rgba(14, 14, 16, 0.28) 100%)',
              }}
            />

            {/* Daylight Crisp Sun Cast */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
                isDay ? 'opacity-100' : 'opacity-0'
              }`}
              style={{
                background:
                  'linear-gradient(125deg, rgba(255, 255, 255, 0.16) 0%, transparent 55%, rgba(14, 14, 16, 0.14) 100%)',
              }}
            />

            {/* 4 Corner Floodlight Towers */}
            {[
              'top-2 left-2',
              'top-2 right-2',
              'bottom-2 left-2',
              'bottom-2 right-2',
            ].map((pos, idx) => (
              <div
                key={idx}
                className={`absolute ${pos} z-10 flex items-center justify-center w-6 h-6 rounded-full border transition-all duration-300 ${
                  isNight
                    ? 'bg-amber-300 border-amber-100 text-[#09090B] shadow-[0_0_20px_rgba(245,158,11,0.9)]'
                    : isDusk
                    ? 'bg-amber-500/85 border-amber-300 text-[#09090B] shadow-[0_0_10px_rgba(245,158,11,0.45)]'
                    : 'bg-[#1F1F24] border-[#3E3E4A] text-[#9CA3AF]'
                }`}
                title={
                  isNight
                    ? 'Floodlights Active'
                    : isDusk
                    ? 'Floodlights Warming Up'
                    : 'Floodlight Standby'
                }
              >
                <Lightbulb size={12} aria-hidden="true" />
              </div>
            ))}

            {/* Sideline AC Vent Indicators */}
            {court.has_ac && (
              <>
                <div className="absolute left-3 top-1/2 -translate-y-1/2 flex flex-col gap-2">
                  <span className="w-1.5 h-6 rounded-full bg-white/75 shadow-[0_0_8px_rgba(255,255,255,0.4)]" />
                  <span className="w-1.5 h-6 rounded-full bg-white/75 shadow-[0_0_8px_rgba(255,255,255,0.4)]" />
                </div>
                <div className="absolute right-3 top-1/2 -translate-y-1/2 flex flex-col gap-2">
                  <span className="w-1.5 h-6 rounded-full bg-white/75 shadow-[0_0_8px_rgba(255,255,255,0.4)]" />
                  <span className="w-1.5 h-6 rounded-full bg-white/75 shadow-[0_0_8px_rgba(255,255,255,0.4)]" />
                </div>
              </>
            )}

            {/* Inner Boundary Oval */}
            <div
              className={`absolute inset-4 rounded-xl border pointer-events-none transition-colors duration-500 ${
                isNight ? 'border-emerald-400/45' : 'border-white/30'
              }`}
            />

            {/* 22-Yard Center Pitch Strip */}
            <div
              className={`absolute inset-y-4 left-1/2 -translate-x-1/2 w-24 sm:w-28 rounded-md border shadow-inner transition-all duration-300 ${
                orderedSelected.length > 0
                  ? 'border-emerald-300 ring-2 ring-emerald-400/90 shadow-[0_0_26px_rgba(16,185,129,0.45)]'
                  : isNight
                  ? 'border-amber-200/60 shadow-[0_0_24px_rgba(245,158,11,0.22)]'
                  : 'border-white/45'
              }`}
              style={{ background: turfTheme.pitchBg }}
            >
              {/* Top Bowling & Popping Creases + Stumps */}
              <div
                className={`absolute top-3 inset-x-1.5 h-px transition-all duration-300 ${
                  isNight ? 'bg-white shadow-[0_0_8px_rgba(255,255,255,0.85)]' : 'bg-white/85'
                }`}
              />
              <div
                className={`absolute top-7 inset-x-0 h-0.5 transition-all duration-300 ${
                  isNight ? 'bg-white shadow-[0_0_10px_rgba(255,255,255,0.95)]' : 'bg-white/90'
                }`}
              />
              <div className="absolute top-2 left-1/2 -translate-x-1/2 flex gap-1">
                {[0, 1, 2].map((s) => (
                  <span
                    key={s}
                    className="w-1 h-2.5 rounded-sm bg-amber-100 transition-shadow duration-500"
                    style={{
                      boxShadow: isDay
                        ? '4px 3px 2px rgba(17, 17, 19, 0.45)'
                        : isDusk
                        ? '7px 4px 3px rgba(67, 20, 7, 0.55)'
                        : '0 0 6px rgba(254, 243, 199, 0.7)',
                    }}
                  />
                ))}
              </div>

              {/* Center Match Indicator */}
              <div className="absolute inset-0 flex items-center justify-center px-1 text-center">
                <span
                  className={`px-2 py-1 rounded-md text-[10px] font-extrabold uppercase tracking-wider shadow-sm transition-colors tabular-nums ${
                    !isDayAvailable
                      ? 'bg-rose-950/90 text-rose-200 border border-rose-800/60'
                      : orderedSelected.length > 0
                      ? 'bg-turf-lime text-turf-ink'
                      : 'bg-[#0E0E10]/90 text-[#F4F4F6] border border-[#2A2A32]'
                  }`}
                >
                  {!isDayAvailable
                    ? 'Closed'
                    : orderedSelected.length > 0
                    ? `${orderedSelected.length}h Locked`
                    : '22 Yards'}
                </span>
              </div>

              {/* Bottom Bowling & Popping Creases + Stumps */}
              <div
                className={`absolute bottom-7 inset-x-0 h-0.5 transition-all duration-300 ${
                  isNight ? 'bg-white shadow-[0_0_10px_rgba(255,255,255,0.95)]' : 'bg-white/90'
                }`}
              />
              <div
                className={`absolute bottom-3 inset-x-1.5 h-px transition-all duration-300 ${
                  isNight ? 'bg-white shadow-[0_0_8px_rgba(255,255,255,0.85)]' : 'bg-white/85'
                }`}
              />
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
                {[0, 1, 2].map((s) => (
                  <span
                    key={s}
                    className="w-1 h-2.5 rounded-sm bg-amber-100 transition-shadow duration-500"
                    style={{
                      boxShadow: isDay
                        ? '4px 3px 2px rgba(17, 17, 19, 0.45)'
                        : isDusk
                        ? '7px 4px 3px rgba(67, 20, 7, 0.55)'
                        : '0 0 6px rgba(254, 243, 199, 0.7)',
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3-Band Stadium Timeline Tape */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-studio-secondary">
          <span className="font-bold flex items-center gap-1.5 tabular-nums uppercase tracking-wider text-[11px]">
            <CalendarDays size={14} className="text-turf-text" aria-hidden="true" />
            Stadium Timeline Tape · {bookingDate}
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-turf-lime inline-block" /> Selected
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sunset size={11} className="text-floodlight-amber" aria-hidden="true" /> Dusk
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Moon size={11} className="text-floodlight-amber" aria-hidden="true" /> Floodlights
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-studio-danger/30 border border-studio-danger/40 inline-block" /> Booked
            </span>
          </div>
        </div>

        <div className="space-y-3">
          {TIMELINE_BANDS.map((band) => {
            const bandSlots = slotsByBand[band.key];
            if (bandSlots.length === 0) return null;

            return (
              <div
                key={band.key}
                className="p-3.5 rounded-xl bg-studio-ground border border-studio-border space-y-2.5"
              >
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
                  <span className="inline-flex items-center gap-1.5 text-studio-ink">
                    {band.key === 'day' && <Sun size={12} className="text-studio-secondary" aria-hidden="true" />}
                    {band.key === 'dusk' && <Sunset size={12} className="text-floodlight-amber" aria-hidden="true" />}
                    {band.key === 'night' && <Moon size={12} className="text-floodlight-amber" aria-hidden="true" />}
                    <span>{band.title}</span>
                  </span>
                  <span className="text-studio-subtle tabular-nums">{band.windowLabel}</span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {bandSlots.map((slot) => {
                    const booked = isSlotBooked(slot, bookingDate, bookedSlots);
                    const selected = selectedSlots.includes(slot.hour);

                    return (
                      <button
                        key={slot.hour}
                        type="button"
                        disabled={booked || !isDayAvailable}
                        aria-pressed={selected}
                        onClick={() => onToggleSlot(slot.hour)}
                        onMouseEnter={() => setHoveredHour(slot.hour)}
                        onMouseLeave={() => setHoveredHour(null)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold tabular-nums transition-colors border flex items-center gap-1.5 ${
                          !isDayAvailable
                            ? 'bg-studio-muted/50 text-studio-subtle border-transparent cursor-not-allowed opacity-50'
                            : booked
                            ? 'bg-studio-danger/10 text-studio-danger/75 border-studio-danger/25 cursor-not-allowed line-through'
                            : selected
                            ? 'bg-turf-lime text-turf-ink border-turf-lime font-extrabold cursor-pointer'
                            : 'bg-studio-surface text-studio-ink border-studio-border hover:border-studio-border-strong cursor-pointer active:scale-[0.98]'
                        }`}
                      >
                        <span>{formatSlotRange(slot.hour)}</span>
                        {slot.isNextDay && <span className="opacity-70 text-[10px]">+1d</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
