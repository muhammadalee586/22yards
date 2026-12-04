const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api').replace(/\/api\/?$/, '');

/**
 * Resolves a relative Django media path against the configured backend origin.
 */
export const getMediaUrl = (path?: string | null): string => {
  if (!path) return '/placeholder-venue.svg';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`;
};

/**
 * Resolves a court/arena photo, falling back to high-contrast local arena
 * photography whenever a venue uses the placeholder test gif or has no image.
 */
export const getArenaImage = (path?: string | null, index = 0): string => {
  if (path && !path.includes('test_image.gif') && !path.includes('placeholder-venue')) {
    return getMediaUrl(path);
  }
  const bayNum = (Math.abs(index) % 4) + 1;
  return `/arenas/bay-${bayNum}.jpg`;
};

export const formatPKR = (value: string | number): string => {
  const numericValue = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(numericValue)) return 'Rs 0';

  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    maximumFractionDigits: 0,
  }).format(numericValue).replace('PKR', 'Rs');
};

export const formatTime12h = (timeStr?: string): string => {
  if (!timeStr) return '';
  const [hoursStr, minutesStr] = timeStr.split(':');
  let hours = parseInt(hoursStr, 10);
  if (isNaN(hours)) return timeStr;
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${hours}:${minutesStr || '00'} ${ampm}`;
};

/**
 * Normalizes a time string (e.g. "20:00:00" or "8:00") to tabular 24-hour "HH:MM".
 */
export const formatTime24h = (timeStr?: string): string => {
  if (!timeStr) return '';
  const [hoursStr, minutesStr] = timeStr.split(':');
  const hours = parseInt(hoursStr, 10);
  if (isNaN(hours)) return timeStr;
  const mins = (minutesStr || '00').slice(0, 2).padStart(2, '0');
  return `${String(hours % 24).padStart(2, '0')}:${mins}`;
};

/**
 * Formats a booking or slot time window uniformly as "HH:MM – HH:MM".
 * If endTime is omitted, computes a 1-hour window from startTime.
 */
export const formatSlotRange = (startTime?: string, endTime?: string): string => {
  if (!startTime) return '';
  const start = formatTime24h(startTime);
  if (endTime) {
    return `${start} – ${formatTime24h(endTime)}`;
  }
  const [hoursStr, minutesStr] = start.split(':');
  const hours = parseInt(hoursStr, 10);
  if (isNaN(hours)) return start;
  const nextHour = `${String((hours + 1) % 24).padStart(2, '0')}:${minutesStr || '00'}`;
  return `${start} – ${nextHour}`;
};
