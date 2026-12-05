from datetime import datetime, time, timedelta
from decimal import Decimal
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from bookings.models import Booking, Review
from bookings.time_utils import PKT_TZ
from courts.models import Court

User = get_user_model()


class BookingPermissionTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.admin_user = User.objects.create_user(username='admin', password='password', role='ADMIN')
        self.owner_user = User.objects.create_user(username='owner', password='password', role='OWNER')
        self.other_owner = User.objects.create_user(username='other_owner', password='password', role='OWNER')
        self.regular_user = User.objects.create_user(username='user', password='password', role='USER')
        self.other_user = User.objects.create_user(username='other', password='password', role='USER')

        self.court = Court.objects.create(
            name='Main Arena',
            city='Lahore',
            price_per_hour=Decimal('2000.00'),
            opening_time=time(6, 0),
            closing_time=time(23, 0),
            owner=self.owner_user,
        )

        self.future_date = timezone.localdate() + timedelta(days=5)

        self.booking = Booking.objects.create(
            user=self.regular_user,
            court=self.court,
            date=self.future_date,
            end_date=self.future_date,
            start_time='10:00',
            end_time='11:00',
            total_price=Decimal('2000.00'),
            advance_payment=Decimal('500.00'),
            status='CONFIRMED',
        )

        self.review = Review.objects.create(
            user=self.regular_user,
            court=self.court,
            rating=5,
            comment='Great!',
        )

    def test_anonymous_bookings_401(self):
        response = self.client.get('/api/bookings/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_booking_rbac_isolation(self):
        self.client.force_authenticate(user=self.other_user)
        list_res = self.client.get('/api/bookings/')
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(list_res.data['count'], 0)

        detail_res = self.client.get(f'/api/bookings/{self.booking.id}/')
        self.assertEqual(detail_res.status_code, status.HTTP_404_NOT_FOUND)

        self.client.force_authenticate(user=self.other_owner)
        comp_res = self.client.post(f'/api/bookings/{self.booking.id}/complete/')
        self.assertEqual(comp_res.status_code, status.HTTP_404_NOT_FOUND)

    def test_court_owner_cannot_edit_player_review(self):
        self.client.force_authenticate(user=self.owner_user)
        patch_res = self.client.patch(f'/api/reviews/{self.review.id}/', {'rating': 1}, format='json')
        self.assertEqual(patch_res.status_code, status.HTTP_403_FORBIDDEN)
        del_res = self.client.delete(f'/api/reviews/{self.review.id}/')
        self.assertEqual(del_res.status_code, status.HTTP_403_FORBIDDEN)

    def test_user_cannot_edit_others_review(self):
        self.client.force_authenticate(user=self.other_user)
        data = {'rating': 1, 'comment': 'Bad!'}
        response = self.client.patch(f'/api/reviews/{self.review.id}/', data, format='json')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_owner_can_edit_own_review(self):
        self.client.force_authenticate(user=self.regular_user)
        data = {'rating': 4, 'comment': 'Still good'}
        response = self.client.patch(f'/api/reviews/{self.review.id}/', data, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.court.refresh_from_db()
        self.assertEqual(self.court.average_rating, Decimal('4.00'))

    def test_double_booking_rejected_and_rebooking_allowed_after_cancel(self):
        self.client.force_authenticate(user=self.other_user)
        payload = {
            'court': self.court.id,
            'date': str(self.future_date),
            'end_date': str(self.future_date),
            'start_time': '15:00',
            'end_time': '17:00',
            'contact_number': '03001112223',
            'advance_payment': '1000.00',
        }
        first_res = self.client.post('/api/bookings/', payload, format='json')
        self.assertEqual(first_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Decimal(first_res.data['total_price']), Decimal('4000.00'))

        overlap_payload = {**payload, 'start_time': '16:00', 'end_time': '18:00'}
        dup_res = self.client.post('/api/bookings/', overlap_payload, format='json')
        self.assertEqual(dup_res.status_code, status.HTTP_400_BAD_REQUEST)

        cancel_res = self.client.post(f"/api/bookings/{first_res.data['id']}/cancel/")
        self.assertEqual(cancel_res.status_code, status.HTTP_200_OK)

        rebook_res = self.client.post('/api/bookings/', overlap_payload, format='json')
        self.assertEqual(rebook_res.status_code, status.HTTP_201_CREATED)

    def test_review_rating_bounds_and_verified_completion(self):
        Booking.objects.create(
            user=self.other_user,
            court=self.court,
            date=self.future_date,
            end_date=self.future_date,
            start_time='12:00',
            end_time='13:00',
            total_price=Decimal('2000.00'),
            advance_payment=Decimal('0.00'),
            status='COMPLETED',
        )
        self.client.force_authenticate(user=self.other_user)
        low_res = self.client.post(
            '/api/reviews/',
            {'court': self.court.id, 'rating': 0, 'comment': 'Too low'},
            format='json',
        )
        self.assertEqual(low_res.status_code, status.HTTP_400_BAD_REQUEST)

        high_res = self.client.post(
            '/api/reviews/',
            {'court': self.court.id, 'rating': 6, 'comment': 'Too high'},
            format='json',
        )
        self.assertEqual(high_res.status_code, status.HTTP_400_BAD_REQUEST)

        ok_res = self.client.post(
            '/api/reviews/',
            {'court': self.court.id, 'rating': 3, 'comment': 'Solid pitch'},
            format='json',
        )
        self.assertEqual(ok_res.status_code, status.HTTP_201_CREATED)
        self.court.refresh_from_db()
        self.assertEqual(self.court.total_reviews, 2)
        self.assertEqual(self.court.average_rating, Decimal('4.00'))

    def test_pkt_past_slot_rejected_with_10min_grace(self):
        fixed_today = self.future_date
        fixed_now = datetime.combine(fixed_today, time(14, 5), tzinfo=PKT_TZ)
        self.client.force_authenticate(user=self.other_user)

        with patch('bookings.serializers.get_pkt_now', return_value=fixed_now):
            # 13:00 is 65 minutes past -> must reject
            past_res = self.client.post(
                '/api/bookings/',
                {
                    'court': self.court.id,
                    'date': str(fixed_today),
                    'end_date': str(fixed_today),
                    'start_time': '13:00',
                    'end_time': '14:00',
                    'contact_number': '03001112223',
                    'advance_payment': '0.00',
                },
                format='json',
            )
            self.assertEqual(past_res.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertIn(
                'Cannot book a slot whose start time has already passed.',
                str(past_res.data),
            )

            # 14:00 is within the 10-minute grace window at 14:05 -> allowed
            grace_res = self.client.post(
                '/api/bookings/',
                {
                    'court': self.court.id,
                    'date': str(fixed_today),
                    'end_date': str(fixed_today),
                    'start_time': '14:00',
                    'end_time': '15:00',
                    'contact_number': '03001112223',
                    'advance_payment': '0.00',
                },
                format='json',
            )
            self.assertEqual(grace_res.status_code, status.HTTP_201_CREATED)

    def test_midnight_and_cross_midnight_multi_hour_bookings(self):
        midnight_court = Court.objects.create(
            name='Lahore Midnight Dome',
            city='Lahore',
            price_per_hour=Decimal('3000.00'),
            opening_time=time(10, 0),
            closing_time=time(0, 0),
            owner=self.owner_user,
        )
        overnight_court = Court.objects.create(
            name='Karachi Floodlight Arena',
            city='Karachi',
            price_per_hour=Decimal('3500.00'),
            opening_time=time(6, 0),
            closing_time=time(2, 0),
            owner=self.owner_user,
        )

        self.client.force_authenticate(user=self.other_user)

        # 23:00 -> 00:00 (1 hour ending at midnight)
        midnight_res = self.client.post(
            '/api/bookings/',
            {
                'court': midnight_court.id,
                'date': str(self.future_date),
                'start_time': '23:00',
                'end_time': '00:00',
                'contact_number': '03001112223',
                'advance_payment': '0.00',
            },
            format='json',
        )
        self.assertEqual(midnight_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(midnight_res.data['end_date'], str(self.future_date + timedelta(days=1)))
        self.assertEqual(Decimal(midnight_res.data['total_price']), Decimal('3000.00'))

        # 23:00 -> 01:00 cross-midnight (2 hours)
        cross_res = self.client.post(
            '/api/bookings/',
            {
                'court': overnight_court.id,
                'date': str(self.future_date),
                'start_time': '23:00',
                'end_time': '01:00',
                'contact_number': '03001112223',
                'advance_payment': '0.00',
            },
            format='json',
        )
        self.assertEqual(cross_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Decimal(cross_res.data['total_price']), Decimal('7000.00'))

        # Availability returns server_time_pkt, today_pkt, and chronological slots
        avail_res = self.client.get(f'/api/courts/{overnight_court.id}/availability/?date={self.future_date}')
        self.assertEqual(avail_res.status_code, status.HTTP_200_OK)
        self.assertIn('today_pkt', avail_res.data)
        self.assertIn('server_time_pkt', avail_res.data)
        self.assertGreater(len(avail_res.data['slots']), 0)
        last_slot = avail_res.data['slots'][-1]
        self.assertEqual(last_slot['hour'], '01:00')
        self.assertTrue(last_slot['is_next_day'])
        self.assertEqual(last_slot['status'], 'available')
        slot_23 = next(s for s in avail_res.data['slots'] if s['hour'] == '23:00')
        self.assertEqual(slot_23['status'], 'booked')
        slot_00 = next(s for s in avail_res.data['slots'] if s['hour'] == '00:00' and s['is_next_day'])
        self.assertEqual(slot_00['status'], 'booked')

    def test_max_duration_4h_and_player_max_3_active_bookings_cap(self):
        self.client.force_authenticate(user=self.other_user)

        # 5-hour booking must be rejected (max 4 hours per reservation)
        over_dur_res = self.client.post(
            '/api/bookings/',
            {
                'court': self.court.id,
                'date': str(self.future_date),
                'start_time': '10:00',
                'end_time': '15:00',
                'contact_number': '03001112223',
                'advance_payment': '0.00',
            },
            format='json',
        )
        self.assertEqual(over_dur_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('Maximum booking duration is 4 hours', str(over_dur_res.data))

        # Create 3 active future CONFIRMED bookings
        created_ids = []
        for idx, (st, en) in enumerate([('11:00', '12:00'), ('12:00', '13:00'), ('13:00', '14:00')]):
            res = self.client.post(
                '/api/bookings/',
                {
                    'court': self.court.id,
                    'date': str(self.future_date + timedelta(days=idx + 1)),
                    'start_time': st,
                    'end_time': en,
                    'contact_number': '03001112223',
                    'advance_payment': '0.00',
                },
                format='json',
            )
            self.assertEqual(res.status_code, status.HTTP_201_CREATED)
            created_ids.append(res.data['id'])

        # 4th active future booking must be rejected
        fourth_res = self.client.post(
            '/api/bookings/',
            {
                'court': self.court.id,
                'date': str(self.future_date + timedelta(days=4)),
                'start_time': '14:00',
                'end_time': '15:00',
                'contact_number': '03001112223',
                'advance_payment': '0.00',
            },
            format='json',
        )
        self.assertEqual(fourth_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('at most 3 active upcoming bookings', str(fourth_res.data))

        # Cancelling one frees a slot under the cap
        cancel_res = self.client.post(f'/api/bookings/{created_ids[0]}/cancel/')
        self.assertEqual(cancel_res.status_code, status.HTTP_200_OK)

        replacement_res = self.client.post(
            '/api/bookings/',
            {
                'court': self.court.id,
                'date': str(self.future_date + timedelta(days=4)),
                'start_time': '14:00',
                'end_time': '15:00',
                'contact_number': '03001112223',
                'advance_payment': '0.00',
            },
            format='json',
        )
        self.assertEqual(replacement_res.status_code, status.HTTP_201_CREATED)

    def test_owner_self_booking_rejected_and_scope_query_params(self):
        other_court = Court.objects.create(
            name='Other Owner Turf',
            city='Karachi',
            price_per_hour=Decimal('2500.00'),
            opening_time=time(6, 0),
            closing_time=time(23, 0),
            owner=self.other_owner,
        )

        # Owner cannot book their own court
        self.client.force_authenticate(user=self.owner_user)
        self_book_res = self.client.post(
            '/api/bookings/',
            {
                'court': self.court.id,
                'date': str(self.future_date),
                'start_time': '16:00',
                'end_time': '17:00',
                'contact_number': '03001112223',
                'advance_payment': '0.00',
            },
            format='json',
        )
        self.assertEqual(self_book_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('Arena owners cannot place player bookings on their own court.', str(self_book_res.data))

        # Owner CAN book someone else's court as a personal booking
        personal_res = self.client.post(
            '/api/bookings/',
            {
                'court': other_court.id,
                'date': str(self.future_date),
                'start_time': '16:00',
                'end_time': '17:00',
                'contact_number': '03001112223',
                'advance_payment': '0.00',
            },
            format='json',
        )
        self.assertEqual(personal_res.status_code, status.HTTP_201_CREATED)
        personal_id = personal_res.data['id']

        owner_scoped = self.client.get('/api/bookings/?scope=owner')
        self.assertEqual(owner_scoped.status_code, status.HTTP_200_OK)
        owner_ids = {b['id'] for b in owner_scoped.data['results']}
        self.assertIn(self.booking.id, owner_ids)
        self.assertNotIn(personal_id, owner_ids)

        personal_scoped = self.client.get('/api/bookings/?scope=personal')
        self.assertEqual(personal_scoped.status_code, status.HTTP_200_OK)
        personal_ids = {b['id'] for b in personal_scoped.data['results']}
        self.assertEqual(personal_ids, {personal_id})

        self.client.force_authenticate(user=self.regular_user)
        player_owner_scope = self.client.get('/api/bookings/?scope=owner')
        self.assertEqual(player_owner_scope.status_code, status.HTTP_200_OK)
        self.assertEqual(player_owner_scope.data['count'], 0)

    def test_2h_pkt_cancel_cutoff_owner_override_and_mark_paid(self):
        match_booking = Booking.objects.create(
            user=self.regular_user,
            court=self.court,
            date=self.future_date,
            end_date=self.future_date,
            start_time=time(16, 0),
            end_time=time(17, 0),
            total_price=Decimal('2000.00'),
            advance_payment=Decimal('0.00'),
            status='CONFIRMED',
            payment_status='PENDING',
        )
        unpaid_booking = Booking.objects.create(
            user=self.other_user,
            court=self.court,
            date=self.future_date,
            end_date=self.future_date,
            start_time=time(18, 0),
            end_time=time(19, 0),
            total_price=Decimal('2000.00'),
            advance_payment=Decimal('0.00'),
            status='CONFIRMED',
            payment_status='PENDING',
        )

        ninety_min_before = datetime.combine(self.future_date, time(14, 30), tzinfo=PKT_TZ)
        with patch('bookings.views.get_pkt_now', return_value=ninety_min_before):
            # Player cannot cancel inside 2 hours in PKT
            self.client.force_authenticate(user=self.regular_user)
            cutoff_res = self.client.post(f'/api/bookings/{match_booking.id}/cancel/')
            self.assertEqual(cutoff_res.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertIn('Cannot cancel within 2 hours of match start in PKT.', str(cutoff_res.data))

            # Player cannot call mark_paid
            forbidden_paid = self.client.post(f'/api/bookings/{match_booking.id}/mark_paid/')
            self.assertEqual(forbidden_paid.status_code, status.HTTP_403_FORBIDDEN)

            # Owner marks booking paid -> payment_status becomes PAID
            self.client.force_authenticate(user=self.owner_user)
            paid_res = self.client.post(f'/api/bookings/{match_booking.id}/mark_paid/')
            self.assertEqual(paid_res.status_code, status.HTTP_200_OK)
            match_booking.refresh_from_db()
            self.assertEqual(match_booking.payment_status, 'PAID')

            # Owner CAN cancel inside 2-hour window, syncing PAID -> REFUNDED
            owner_cancel_res = self.client.post(f'/api/bookings/{match_booking.id}/cancel/')
            self.assertEqual(owner_cancel_res.status_code, status.HTTP_200_OK)
            match_booking.refresh_from_db()
            self.assertEqual(match_booking.status, 'CANCELLED')
            self.assertEqual(match_booking.payment_status, 'REFUNDED')

            # Cancelled booking cannot be marked paid
            cancelled_paid_res = self.client.post(f'/api/bookings/{match_booking.id}/mark_paid/')
            self.assertEqual(cancelled_paid_res.status_code, status.HTTP_400_BAD_REQUEST)

            # Cancelling a PENDING-payment booking syncs payment_status -> CANCELLED
            pending_cancel_res = self.client.post(f'/api/bookings/{unpaid_booking.id}/cancel/')
            self.assertEqual(pending_cancel_res.status_code, status.HTTP_200_OK)
            unpaid_booking.refresh_from_db()
            self.assertEqual(unpaid_booking.payment_status, 'CANCELLED')
