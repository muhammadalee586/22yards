from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from django.utils import timezone

PKT_TZ = ZoneInfo('Asia/Karachi')
PAST_SLOT_GRACE_MINUTES = 10


def get_pkt_now() -> datetime:
    """Return the current aware datetime explicitly normalized to Asia/Karachi (PKT)."""
    return timezone.now().astimezone(PKT_TZ)


def get_pkt_today() -> date:
    """Return today's calendar date in Asia/Karachi (PKT)."""
    return get_pkt_now().date()


def is_slot_in_past(
    booking_date: date,
    start_time: time,
    now_pkt: datetime | None = None,
    grace_minutes: int = PAST_SLOT_GRACE_MINUTES,
) -> bool:
    """Return True if the PKT slot start time is older than the allowed grace cutoff."""
    current = (now_pkt or get_pkt_now()).astimezone(PKT_TZ)
    slot_start = datetime.combine(booking_date, start_time, tzinfo=PKT_TZ)
    cutoff = current - timedelta(minutes=grace_minutes)
    return slot_start < cutoff


def resolve_booking_end_date(
    booking_date: date,
    start_time: time,
    end_time: time,
    end_date: date | None,
    is_overnight: bool,
) -> date:
    """Resolve the calendar end date for same-day, midnight (00:00), and overnight bookings."""
    if end_date and end_date > booking_date:
        return end_date
    if end_time <= start_time and (end_time == time(0, 0) or is_overnight):
        return booking_date + timedelta(days=1)
    return booking_date


def validate_operating_window(
    court,
    start_time: time,
    end_time: time,
    booking_date: date,
    end_date: date,
) -> tuple[bool, str | None]:
    """Validate that a slot range fits cleanly within the venue's PKT operating schedule."""
    open_t = court.opening_time
    close_t = court.closing_time

    # Standard daytime closing before midnight
    if close_t > open_t:
        if end_date != booking_date or start_time >= end_time:
            return False, f'Booking must stay within {open_t} and {close_t} on the same day.'
        if start_time < open_t or end_time > close_t:
            return False, f'Booking must be between {open_t} and {close_t}.'
        return True, None

    # Midnight closing (00:00 treated as 24:00 end-of-day)
    if close_t == time(0, 0):
        if start_time < open_t:
            return False, f'Booking must start at or after {open_t} and end by 00:00.'
        if end_time == time(0, 0):
            if end_date != booking_date + timedelta(days=1):
                return False, 'Midnight-ending bookings must resolve to the next day boundary.'
            return True, None
        if end_date == booking_date and end_time > start_time:
            return True, None
        return False, f'Booking must be between {open_t} and 00:00.'

    # True overnight schedule crossing midnight (e.g. 06:00 -> 02:00 or 18:00 -> 03:00)
    if end_date == booking_date and start_time < end_time:
        if start_time >= open_t or end_time <= close_t:
            return True, None
        return (
            False,
            f'For overnight operation, booking must fall within {open_t} to {close_t} next morning.',
        )

    if end_date == booking_date + timedelta(days=1) and start_time >= open_t and end_time <= close_t:
        return True, None

    return (
        False,
        f'For overnight operation, booking must fall within {open_t} to {close_t} next morning.',
    )


def build_availability_slots(
    court,
    req_date: date,
    bookings,
    now_pkt: datetime | None = None,
    grace_minutes: int = PAST_SLOT_GRACE_MINUTES,
) -> list[dict]:
    """Build chronological 1-hour availability slots with PKT past and booking states."""
    current = (now_pkt or get_pkt_now()).astimezone(PKT_TZ)
    open_h = court.opening_time.hour
    close_h = court.closing_time.hour

    ordered_hours: list[tuple[int, bool]] = []
    if open_h < close_h:
        ordered_hours.extend((h, False) for h in range(open_h, close_h))
    else:
        ordered_hours.extend((h, False) for h in range(open_h, 24))
        ordered_hours.extend((h, True) for h in range(0, close_h))

    booking_intervals = [
        (
            datetime.combine(b.date, b.start_time, tzinfo=PKT_TZ),
            datetime.combine(b.end_date or b.date, b.end_time, tzinfo=PKT_TZ),
        )
        for b in bookings
    ]

    slots: list[dict] = []
    for hour_val, is_next_day in ordered_hours:
        slot_date = req_date + timedelta(days=1) if is_next_day else req_date
        slot_start_t = time(hour_val, 0)
        slot_start_dt = datetime.combine(slot_date, slot_start_t, tzinfo=PKT_TZ)
        slot_end_dt = slot_start_dt + timedelta(hours=1)

        is_booked = any(
            slot_start_dt < b_end and slot_end_dt > b_start
            for b_start, b_end in booking_intervals
        )
        is_passed = is_slot_in_past(
            slot_date,
            slot_start_t,
            now_pkt=current,
            grace_minutes=grace_minutes,
        )

        if is_booked:
            slot_status = 'booked'
        elif is_passed:
            slot_status = 'passed'
        else:
            slot_status = 'available'

        session = 'prime' if (is_next_day or hour_val >= 18) else 'day'

        slots.append(
            {
                'hour': f'{hour_val:02d}:00',
                'end_hour': f'{(hour_val + 1) % 24:02d}:00',
                'is_next_day': is_next_day,
                'session': session,
                'status': slot_status,
            }
        )

    return slots
