from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from bookings.models import Booking, Review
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

        # Overlapping booking on same slot fails
        overlap_payload = {**payload, 'start_time': '16:00', 'end_time': '18:00'}
        dup_res = self.client.post('/api/bookings/', overlap_payload, format='json')
        self.assertEqual(dup_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Cancel first booking, then re-booking the same time succeeds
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
