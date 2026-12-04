import { BookedSlot } from '@/types';
import { formatTime12h } from '@/lib/format';

export interface SlotItem {
  hour: string;
  isNextDay: boolean;
  label: string;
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

export type SlotTimeOfDay = 'day' | 'dusk' | 'night';

export function getSlotTimeOfDay(hour: string): SlotTimeOfDay {
  const h = parseInt(hour.split(':')[0], 10);
  if (Number.isNaN(h)) return 'day';
  if (h >= 6 && h < 17) return 'day';
  if (h >= 17 && h < 19) return 'dusk';
  return 'night';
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
  bookedSlots: BookedSlot[]
): boolean {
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
