from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework import status
from rest_framework.test import APITestCase

from courts.models import Court

User = get_user_model()


def _test_gif() -> SimpleUploadedFile:
    gif_bytes = (
        b'\x47\x49\x46\x38\x39\x61\x01\x00\x01\x00\x80\x00\x00\xff\xff\xff'
        b'\x00\x00\x00\x21\xf9\x04\x01\x00\x00\x00\x00\x2c\x00\x00\x00\x00'
        b'\x01\x00\x01\x00\x00\x02\x02\x44\x01\x00\x3b'
    )
    return SimpleUploadedFile('test_image.gif', gif_bytes, content_type='image/gif')


class CourtPermissionTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.admin_user = User.objects.create_user(username='admin', password='password', role='ADMIN')
        self.owner_user = User.objects.create_user(username='owner', password='password', role='OWNER')
        self.other_owner = User.objects.create_user(username='owner2', password='password', role='OWNER')
        self.regular_user = User.objects.create_user(username='user', password='password', role='USER')

        self.court = Court.objects.create(
            name='Central Arena',
            city='Lahore',
            price_per_hour=1000,
            owner=self.owner_user,
        )

    def test_anonymous_get_courts(self):
        response = self.client.get('/api/courts/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_user_cannot_create_court(self):
        self.client.force_authenticate(user=self.regular_user)
        data = {'name': 'User Court', 'city': 'Karachi', 'price_per_hour': 500}
        response = self.client.post('/api/courts/', data)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_owner_can_create_court_with_server_owned_fields_protected(self):
        self.client.force_authenticate(user=self.owner_user)
        data = {
            'name': 'Owner Court',
            'city': 'Karachi',
            'price_per_hour': '2500.00',
            'description': 'A great court',
            'address': 'Street 1, Karachi',
            'turf_type': 'ASTROTURF',
            'main_image': _test_gif(),
            'owner': self.admin_user.id,
            'average_rating': '5.00',
            'total_reviews': 999,
        }
        response = self.client.post('/api/courts/', data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        created = Court.objects.get(pk=response.data['id'])
        self.assertEqual(created.owner_id, self.owner_user.id)
        self.assertEqual(created.average_rating, Decimal('0.00'))
        self.assertEqual(created.total_reviews, 0)

    def test_cross_owner_cannot_edit_or_delete_court(self):
        self.client.force_authenticate(user=self.other_owner)
        patch_res = self.client.patch(f'/api/courts/{self.court.id}/', {'name': 'Hijacked'}, format='json')
        self.assertEqual(patch_res.status_code, status.HTTP_403_FORBIDDEN)
        del_res = self.client.delete(f'/api/courts/{self.court.id}/')
        self.assertEqual(del_res.status_code, status.HTTP_403_FORBIDDEN)

    def test_non_owner_cannot_delete_court(self):
        self.client.force_authenticate(user=self.regular_user)
        response = self.client.delete(f'/api/courts/{self.court.id}/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_delete_court(self):
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.delete(f'/api/courts/{self.court.id}/')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)

    def test_superadmin_and_superuser_can_create_and_edit_courts(self):
        from accounts.serializers import UserSerializer

        superuser = User.objects.create_user(
            username='django_su',
            password='password',
            role='USER',
            is_superuser=True,
            is_staff=True,
        )
        self.assertEqual(UserSerializer(superuser).data['role'], 'ADMIN')

        self.client.force_authenticate(user=superuser)
        create_res = self.client.post(
            '/api/courts/',
            {
                'name': 'Flagship Super Arena',
                'city': 'Lahore',
                'price_per_hour': '3800.00',
                'description': 'Tournament turf',
                'address': 'Gulberg, Lahore',
                'turf_type': 'ASTROTURF',
                'main_image': _test_gif(),
            },
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)

        patch_res = self.client.patch(
            f'/api/courts/{self.court.id}/',
            {'price_per_hour': '1500.00'},
            format='json',
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
