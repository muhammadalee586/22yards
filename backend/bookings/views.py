from datetime import datetime, timedelta
from decimal import Decimal

from django.db import transaction
from django.db.models import Avg, Count, Q
from rest_framework import serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from core.permissions import IsAdminRole, IsAuthorOrAdmin, IsObjectOwnerOrAdmin
from courts.models import Court

from .models import Booking, Review
from .serializers import BookingSerializer, ReviewSerializer
from .time_utils import (
    PKT_TZ,
    get_pkt_now,
    get_pkt_today,
    resolve_booking_end_date,
)


class BookingViewSet(viewsets.ModelViewSet):
    """Manage court bookings, pricing, row-locked conflict checks, and transitions."""

    queryset = Booking.objects.select_related('user', 'court', 'court__owner').prefetch_related('court__images')
    serializer_class = BookingSerializer

    @property
    def throttle_scope(self):
        return 'booking' if getattr(self, 'action', None) == 'create' else None

    def get_permissions(self):
        if self.action in ['retrieve', 'cancel']:
            return [IsAuthenticated(), IsObjectOwnerOrAdmin()]
        if self.action in ['update', 'partial_update', 'destroy']:
            return [IsAuthenticated(), IsAdminRole()]
        return [IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated:
            return Booking.objects.none()

        view_type = self.request.query_params.get('view', 'all')
        now_date = get_pkt_today()

        base_qs = Booking.objects.select_related('user', 'court', 'court__owner').prefetch_related('court__images')

        if getattr(user, 'role', None) == 'ADMIN':
            qs = base_qs
        elif getattr(user, 'role', None) == 'OWNER':
            qs = base_qs.filter(Q(court__owner=user) | Q(user=user)).distinct()
        else:
            qs = base_qs.filter(user=user)

        if view_type == 'upcoming':
            return qs.filter(status__in=['CONFIRMED', 'PENDING'], date__gte=now_date)

        if view_type == 'history':
            return qs.filter(Q(status__in=['COMPLETED', 'CANCELLED']) | Q(date__lt=now_date))

        return qs

    def perform_create(self, serializer):
        court = serializer.validated_data['court']
        start = serializer.validated_data['start_time']
        end = serializer.validated_data['end_time']
        booking_date = serializer.validated_data['date']
        is_overnight = court.closing_time <= court.opening_time
        end_date = resolve_booking_end_date(
            booking_date=booking_date,
            start_time=start,
            end_time=end,
            end_date=serializer.validated_data.get('end_date'),
            is_overnight=is_overnight,
        )
        advance_payment = serializer.validated_data.get('advance_payment', Decimal('0.00'))

        if is_overnight and court.closing_time.hour > 0 and start < court.closing_time:
            session_date = booking_date - timedelta(days=1)
        else:
            session_date = booking_date

        day_abbr = session_date.strftime('%a')[:3].upper()
        court_days = court.operating_days or ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']
        if day_abbr not in court_days:
            raise serializers.ValidationError(f"This court is closed on {session_date.strftime('%A')}s.")

        start_dt = datetime.combine(booking_date, start, tzinfo=PKT_TZ)
        end_dt = datetime.combine(end_date, end, tzinfo=PKT_TZ)
        hours = Decimal((end_dt - start_dt).total_seconds()) / Decimal(3600)

        with transaction.atomic():
            # Lock the parent court and candidate window to serialize concurrent bookings.
            court_locked = Court.objects.select_for_update().get(pk=court.pk)
            total_price = (hours * court_locked.price_per_hour).quantize(Decimal('0.01'))

            if advance_payment < 0 or advance_payment > total_price:
                raise serializers.ValidationError(
                    {'advance_payment': 'Advance payment must be between 0 and total price.'}
                )

            window_dates = [booking_date - timedelta(days=1), booking_date, end_date]
            conflicts = (
                Booking.objects.select_for_update()
                .filter(court=court_locked)
                .filter(Q(date__in=window_dates) | Q(end_date__in=[booking_date, end_date]))
                .exclude(status='CANCELLED')
            )

            for existing in conflicts:
                b_start = datetime.combine(existing.date, existing.start_time, tzinfo=PKT_TZ)
                b_end = datetime.combine(existing.end_date or existing.date, existing.end_time, tzinfo=PKT_TZ)
                if start_dt < b_end and b_start < end_dt:
                    raise serializers.ValidationError('This time slot is already booked.')

            serializer.save(
                user=self.request.user,
                total_price=total_price,
                end_date=end_date,
            )

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated, IsObjectOwnerOrAdmin])
    def cancel(self, request, pk=None):
        booking = self.get_object()
        with transaction.atomic():
            locked = Booking.objects.select_for_update().select_related('court', 'court__owner', 'user').get(
                pk=booking.pk
            )
            if locked.status == 'CANCELLED':
                return Response({'detail': 'Booking is already cancelled.'}, status=status.HTTP_400_BAD_REQUEST)
            if locked.status == 'COMPLETED':
                return Response({'detail': 'Cannot cancel a completed booking.'}, status=status.HTTP_400_BAD_REQUEST)

            local_now = get_pkt_now()
            start_dt = datetime.combine(locked.date, locked.start_time, tzinfo=PKT_TZ)
            if start_dt <= local_now:
                return Response(
                    {'detail': 'Cannot cancel a booking that has already started or passed.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            locked.status = 'CANCELLED'
            locked.save(update_fields=['status', 'updated_at'])
            return Response({'status': 'Booking cancelled successfully.', 'booking_status': locked.status})

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def complete(self, request, pk=None):
        booking = self.get_object()
        user = request.user
        is_owner = getattr(user, 'role', None) == 'OWNER' and booking.court.owner == user
        is_admin = getattr(user, 'role', None) == 'ADMIN'

        if not (is_owner or is_admin):
            return Response(
                {'detail': 'Not authorized to complete this booking.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        with transaction.atomic():
            locked = Booking.objects.select_for_update().get(pk=booking.pk)
            if locked.status == 'COMPLETED':
                return Response({'detail': 'Booking is already completed.'}, status=status.HTTP_400_BAD_REQUEST)
            if locked.status == 'CANCELLED':
                return Response({'detail': 'Cannot complete a cancelled booking.'}, status=status.HTTP_400_BAD_REQUEST)

            locked.status = 'COMPLETED'
            locked.save(update_fields=['status', 'updated_at'])
            return Response({'status': 'Booking marked as COMPLETED.'})


class ReviewViewSet(viewsets.ModelViewSet):
    """Manage verified court reviews with atomic rating recalculation."""

    queryset = Review.objects.select_related('user', 'court').order_by('-created_at')
    serializer_class = ReviewSerializer

    def get_queryset(self):
        queryset = Review.objects.select_related('user', 'court').order_by('-created_at')
        court_id = self.request.query_params.get('court')
        if court_id:
            queryset = queryset.filter(court_id=court_id)
        return queryset

    def get_permissions(self):
        if self.action in ['update', 'partial_update', 'destroy']:
            return [IsAuthenticated(), IsAuthorOrAdmin()]
        if self.action == 'create':
            return [IsAuthenticated()]
        return [AllowAny()]

    @staticmethod
    def _recalculate_court_rating(court: Court) -> None:
        stats = Review.objects.filter(court=court).aggregate(avg=Avg('rating'), cnt=Count('id'))
        court.average_rating = stats['avg'] or Decimal('0.00')
        court.total_reviews = stats['cnt'] or 0
        court.save(update_fields=['average_rating', 'total_reviews'])

    def perform_create(self, serializer):
        court = serializer.validated_data['court']

        if court.owner == self.request.user:
            raise PermissionDenied('Court owners cannot review their own venue.')

        if Review.objects.filter(user=self.request.user, court=court).exists():
            raise serializers.ValidationError({'detail': 'You have already submitted a review for this court.'})

        has_booked = Booking.objects.filter(
            user=self.request.user,
            court=court,
            status='COMPLETED',
        ).exists()

        if not has_booked:
            raise PermissionDenied('You can only review a court after completing a booking.')

        with transaction.atomic():
            locked_court = Court.objects.select_for_update().get(pk=court.pk)
            serializer.save(user=self.request.user)
            self._recalculate_court_rating(locked_court)

    def perform_update(self, serializer):
        with transaction.atomic():
            review = serializer.save()
            locked_court = Court.objects.select_for_update().get(pk=review.court_id)
            self._recalculate_court_rating(locked_court)

    def perform_destroy(self, instance):
        court_id = instance.court_id
        with transaction.atomic():
            locked_court = Court.objects.select_for_update().get(pk=court_id)
            instance.delete()
            self._recalculate_court_rating(locked_court)
