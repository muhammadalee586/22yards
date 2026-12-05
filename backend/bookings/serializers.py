from datetime import datetime, timedelta
from decimal import Decimal

from rest_framework import serializers

from courts.serializers import CourtSerializer

from .models import Booking, Review
from .time_utils import (
    PKT_TZ,
    get_pkt_now,
    is_slot_in_past,
    resolve_booking_end_date,
    validate_operating_window,
)


class ReviewSerializer(serializers.ModelSerializer):
    """Verified venue review serializer."""

    user_name = serializers.CharField(source='user.username', read_only=True)

    class Meta:
        model = Review
        fields = ('id', 'user', 'user_name', 'court', 'rating', 'comment', 'created_at')
        read_only_fields = ('id', 'user', 'created_at')

    def validate_rating(self, value):
        if value < 1 or value > 5:
            raise serializers.ValidationError('Rating must be between 1 and 5.')
        return value


class BookingSerializer(serializers.ModelSerializer):
    """Court booking serializer enforcing PKT operating hours, past-slot guard, and duration rules."""

    court_details = CourtSerializer(source='court', read_only=True)

    class Meta:
        model = Booking
        fields = (
            'id',
            'user',
            'court',
            'court_details',
            'date',
            'end_date',
            'start_time',
            'end_time',
            'contact_number',
            'total_price',
            'advance_payment',
            'payment_status',
            'status',
            'created_at',
            'updated_at',
        )
        read_only_fields = (
            'id',
            'user',
            'total_price',
            'status',
            'payment_status',
            'created_at',
            'updated_at',
        )

    def validate_advance_payment(self, value):
        if value is not None and value < Decimal('0.00'):
            raise serializers.ValidationError('Advance payment cannot be negative.')
        return value

    def validate(self, data):
        instance = getattr(self, 'instance', None)
        start_time = data.get('start_time', getattr(instance, 'start_time', None))
        end_time = data.get('end_time', getattr(instance, 'end_time', None))
        booking_date = data.get('date', getattr(instance, 'date', None))
        court = data.get('court', getattr(instance, 'court', None))
        advance_payment = data.get('advance_payment', getattr(instance, 'advance_payment', Decimal('0.00')))

        if not all([start_time, end_time, booking_date, court]):
            return data

        is_overnight = court.closing_time <= court.opening_time
        raw_end_date = data.get('end_date', getattr(instance, 'end_date', None))
        resolved_end_date = resolve_booking_end_date(
            booking_date=booking_date,
            start_time=start_time,
            end_time=end_time,
            end_date=raw_end_date,
            is_overnight=is_overnight,
        )

        if start_time >= end_time and resolved_end_date == booking_date:
            raise serializers.ValidationError(
                {'end_time': 'End time must be after start time unless the booking spans midnight.'}
            )

        is_valid_window, window_err = validate_operating_window(
            court=court,
            start_time=start_time,
            end_time=end_time,
            booking_date=booking_date,
            end_date=resolved_end_date,
        )
        if not is_valid_window:
            raise serializers.ValidationError({'start_time': window_err})

        if is_overnight and court.closing_time.hour > 0 and start_time < court.closing_time:
            session_date = booking_date - timedelta(days=1)
        else:
            session_date = booking_date

        day_abbr = session_date.strftime('%a')[:3].upper()
        court_days = getattr(court, 'operating_days', None) or ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']
        if day_abbr not in court_days:
            raise serializers.ValidationError({'date': f"This court is closed on {session_date.strftime('%A')}s."})

        if is_slot_in_past(booking_date, start_time, now_pkt=get_pkt_now()):
            raise serializers.ValidationError(
                {'start_time': 'Cannot book a slot whose start time has already passed.'}
            )

        start_dt = datetime.combine(booking_date, start_time, tzinfo=PKT_TZ)
        end_dt = datetime.combine(resolved_end_date, end_time, tzinfo=PKT_TZ)
        duration_minutes = (end_dt - start_dt).total_seconds() / 60

        if duration_minutes < 60:
            raise serializers.ValidationError({'end_time': 'Minimum booking duration is 60 minutes.'})
        if duration_minutes > 240:
            raise serializers.ValidationError(
                {'end_time': 'Maximum booking duration is 4 hours per reservation.'}
            )
        if duration_minutes % 30 != 0:
            raise serializers.ValidationError({'end_time': 'Booking duration must be a multiple of 30 minutes.'})

        total_price = getattr(instance, 'total_price', None)
        if total_price is not None and (advance_payment < 0 or advance_payment > total_price):
            raise serializers.ValidationError({'advance_payment': 'Advance payment must be between 0 and total price.'})

        data['end_date'] = resolved_end_date
        return data
