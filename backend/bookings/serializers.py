from datetime import datetime, timedelta
from decimal import Decimal

from django.utils import timezone
from django.utils.timezone import get_current_timezone
from rest_framework import serializers

from courts.serializers import CourtSerializer

from .models import Booking, Review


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
    """Court booking serializer enforcing operating hours and duration rules."""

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

        end_date = data.get('end_date', getattr(instance, 'end_date', None))
        if start_time >= end_time and end_date == booking_date:
            raise serializers.ValidationError(
                {'end_time': 'End time must be after start time unless the booking spans midnight.'}
            )

        is_overnight = court.closing_time <= court.opening_time

        if is_overnight:
            valid_start = (start_time >= court.opening_time) or (start_time < court.closing_time)
            valid_end = (end_time <= court.closing_time) or (end_time > court.opening_time)
            if not (valid_start and valid_end):
                raise serializers.ValidationError(
                    {
                        'start_time': (
                            f'For overnight operation, booking must be within '
                            f'{court.opening_time} and {court.closing_time} next morning.'
                        )
                    }
                )
        else:
            if start_time < court.opening_time or end_time > court.closing_time:
                raise serializers.ValidationError(
                    {'start_time': f'Booking must be between {court.opening_time} and {court.closing_time}.'}
                )

        if is_overnight and start_time < court.closing_time:
            session_date = booking_date - timedelta(days=1)
        else:
            session_date = booking_date

        day_abbr = session_date.strftime('%a')[:3].upper()
        court_days = getattr(court, 'operating_days', None) or ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']
        if day_abbr not in court_days:
            raise serializers.ValidationError({'date': f"This court is closed on {session_date.strftime('%A')}s."})

        local_now = timezone.localtime(timezone.now())
        start_dt_check = datetime.combine(booking_date, start_time)
        if timezone.is_naive(start_dt_check):
            start_dt_check = timezone.make_aware(start_dt_check, get_current_timezone())

        if start_dt_check <= local_now:
            raise serializers.ValidationError({'start_time': 'Booking time cannot be in the past.'})

        end_dt_date = end_date if end_date else booking_date
        if end_dt_date == booking_date and end_time <= start_time and is_overnight:
            end_dt_date = booking_date + timedelta(days=1)

        start_dt = datetime.combine(booking_date, start_time)
        end_dt = datetime.combine(end_dt_date, end_time)
        duration_minutes = (end_dt - start_dt).total_seconds() / 60

        if duration_minutes < 60:
            raise serializers.ValidationError({'end_time': 'Minimum booking duration is 60 minutes.'})
        if duration_minutes % 30 != 0:
            raise serializers.ValidationError({'end_time': 'Booking duration must be a multiple of 30 minutes.'})

        total_price = getattr(instance, 'total_price', None)
        if total_price is not None and (advance_payment < 0 or advance_payment > total_price):
            raise serializers.ValidationError({'advance_payment': 'Advance payment must be between 0 and total price.'})

        return data
