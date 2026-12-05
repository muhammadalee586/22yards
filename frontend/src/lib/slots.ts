import { AvailabilitySlot, BookedSlot } from '@/types';
import { formatTime12h } from '@/lib/format';

export interface SlotItem {
  hour: string;
  isNextDay: boolean;
  label: string;
}

export interface UpcomingDateOption {
  date: string;
  dayLabel: string;
  dateLabel: string;
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Returns current wall-clock date & time in Pakistan Standard Time (Asia/Karachi). */
export function getPktNowParts(): {
  date: string;
  hour: number;
  minute: number;
  totalMinutes: number;
} {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Karachi',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date());

    const lookup = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    const hour = parseInt(lookup.hour || '0', 10) % 24;
    const minute = parseInt(lookup.minute || '0', 10);
    return {
      date: `${lookup.year}-${lookup.month}-${lookup.day}`,
      hour,
      minute,
      totalMinutes: hour * 60 + minute,
    };
  } catch {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const hour = now.getHours();
    const minute = now.getMinutes();
    return {
      date: `${yyyy}-${mm}-${dd}`,
      hour,
      minute,
      totalMinutes: hour * 60 + minute,
    };
  }
}

export function getPktToday(): string {
  return getPktNowParts().date;
}

export function getNextDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + 1);
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function getUpcomingDates(baseDate: string, count = 7): UpcomingDateOption[] {
  const options: UpcomingDateOption[] = [];
  let cursor = baseDate;
  for (let i = 0; i < count; i++) {
    const [y, m, d] = cursor.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    const dayLabel = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : SHORT_DAYS[dt.getDay()];
    const dateLabel = `${SHORT_MONTHS[dt.getMonth()]} ${dt.getDate()}`;
    options.push({ date: cursor, dayLabel, dateLabel });
    cursor = getNextDate(cursor);
  }
  return options;
}

export type SlotTimeOfDay = 'day' | 'dusk' | 'night';
export type MatchSession = 'day' | 'prime';

export function getSlotTimeOfDay(hour: string): SlotTimeOfDay {
  const h = parseInt(hour.split(':')[0], 10);
  if (Number.isNaN(h)) return 'day';
  if (h >= 6 && h < 17) return 'day';
  if (h >= 17 && h < 19) return 'dusk';
  return 'night';
}

export function getSlotSession(slot: SlotItem): MatchSession {
  if (slot.isNextDay) return 'prime';
  const h = parseInt(slot.hour.split(':')[0], 10);
  if (Number.isNaN(h)) return 'day';
  return h >= 18 ? 'prime' : 'day';
}

export function isNightHour(hour: string): boolean {
  return getSlotTimeOfDay(hour) === 'night';
}

/** Generate every hour slot within a court's operating window */
export function generateHourSlots(openingTime: string, closingTime: string): SlotItem[] {
  const slots: SlotItem[] = [];
  const [openH] = openingTime.split(':').map(Number);
  const [closeH] = closingTime.split(':').map(Number);

  if (openH < closeH) {
    for (let h = openH; h < closeH; h++) {
      const hh = `${String(h).padStart(2, '0')}:00`;
      slots.push({ hour: hh, isNextDay: false, label: formatTime12h(hh) });
    }
  } else {
    for (let h = openH; h < 24; h++) {
      const hh = `${String(h).padStart(2, '0')}:00`;
      slots.push({ hour: hh, isNextDay: false, label: formatTime12h(hh) });
    }
    for (let h = 0; h < closeH; h++) {
      const hh = `${String(h).padStart(2, '0')}:00`;
      slots.push({ hour: hh, isNextDay: true, label: `${formatTime12h(hh)} (+1d)` });
    }
  }
  return slots;
}

/** Check whether a slot is already booked using datetime comparisons */
export function isSlotBooked(
  slot: SlotItem,
  bookingDate: string,
  bookedSlots: BookedSlot[],
  serverSlots?: AvailabilitySlot[]
): boolean {
  if (serverSlots && serverSlots.length > 0) {
    const match = serverSlots.find(
      (s) => s.hour === slot.hour && s.is_next_day === slot.isNextDay
    );
    if (match) return match.status === 'booked';
  }

  const slotDate = slot.isNextDay ? getNextDate(bookingDate) : bookingDate;
  const [h] = slot.hour.split(':').map(Number);

  const [y, m, d] = slotDate.split('-').map(Number);
  const slotStart = new Date(y, m - 1, d, h, 0, 0).getTime();
  const slotEnd = slotStart + 60 * 60 * 1000;

  return bookedSlots.some((b) => {
    const bDate = b.date || bookingDate;
    const bEndDate = b.end_date || bDate;
    const [bStartH, bStartM] = b.start_time.split(':').map(Number);
    const [bEndH, bEndM] = b.end_time.split(':').map(Number);

    const [bY, bM, bD] = bDate.split('-').map(Number);
    const bStart = new Date(bY, bM - 1, bD, bStartH, bStartM || 0, 0).getTime();

    const [bEY, bEM, bED] = bEndDate.split('-').map(Number);
    const bEnd = new Date(bEY, bEM - 1, bED, bEndH, bEndM || 0, 0).getTime();

    return slotStart < bEnd && slotEnd > bStart;
  });
}

/** Check whether a slot start time has already passed in PKT (with 10-minute grace window). */
export function isSlotPassed(
  slot: SlotItem,
  bookingDate: string,
  serverSlots?: AvailabilitySlot[],
  graceMinutes = 10
): boolean {
  if (serverSlots && serverSlots.length > 0) {
    const match = serverSlots.find(
      (s) => s.hour === slot.hour && s.is_next_day === slot.isNextDay
    );
    if (match) return match.status === 'passed';
  }

  const nowPkt = getPktNowParts();
  const slotDate = slot.isNextDay ? getNextDate(bookingDate) : bookingDate;
  if (slotDate < nowPkt.date) return true;
  if (slotDate > nowPkt.date) return false;

  const [h, m] = slot.hour.split(':').map(Number);
  const slotMinutes = (h || 0) * 60 + (m || 0);
  return slotMinutes < nowPkt.totalMinutes - graceMinutes;
}

function toPktWallClockEpochMs(dateStr: string, timeStr: string): number {
  const [y, mo, d] = dateStr.split('-').map(Number);
  const [h, mi, s] = timeStr.split(':').map(Number);
  if (!y || !mo || !d) return Number.NaN;
  return Date.UTC(y, mo - 1, d, h || 0, mi || 0, s || 0);
}

/** Minutes remaining until a booking starts in Pakistan Standard Time (Asia/Karachi). */
export function getMinutesUntilBookingStartPkt(booking: {
  date: string;
  start_time: string;
}): number {
  const nowPkt = getPktNowParts();
  const nowMs = toPktWallClockEpochMs(
    nowPkt.date,
    `${String(nowPkt.hour).padStart(2, '0')}:${String(nowPkt.minute).padStart(2, '0')}:00`
  );
  const startMs = toPktWallClockEpochMs(booking.date, booking.start_time);
  if (Number.isNaN(startMs) || Number.isNaN(nowMs)) return 0;
  return (startMs - nowMs) / 60000;
}

/** Return true if a booking has not yet ended relative to PKT now (handles cross-midnight end_date). */
export function isBookingBeforeEndPkt(booking: {
  date: string;
  end_date?: string | null;
  start_time: string;
  end_time: string;
}): boolean {
  const nowPkt = getPktNowParts();
  const nowMs = toPktWallClockEpochMs(
    nowPkt.date,
    `${String(nowPkt.hour).padStart(2, '0')}:${String(nowPkt.minute).padStart(2, '0')}:00`
  );
  const resolvedEndDate =
    booking.end_date ||
    (booking.end_time <= booking.start_time ? getNextDate(booking.date) : booking.date);
  const endMs = toPktWallClockEpochMs(resolvedEndDate, booking.end_time);
  if (Number.isNaN(endMs) || Number.isNaN(nowMs)) return true;
  return endMs > nowMs;
}

/** Players can cancel strictly up to 2 hours (120 minutes) before match start in PKT. */
export function canPlayerCancelBookingPkt(booking: {
  date: string;
  start_time: string;
}): boolean {
  return getMinutesUntilBookingStartPkt(booking) >= 120;
}

/** True when match start is in the future in PKT but inside the 2-hour lock window. */
export function isBookingInsideCancelLockPkt(booking: {
  date: string;
  start_time: string;
}): boolean {
  const mins = getMinutesUntilBookingStartPkt(booking);
  return mins > 0 && mins < 120;
}
