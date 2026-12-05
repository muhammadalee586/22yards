"use client";

import React, { Suspense, useState, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import apiClient, { extractApiError } from '@/lib/apiClient';
import { AvailabilitySlot, BookedSlot, Court, Review } from '@/types';
import {
  Calendar,
  Clock,
  MapPin,
  Star,
  ChevronLeft,
  Phone,
  MessageSquare,
  Moon,
  Sun,
  AlertTriangle,
  Search,
  Lock,
  CheckCircle2,
  Ticket,
} from 'lucide-react';
import { formatPKR, formatSlotRange, formatTime12h, getArenaImage } from '@/lib/format';
import {
  MatchSession,
  SlotItem,
  generateHourSlots,
  getNextDate,
  getPktToday,
  getSlotSession,
  getUpcomingDates,
  isSlotBooked,
  isSlotPassed,
} from '@/lib/slots';
import { useAuthStore } from '@/store/useAuthStore';
import { toast } from '@/store/useToastStore';
import TurfVisualizer from '@/components/courts/TurfVisualizer';
import { EmptyState, InlineErrorState, SkeletonBlock } from '@/components/ui/StatePrimitives';

interface PendingBookingDraft {
  date?: string;
  selectedSlots?: string[];
  contactNumber?: string;
}

const emptySubscribe = () => () => {};

function CourtDetailsContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const courtId = String(params.id || '');
  const queryDate = searchParams.get('date');
  const { user, hasHydrated } = useAuthStore();

  const clientPktToday = getPktToday();

  const rawDraft = useSyncExternalStore(
    emptySubscribe,
    () => (courtId ? sessionStorage.getItem(`pending-booking-${courtId}`) : null),
    () => null
  );

  const draft = useMemo(() => {
    if (!rawDraft) return null;
    try {
      return JSON.parse(rawDraft) as PendingBookingDraft;
    } catch {
      return null;
    }
  }, [rawDraft]);

  const [court, setCourt] = useState<Court | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [availability, setAvailability] = useState<{
    opening_time: string;
    closing_time: string;
    today_pkt?: string;
    booked_slots: BookedSlot[];
    slots?: AvailabilitySlot[];
  } | null>(null);
  const [dateOverride, setDateOverride] = useState<string | null>(null);
  const [selectedSlots, setSelectedSlots] = useState<string[]>([]);
  const [contactOverride, setContactOverride] = useState<string | null>(null);
  const [restoredNotice, setRestoredNotice] = useState(false);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [error, setError] = useState('');

  // Review submission state
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  const restoredDraftRef = useRef(false);

  const today = availability?.today_pkt || clientPktToday;
  const safeQueryDate = queryDate && queryDate >= today ? queryDate : null;
  const bookingDate =
    dateOverride ??
    (draft?.date && draft.date >= today ? draft.date : null) ??
    safeQueryDate ??
    today;
  const contactNumber =
    contactOverride ?? draft?.contactNumber ?? (hasHydrated ? user?.phone_number : '') ?? '';

  const quickDates = useMemo(() => getUpcomingDates(today, 7), [today]);

  useEffect(() => {
    if (!courtId) return;

    let ignore = false;
    const fetchData = async () => {
      try {
        setFetchError('');
        const [courtRes, availRes, reviewsRes] = await Promise.all([
          apiClient.get(`/courts/${courtId}/`),
          apiClient.get(`/courts/${courtId}/availability/?date=${bookingDate}`),
          apiClient.get(`/reviews/?court=${courtId}`).catch(() => ({ data: [] })),
        ]);
        if (ignore) return;
        setCourt(courtRes.data);
        setAvailability(availRes.data);
        setReviews(reviewsRes.data.results || reviewsRes.data || []);

        const slotsToRestore = !restoredDraftRef.current ? draft?.selectedSlots : null;
        if (!restoredDraftRef.current) {
          restoredDraftRef.current = true;
        }

        if (slotsToRestore && slotsToRestore.length > 0) {
          const generated = generateHourSlots(
            availRes.data.opening_time,
            availRes.data.closing_time
          );
          const validRestored = slotsToRestore.filter((h) => {
            const slotObj = generated.find((s) => s.hour === h);
            if (!slotObj) return false;
            const booked = isSlotBooked(
              slotObj,
              bookingDate,
              availRes.data.booked_slots,
              availRes.data.slots
            );
            const passed = isSlotPassed(slotObj, bookingDate, availRes.data.slots);
            return !booked && !passed;
          });
          setSelectedSlots(validRestored);
          if (validRestored.length > 0) {
            setRestoredNotice(true);
          }
        } else {
          setSelectedSlots([]);
        }
      } catch (err: unknown) {
        if (!ignore) {
          console.error('Error fetching court details:', err);
          const status = (err as { response?: { status?: number } })?.response?.status;
          if (status !== 404) {
            setFetchError('Unable to load arena details and slot availability.');
          }
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };
    fetchData();
    return () => {
      ignore = true;
    };
  }, [courtId, bookingDate, retryKey, draft]);

  const toggleSlot = (slot: string) => {
    setRestoredNotice(false);
    setSelectedSlots((prev) =>
      prev.includes(slot) ? prev.filter((s) => s !== slot) : [...prev, slot]
    );
  };

  const allSlots = useMemo(
    () =>
      availability
        ? generateHourSlots(availability.opening_time, availability.closing_time)
        : [],
    [availability]
  );

  const slotsBySession = useMemo(() => {
    const grouped: Record<MatchSession, SlotItem[]> = { day: [], prime: [] };
    for (const s of allSlots) {
      grouped[getSlotSession(s)].push(s);
    }
    return grouped;
  }, [allSlots]);

  const [by, bm, bd] = bookingDate.split('-').map(Number);
  const selectedDateObj = new Date(by, (bm || 1) - 1, bd || 1);
  const DAY_CODES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const selectedDayCode = DAY_CODES[selectedDateObj.getDay()];
  const isDayAvailable =
    court?.operating_days && court.operating_days.length > 0
      ? court.operating_days.includes(selectedDayCode)
      : true;
  const isOvernight = court ? court.closing_time <= court.opening_time : false;

  const getBookingTimes = () => {
    if (selectedSlots.length === 0 || allSlots.length === 0) return null;

    const orderedSelected = allSlots.filter((s) => selectedSlots.includes(s.hour));
    if (orderedSelected.length === 0) return null;

    const first = orderedSelected[0];
    const last = orderedSelected[orderedSelected.length - 1];

    const startDate = first.isNextDay ? getNextDate(bookingDate) : bookingDate;
    const startTime = first.hour;

    const lastH = parseInt(last.hour.split(':')[0], 10);
    const nextH = (lastH + 1) % 24;
    const endTime = `${String(nextH).padStart(2, '0')}:00`;
    const endDate = last.isNextDay || lastH === 23 ? getNextDate(bookingDate) : bookingDate;

    return { startDate, endDate, startTime, endTime };
  };

  const isContiguous = (): boolean => {
    if (selectedSlots.length <= 1) return true;
    const indices = allSlots
      .map((s, idx) => (selectedSlots.includes(s.hour) ? idx : -1))
      .filter((idx) => idx !== -1);
    for (let i = 1; i < indices.length; i++) {
      if (indices[i] !== indices[i - 1] + 1) return false;
    }
    return true;
  };

  const totalHours = selectedSlots.length;
  const totalCost = court ? parseFloat(court.price_per_hour) * totalHours : 0;
  const times = getBookingTimes();

  const saveDraftAndRedirectToLogin = () => {
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem(
          `pending-booking-${courtId}`,
          JSON.stringify({
            date: bookingDate,
            selectedSlots,
            contactNumber: contactNumber.trim(),
          })
        );
      } catch {
        // Ignore storage quota errors
      }
    }
    toast.info('Sign in to confirm your booking — your selected slots are saved.');
    router.push(`/login?next=${encodeURIComponent(`/courts/${courtId}`)}`);
  };

  const handleBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!user) {
      saveDraftAndRedirectToLogin();
      return;
    }

    if (!isDayAvailable) {
      const dayMsg = `Court is closed on ${selectedDayCode}s. Operating days: ${court?.operating_days?.join(', ')}`;
      setError(dayMsg);
      toast.error(dayMsg);
      return;
    }

    if (selectedSlots.length === 0) {
      setError('Please select at least one available hour slot.');
      return;
    }
    if (!isContiguous()) {
      setError('Please select consecutive hour slots only.');
      return;
    }
    if (!contactNumber.trim()) {
      setError('Please enter your contact number so the court owner can reach you.');
      return;
    }
    if (!/^[0-9+\-\s()]{7,15}$/.test(contactNumber.trim())) {
      setError('Please enter a valid contact number (7–15 digits).');
      return;
    }

    setBookingLoading(true);
    try {
      const bookingTimes = getBookingTimes();
      if (!bookingTimes) {
        setError('Please select a valid time slot.');
        return;
      }

      await apiClient.post('/bookings/', {
        court: courtId,
        date: bookingTimes.startDate,
        end_date: bookingTimes.endDate,
        start_time: bookingTimes.startTime.length === 5 ? `${bookingTimes.startTime}:00` : bookingTimes.startTime,
        end_time: bookingTimes.endTime.length === 5 ? `${bookingTimes.endTime}:00` : bookingTimes.endTime,
        contact_number: contactNumber.trim(),
        advance_payment: '0.00',
      });
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem(`pending-booking-${courtId}`);
      }
      toast.success('Match Pass confirmed! Enjoy your game.');
      router.push('/dashboard');
    } catch (err: unknown) {
      const msg = extractApiError(err, 'Booking failed. Please try again.');
      setError(msg);
      toast.error(msg);
    } finally {
      setBookingLoading(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError('');
    if (!user) {
      toast.info('Please sign in to leave a review.');
      router.push(`/login?next=${encodeURIComponent(`/courts/${courtId}`)}`);
      return;
    }
    if (!newComment.trim()) {
      const msg = 'Please enter a review comment.';
      setReviewError(msg);
      toast.warning(msg);
      return;
    }

    try {
      setReviewSubmitting(true);
      const res = await apiClient.post<Review>('/reviews/', {
        court: courtId,
        rating: newRating,
        comment: newComment.trim(),
      });
      toast.success('Review submitted successfully.');
      setReviews([res.data, ...reviews]);
      setNewComment('');
      setReviewError('');
      const refreshedCourt = await apiClient.get(`/courts/${courtId}/`).catch(() => null);
      if (refreshedCourt?.data) {
        setCourt(refreshedCourt.data);
      }
    } catch (err: unknown) {
      const msg = extractApiError(
        err,
        'Only players with a completed match at this venue can review.'
      );
      setReviewError(msg);
      toast.error(msg);
    } finally {
      setReviewSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-studio-ground">
        <div className="container mx-auto max-w-6xl px-4 py-8 space-y-6">
          <SkeletonBlock className="h-5 w-32" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-studio-surface rounded-2xl border border-studio-border overflow-hidden">
                <SkeletonBlock className="h-80 w-full rounded-none" />
                <div className="p-8 space-y-4">
                  <SkeletonBlock className="h-8 w-2/3" />
                  <SkeletonBlock className="h-4 w-1/2" />
                  <div className="grid grid-cols-3 md:grid-cols-6 gap-3 pt-4">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                      <SkeletonBlock key={i} className="h-16 rounded-xl" />
                    ))}
                  </div>
                </div>
              </div>
              <SkeletonBlock className="h-80 rounded-2xl" />
            </div>
            <SkeletonBlock className="h-[520px] rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="min-h-screen bg-studio-ground py-12 px-4">
        <div className="container mx-auto max-w-2xl">
          <InlineErrorState
            title="Could not load arena"
            message={fetchError}
            onRetry={() => {
              setLoading(true);
              setRetryKey((k) => k + 1);
            }}
          />
        </div>
      </div>
    );
  }

  if (!court) {
    return (
      <div className="min-h-screen bg-studio-ground py-16 px-4">
        <div className="container mx-auto max-w-xl">
          <EmptyState
            icon={<Search size={24} aria-hidden="true" />}
            title="Arena not found"
            description="This cricket court may have been removed or is temporarily unavailable."
            actionLabel="Explore All Courts"
            actionHref="/courts"
          />
        </div>
      </div>
    );
  }

  const isGuest = hasHydrated && !user;
  const bayNumber = String(court.id).padStart(2, '0');

  return (
    <div className="min-h-screen bg-studio-ground">
      <div className="container mx-auto max-w-6xl px-4 py-8">
        <Link
          href="/courts"
          className="inline-flex items-center gap-1.5 min-h-[44px] px-2 -ml-2 rounded-lg text-sm font-semibold text-studio-secondary hover:text-studio-ink mb-4 transition-colors"
        >
          <ChevronLeft size={17} aria-hidden="true" />
          <span>Back to Arenas</span>
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Court Info, Timeline Tape & Visualizer */}
          <div className="lg:col-span-2 space-y-8">
            <div className="bg-studio-surface border border-studio-border shadow-sm rounded-2xl overflow-hidden">
              <div className="relative h-72 sm:h-96 bg-studio-muted">
                <img
                  src={getArenaImage(court.main_image, Math.max(0, court.id - 1))}
                  alt={court.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-4 left-4 px-3 py-1 rounded-md bg-[#090A0D]/90 text-[#F8FAFC] border border-white/15 text-xs font-extrabold uppercase tracking-widest tabular-nums">
                  BAY #{bayNumber}
                </div>
              </div>
              <div className="p-6 sm:p-8">
                <div className="flex flex-wrap justify-between items-start gap-4 mb-3">
                  <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase text-studio-ink tracking-tight leading-none">
                    {court.name}
                  </h1>
                  <div className="inline-flex items-center gap-1.5 bg-studio-muted border border-studio-border text-studio-ink px-3 py-1 rounded-full text-sm font-bold tabular-nums">
                    <Star size={14} fill="currentColor" className="text-floodlight-amber" aria-hidden="true" />
                    <span>{court.average_rating}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-sm text-studio-secondary mb-5">
                  <MapPin size={16} className="text-turf-text shrink-0" aria-hidden="true" />
                  <span>{court.address}, {court.city}</span>
                </div>
                <p className="text-sm sm:text-base text-studio-secondary mb-7 leading-relaxed">
                  {court.description}
                </p>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                  <div className="p-3.5 bg-studio-muted border border-studio-border rounded-xl text-center">
                    <span className="block text-[10px] text-studio-subtle uppercase font-bold tracking-wider mb-1">
                      Price
                    </span>
                    <span className="text-sm font-extrabold text-turf-text tabular-nums">
                      {formatPKR(court.price_per_hour)}/hr
                    </span>
                  </div>
                  <div className="p-3.5 bg-studio-muted border border-studio-border rounded-xl text-center">
                    <span className="block text-[10px] text-studio-subtle uppercase font-bold tracking-wider mb-1">
                      Turf
                    </span>
                    <span className="text-sm font-bold text-studio-ink">{court.turf_type}</span>
                  </div>
                  <div className="p-3.5 bg-studio-muted border border-studio-border rounded-xl text-center">
                    <span className="block text-[10px] text-studio-subtle uppercase font-bold tracking-wider mb-1">
                      Timings
                    </span>
                    <span className="text-xs font-bold text-studio-ink tabular-nums block mt-0.5">
                      {formatSlotRange(court.opening_time, court.closing_time)}
                    </span>
                  </div>
                  <div className="p-3.5 bg-studio-muted border border-studio-border rounded-xl text-center">
                    <span className="block text-[10px] text-studio-subtle uppercase font-bold tracking-wider mb-1">
                      Open Days
                    </span>
                    <span className="text-xs font-bold text-studio-ink block mt-0.5">
                      {court.operating_days && court.operating_days.length === 7
                        ? 'All 7 Days'
                        : court.operating_days?.join(', ') || 'All Days'}
                    </span>
                  </div>
                  <div className="p-3.5 bg-studio-muted border border-studio-border rounded-xl text-center">
                    <span className="block text-[10px] text-studio-subtle uppercase font-bold tracking-wider mb-1">
                      AC
                    </span>
                    <span className="text-sm font-bold text-studio-ink">{court.has_ac ? 'Yes' : 'No'}</span>
                  </div>
                  <div className="p-3.5 bg-studio-muted border border-studio-border rounded-xl text-center">
                    <span className="block text-[10px] text-studio-subtle uppercase font-bold tracking-wider mb-1">
                      Parking
                    </span>
                    <span className="text-sm font-bold text-studio-ink">{court.has_parking ? 'Yes' : 'No'}</span>
                  </div>
                </div>

                {isOvernight && (
                  <div className="mt-4 p-3.5 bg-studio-muted border border-studio-border rounded-xl flex items-center gap-2.5 text-xs text-studio-secondary">
                    <Moon size={16} className="text-floodlight-amber flex-shrink-0" aria-hidden="true" />
                    <span>
                      <strong className="text-studio-ink">Late-Night Floodlight Venue:</strong>{' '}
                      Operating cleanly through {formatTime12h(court.closing_time)} PKT.
                    </span>
                  </div>
                )}
              </div>
            </div>

            <TurfVisualizer
              court={court}
              allSlots={allSlots}
              bookingDate={bookingDate}
              bookedSlots={availability?.booked_slots ?? []}
              serverSlots={availability?.slots}
              selectedSlots={selectedSlots}
              isDayAvailable={isDayAvailable}
              isOvernight={isOvernight}
              onToggleSlot={toggleSlot}
            />

            {/* Reviews & Ratings Section */}
            <div className="bg-studio-surface border border-studio-border shadow-sm rounded-2xl p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-studio-ink flex items-center gap-2.5 tracking-tight">
                    <MessageSquare className="text-turf-text" size={20} aria-hidden="true" />
                    <span>Verified Player Reviews</span>
                  </h2>
                  <p className="text-xs text-studio-secondary mt-1">
                    Feedback from players who completed matches at this turf
                  </p>
                </div>
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-studio-muted border border-studio-border text-studio-ink font-bold text-sm tabular-nums">
                  <Star size={14} fill="currentColor" className="text-floodlight-amber" aria-hidden="true" />
                  <span>{court.average_rating} ({reviews.length})</span>
                </div>
              </div>

              {!hasHydrated ? (
                <SkeletonBlock className="h-28 rounded-2xl" />
              ) : isGuest ? (
                <div className="p-5 bg-studio-muted border border-studio-border rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-xl bg-floodlight-amber/15 text-turf-text shrink-0">
                      <Lock size={17} aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-extrabold text-studio-ink">
                        Write a Verified Review
                      </p>
                      <p className="text-xs text-studio-secondary mt-0.5">
                        Sign in with your player account after completing a match at this arena to post a rating.
                      </p>
                    </div>
                  </div>
                  <Link
                    href={`/login?next=${encodeURIComponent(`/courts/${courtId}`)}`}
                    className="self-start sm:self-auto min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-turf-lime hover:bg-turf-lime-hover text-turf-ink text-xs font-extrabold transition-colors whitespace-nowrap"
                  >
                    Sign In to Review
                  </Link>
                </div>
              ) : (
                <form
                  onSubmit={handleReviewSubmit}
                  className="p-5 bg-studio-muted border border-studio-border rounded-2xl space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-studio-ink">Write a Review</span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          aria-label={`Rate ${star} out of 5 stars`}
                          onClick={() => setNewRating(star)}
                          className={`min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-md transition-colors cursor-pointer ${
                            star <= newRating ? 'text-floodlight-amber' : 'text-studio-subtle/40 hover:text-studio-subtle'
                          }`}
                        >
                          <Star size={18} fill={star <= newRating ? 'currentColor' : 'none'} aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    aria-label="Review comment"
                    placeholder="Share your experience with lighting, bounce, or turf quality..."
                    value={newComment}
                    onChange={(e) => {
                      setNewComment(e.target.value);
                      if (reviewError) setReviewError('');
                    }}
                    disabled={reviewSubmitting}
                    className="w-full px-4 py-2.5 rounded-xl border border-studio-border bg-studio-surface text-sm text-studio-ink placeholder:text-studio-subtle outline-none focus-visible:border-turf-lime disabled:opacity-50"
                  />

                  {reviewError && (
                    <div
                      role="alert"
                      className="p-3 rounded-xl bg-studio-danger/10 border border-studio-danger/30 text-studio-danger text-xs font-semibold"
                    >
                      {reviewError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-studio-subtle">
                      Available to players with a completed match at this court.
                    </span>
                    <button
                      type="submit"
                      disabled={reviewSubmitting || !newComment.trim()}
                      aria-busy={reviewSubmitting}
                      className="min-h-[44px] px-5 py-2 rounded-xl bg-turf-lime hover:bg-turf-lime-hover active:bg-turf-lime-active text-turf-ink text-xs font-extrabold transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {reviewSubmitting ? 'Submitting...' : 'Post Review'}
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-3 pt-1">
                {reviews.length === 0 ? (
                  <p className="text-sm text-studio-secondary text-center py-6">
                    No reviews yet for this turf. Play a match to share the first review.
                  </p>
                ) : (
                  reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-4 rounded-xl bg-studio-ground border border-studio-border space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-studio-ink">
                            {rev.user_name || 'Verified Player'}
                          </span>
                          <span className="text-[10px] bg-[#10B981]/15 text-[#047857] dark:text-[#34D399] border border-[#10B981]/30 font-bold px-2 py-0.5 rounded-full">
                            Verified Match
                          </span>
                        </div>
                        <div className="flex items-center text-floodlight-amber text-xs font-bold tabular-nums">
                          <span>{'★'.repeat(rev.rating)}</span>
                          <span className="text-studio-subtle text-[11px] ml-2">
                            {rev.created_at ? rev.created_at.slice(0, 10) : ''}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-studio-secondary leading-relaxed">
                        {rev.comment}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Perforated Physical Stadium Match Pass Sidebar */}
          <div className="space-y-6">
            <div className="bg-studio-surface border border-studio-border shadow-md rounded-2xl sticky top-20 overflow-visible">
              {/* Match Pass Obsidian Header */}
              <div className="bg-[#090A0D] text-[#F8FAFC] p-5 rounded-t-2xl border-b border-white/10">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#F59E0B]">
                    <Ticket size={13} aria-hidden="true" />
                    Stadium Match Pass
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#12151C] border border-white/10 text-[10px] font-extrabold uppercase tracking-wider tabular-nums text-[#F59E0B]">
                    BAY #{bayNumber}
                  </span>
                </div>
                <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight leading-none truncate">
                  {court.name}
                </h2>
                <div className="flex items-center gap-2 text-[11px] text-[#94A3B8] mt-2 tabular-nums">
                  <Clock size={12} className="text-[#10B981]" aria-hidden="true" />
                  <span>{formatSlotRange(court.opening_time, court.closing_time)} PKT</span>
                </div>
              </div>

              <form onSubmit={handleBooking}>
                <div className="p-5 sm:p-6 space-y-5">
                  {restoredNotice && (
                    <div className="p-3 rounded-xl bg-floodlight-amber/15 border border-floodlight-amber/35 text-turf-text text-xs font-bold flex items-center gap-2">
                      <CheckCircle2 size={15} className="shrink-0" aria-hidden="true" />
                      <span>Your selected slots have been restored.</span>
                    </div>
                  )}

                  {/* 7-Day Quick Date Strip + Native Date Picker */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor="booking-date" className="block text-xs font-extrabold uppercase tracking-wider text-studio-ink">
                        Match Date (PKT)
                      </label>
                      <span className="text-[11px] font-semibold text-studio-subtle tabular-nums">
                        {bookingDate}
                      </span>
                    </div>

                    <div
                      role="group"
                      aria-label="Quick 7-day date strip"
                      className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
                    >
                      {quickDates.map((d) => {
                        const active = bookingDate === d.date;
                        return (
                          <button
                            key={d.date}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setDateOverride(d.date)}
                            className={`min-h-[44px] px-3 py-1.5 rounded-xl border text-left transition-colors shrink-0 cursor-pointer flex flex-col justify-center ${
                              active
                                ? 'bg-studio-ink text-studio-ground border-studio-ink'
                                : 'bg-studio-ground text-studio-secondary border-studio-border hover:text-studio-ink hover:border-studio-border-strong'
                            }`}
                          >
                            <span className="text-[11px] font-extrabold leading-tight">
                              {d.dayLabel}
                            </span>
                            <span
                              className={`text-[10px] font-semibold tabular-nums leading-tight mt-0.5 ${
                                active ? 'text-studio-ground/80' : 'text-studio-subtle'
                              }`}
                            >
                              {d.dateLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="relative">
                      <Calendar className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-studio-subtle" size={16} aria-hidden="true" />
                      <input
                        id="booking-date"
                        type="date"
                        min={today}
                        className="w-full min-h-[44px] pl-9 pr-4 py-2 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink tabular-nums hover:border-studio-border-strong focus-visible:border-turf-lime outline-none transition-colors"
                        value={bookingDate}
                        onChange={(e) => setDateOverride(e.target.value)}
                      />
                    </div>

                    {!isDayAvailable && (
                      <div className="mt-2 p-3 rounded-xl bg-studio-warning/10 border border-studio-warning/30 flex items-center gap-2 text-xs text-studio-warning font-medium">
                        <AlertTriangle size={15} className="flex-shrink-0" aria-hidden="true" />
                        <span>Closed on {selectedDayCode}s. Open: {court.operating_days?.join(', ') || 'All Days'}.</span>
                      </div>
                    )}
                  </div>

                  {/* Session-Grouped Quick Slot Picker */}
                  <div className="space-y-3">
                    <div className="flex items-baseline justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-studio-ink">
                        Quick Slot Pick
                      </span>
                      <div className="flex items-center gap-2">
                        {selectedSlots.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setSelectedSlots([])}
                            className="text-[11px] font-bold text-turf-text hover:underline cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                        <span className="text-[11px] text-studio-subtle">12h PKT</span>
                      </div>
                    </div>

                    {allSlots.length === 0 ? (
                      <div className="grid grid-cols-2 gap-2">
                        {[1, 2, 3, 4].map((i) => (
                          <SkeletonBlock key={i} className="h-11 rounded-xl" />
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-3 max-h-72 overflow-y-auto pr-0.5">
                        {(
                          [
                            { key: 'day', label: 'Day / Afternoon Session', prime: false },
                            { key: 'prime', label: 'Prime Floodlights · 6 PM+', prime: true },
                          ] as const
                        ).map((group) => {
                          const list = slotsBySession[group.key];
                          if (list.length === 0) return null;

                          return (
                            <div key={group.key} className="space-y-1.5">
                              <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-studio-subtle px-0.5">
                                <span className="inline-flex items-center gap-1">
                                  {group.prime ? (
                                    <Moon size={11} className="text-turf-text" aria-hidden="true" />
                                  ) : (
                                    <Sun size={11} aria-hidden="true" />
                                  )}
                                  {group.label}
                                </span>
                                {group.prime && (
                                  <span className="text-turf-text">Floodlit</span>
                                )}
                              </div>

                              <div className="grid grid-cols-2 gap-1.5">
                                {list.map((slot) => {
                                  const booked = availability
                                    ? isSlotBooked(
                                        slot,
                                        bookingDate,
                                        availability.booked_slots,
                                        availability.slots
                                      )
                                    : false;
                                  const passed = availability
                                    ? isSlotPassed(slot, bookingDate, availability.slots)
                                    : false;
                                  const disabled = booked || passed || !isDayAvailable;
                                  const selected = selectedSlots.includes(slot.hour);

                                  return (
                                    <button
                                      key={`${slot.hour}-${slot.isNextDay ? 'next' : 'same'}`}
                                      type="button"
                                      disabled={disabled}
                                      aria-pressed={selected}
                                      onClick={() => toggleSlot(slot.hour)}
                                      className={`min-h-[44px] py-2 px-2 rounded-xl text-[11px] font-bold tabular-nums transition-colors border flex flex-col items-center justify-center ${
                                        !isDayAvailable
                                          ? 'bg-studio-muted/40 text-studio-subtle border-transparent cursor-not-allowed opacity-50'
                                          : booked
                                          ? 'bg-studio-danger/10 text-studio-danger/85 border-studio-danger/25 cursor-not-allowed'
                                          : passed
                                          ? 'bg-studio-muted/40 text-studio-subtle border-studio-border cursor-not-allowed opacity-60'
                                          : selected
                                          ? 'bg-turf-lime text-turf-ink border-turf-lime font-extrabold cursor-pointer shadow-xs'
                                          : 'bg-studio-muted border-studio-border text-studio-ink hover:border-studio-border-strong cursor-pointer'
                                      }`}
                                    >
                                      <span className="flex items-center gap-1 whitespace-nowrap">
                                        {!disabled && !selected && (
                                          <span
                                            className="w-1.5 h-1.5 rounded-full bg-[#10B981] shrink-0"
                                            aria-hidden="true"
                                          />
                                        )}
                                        <span className={booked ? 'line-through' : ''}>
                                          {formatSlotRange(slot.hour)}
                                        </span>
                                      </span>
                                      {booked ? (
                                        <span className="text-[9px] font-bold uppercase tracking-wider mt-0.5">
                                          Booked
                                        </span>
                                      ) : passed ? (
                                        <span className="text-[9px] font-semibold uppercase tracking-wider mt-0.5">
                                          Passed
                                        </span>
                                      ) : slot.isNextDay ? (
                                        <span
                                          className={`text-[9px] font-semibold mt-0.5 ${
                                            selected ? 'text-turf-ink/80' : 'text-studio-subtle'
                                          }`}
                                        >
                                          Next Morning
                                        </span>
                                      ) : null}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Contact Number */}
                  <div>
                    <label htmlFor="contact-number" className="block text-xs font-extrabold uppercase tracking-wider text-studio-ink mb-2">
                      Captain Contact
                    </label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-studio-subtle" size={15} aria-hidden="true" />
                      <input
                        id="contact-number"
                        type="tel"
                        required={!isGuest}
                        placeholder="e.g. 0300-1234567"
                        className="w-full min-h-[44px] pl-9 pr-4 py-2 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink tabular-nums placeholder:text-studio-subtle hover:border-studio-border-strong focus-visible:border-turf-lime outline-none transition-colors"
                        value={contactNumber}
                        onChange={(e) => setContactOverride(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                {/* Perforated Tear Line with Side Punch Notches */}
                <div className="relative flex items-center py-1" aria-hidden="true">
                  <span className="-ml-2.5 w-5 h-5 rounded-full bg-studio-ground border-r border-studio-border shrink-0" />
                  <div className="flex-1 border-t-2 border-dashed border-studio-border-strong mx-1" />
                  <span className="-mr-2.5 w-5 h-5 rounded-full bg-studio-ground border-l border-studio-border shrink-0" />
                </div>

                {/* Lower Stub: Fare Ledger & Lock Action */}
                <div className="p-5 sm:p-6 pt-4 space-y-4">
                  <div className="space-y-1.5 text-xs">
                    {totalHours > 0 && !isContiguous() && (
                      <p className="text-xs text-studio-warning font-bold mb-2 flex items-center gap-1.5">
                        <AlertTriangle size={14} aria-hidden="true" />
                        <span>Select consecutive slots only.</span>
                      </p>
                    )}
                    <div className="flex justify-between text-studio-secondary">
                      <span>Hourly Rate</span>
                      <span className="tabular-nums font-semibold text-studio-ink">
                        {formatPKR(court.price_per_hour)}
                      </span>
                    </div>
                    <div className="flex justify-between text-studio-secondary">
                      <span>Duration</span>
                      <span className="tabular-nums font-semibold text-studio-ink">
                        {totalHours > 0 ? `${totalHours} hr${totalHours > 1 ? 's' : ''}` : '—'}
                      </span>
                    </div>
                    {times && (
                      <div className="flex justify-between text-studio-secondary">
                        <span>Window</span>
                        <span className="tabular-nums font-semibold text-studio-ink">
                          {formatSlotRange(times.startTime, times.endTime)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between items-baseline text-base font-extrabold text-studio-ink pt-2.5 border-t border-studio-border">
                      <span className="uppercase tracking-wider text-xs">Match Total</span>
                      <span className="text-xl tabular-nums text-turf-text">
                        {formatPKR(totalCost)}
                      </span>
                    </div>
                  </div>

                  {error && (
                    <div role="alert" className="p-3 bg-studio-danger/10 text-studio-danger rounded-xl text-xs font-semibold border border-studio-danger/30">
                      {error}
                    </div>
                  )}

                  {isGuest ? (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={saveDraftAndRedirectToLogin}
                        className="w-full min-h-[44px] py-3.5 bg-turf-lime hover:bg-turf-lime-hover active:bg-turf-lime-active text-turf-ink text-sm font-extrabold uppercase tracking-wider rounded-xl transition-colors shadow-sm cursor-pointer tabular-nums"
                      >
                        {selectedSlots.length > 0
                          ? `Sign In to Lock · ${formatPKR(totalCost)}`
                          : 'Sign In to Lock Bay'}
                      </button>
                      <p className="text-[11px] text-center text-studio-subtle">
                        Selected date & slots are preserved across sign-in.
                      </p>
                    </div>
                  ) : (
                    <button
                      type="submit"
                      disabled={bookingLoading || selectedSlots.length === 0 || !isContiguous() || !isDayAvailable}
                      aria-busy={bookingLoading}
                      className="w-full min-h-[44px] py-3.5 bg-turf-lime hover:bg-turf-lime-hover active:bg-turf-lime-active text-turf-ink text-sm font-extrabold uppercase tracking-wider rounded-xl transition-colors disabled:opacity-45 disabled:cursor-not-allowed shadow-sm cursor-pointer tabular-nums"
                    >
                      {bookingLoading
                        ? 'Confirming Booking...'
                        : selectedSlots.length === 0
                        ? 'Select Slots to Book'
                        : `Confirm Booking · ${formatPKR(totalCost)}`}
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CourtDetailsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-studio-ground container mx-auto max-w-6xl px-4 py-8">
          <SkeletonBlock className="h-[520px] rounded-2xl" />
        </div>
      }
    >
      <CourtDetailsContent />
    </Suspense>
  );
}
