from datetime import time
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.cache import cache
from rest_framework import status
from rest_framework.test import APITestCase

from courts.models import Court
from shop.models import Category, Order, Product

User = get_user_model()


class ShopPermissionTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.admin_user = User.objects.create_user(username='admin', password='password', role='ADMIN')
        self.regular_user = User.objects.create_user(username='user', password='password', role='USER')
        self.other_user = User.objects.create_user(username='other', password='password', role='USER')

        self.category = Category.objects.create(name='Bats', slug='bats')
        self.product = Product.objects.create(
            name='Premium Bat',
            description='Grade 1 willow',
            category=self.category,
            price=Decimal('15000.00'),
            stock=10,
            is_available=True,
        )
        self.second_product = Product.objects.create(
            name='Match Leather Ball',
            description='Four-piece leather ball',
            category=self.category,
            price=Decimal('1800.00'),
            stock=2,
            is_available=True,
        )

    def test_anonymous_get_products(self):
        response = self.client.get('/api/products/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_user_cannot_create_category(self):
        self.client.force_authenticate(user=self.regular_user)
        data = {'name': 'New Cat', 'slug': 'new-cat'}
        response = self.client.post('/api/categories/', data)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_create_category(self):
        self.client.force_authenticate(user=self.admin_user)
        data = {'name': 'New Cat', 'slug': 'new-cat'}
        response = self.client.post('/api/categories/', data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    def test_user_cannot_patch_product(self):
        self.client.force_authenticate(user=self.regular_user)
        data = {'price': 100}
        response = self.client.patch(f'/api/products/{self.product.id}/', data)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_patch_product(self):
        self.client.force_authenticate(user=self.admin_user)
        data = {'price': 100}
        response = self.client.patch(f'/api/products/{self.product.id}/', data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_user_cannot_set_payment_status(self):
        order = Order.objects.create(user=self.regular_user, total_amount=1000, shipping_address='test')
        self.client.force_authenticate(user=self.regular_user)
        response = self.client.patch(f'/api/orders/{order.id}/', {'payment_status': 'PAID'})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        self.assertNotEqual(order.payment_status, 'PAID')

    def test_order_creation_deducts_stock_and_computes_total(self):
        self.client.force_authenticate(user=self.regular_user)
        res = self.client.post(
            '/api/orders/',
            {
                'shipping_address': 'House 12, Gulberg, Lahore',
                'items': [{'product_id': self.product.id, 'quantity': 3}],
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Decimal(res.data['total_amount']), Decimal('45000.00'))
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 7)

    def test_insufficient_stock_rolls_back_entire_order_atomically(self):
        self.client.force_authenticate(user=self.regular_user)
        res = self.client.post(
            '/api/orders/',
            {
                'shipping_address': 'DHA Phase 6, Karachi',
                'items': [
                    {'product_id': self.product.id, 'quantity': 4},
                    {'product_id': self.second_product.id, 'quantity': 99},
                ],
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.product.refresh_from_db()
        self.second_product.refresh_from_db()
        self.assertEqual(self.product.stock, 10)
        self.assertEqual(self.second_product.stock, 2)
        self.assertEqual(Order.objects.count(), 0)

    def test_order_rbac_isolation_and_admin_mark_paid(self):
        order = Order.objects.create(
            user=self.regular_user,
            total_amount=Decimal('15000.00'),
            shipping_address='Sector F-10, Islamabad',
        )

        self.client.force_authenticate(user=self.other_user)
        self.assertEqual(self.client.get(f'/api/orders/{order.id}/').status_code, status.HTTP_404_NOT_FOUND)

        self.client.force_authenticate(user=self.regular_user)
        self.assertEqual(self.client.post(f'/api/orders/{order.id}/mark_paid/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.delete(f'/api/orders/{order.id}/').status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.admin_user)
        paid_res = self.client.post(f'/api/orders/{order.id}/mark_paid/')
        self.assertEqual(paid_res.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        self.assertEqual(order.payment_status, 'PAID')

    def test_pickup_order_creation_with_court_and_auto_address(self):
        court = Court.objects.create(
            name='Model Town Turf',
            city='Lahore',
            price_per_hour=Decimal('2500.00'),
            opening_time=time(6, 0),
            closing_time=time(23, 0),
            owner=self.admin_user,
        )
        self.client.force_authenticate(user=self.regular_user)

        missing_court_res = self.client.post(
            '/api/orders/',
            {
                'fulfillment_type': 'PICKUP',
                'items': [{'product_id': self.product.id, 'quantity': 1}],
            },
            format='json',
        )
        self.assertEqual(missing_court_res.status_code, status.HTTP_400_BAD_REQUEST)

        res = self.client.post(
            '/api/orders/',
            {
                'fulfillment_type': 'PICKUP',
                'pickup_court': court.id,
                'contact_phone': '03001234567',
                'shipping_address': '',
                'items': [{'product_id': self.product.id, 'quantity': 2}],
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['fulfillment_type'], 'PICKUP')
        self.assertEqual(res.data['pickup_court'], court.id)
        self.assertEqual(res.data['pickup_court_name'], court.name)
        self.assertEqual(res.data['status'], 'PENDING')
        self.assertIn('Arena Counter Pickup: Model Town Turf', res.data['shipping_address'])
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 8)

    def test_order_cancel_restores_stock_atomically_and_enforces_rbac(self):
        self.client.force_authenticate(user=self.regular_user)
        create_res = self.client.post(
            '/api/orders/',
            {
                'shipping_address': 'Gulberg III, Lahore',
                'items': [
                    {'product_id': self.product.id, 'quantity': 3},
                    {'product_id': self.second_product.id, 'quantity': 1},
                ],
            },
            format='json',
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        order_id = create_res.data['id']

        self.product.refresh_from_db()
        self.second_product.refresh_from_db()
        self.assertEqual(self.product.stock, 7)
        self.assertEqual(self.second_product.stock, 1)

        # Other user cannot cancel someone else's order
        self.client.force_authenticate(user=self.other_user)
        other_cancel = self.client.post(f'/api/orders/{order_id}/cancel/')
        self.assertEqual(other_cancel.status_code, status.HTTP_404_NOT_FOUND)

        # Order owner cancels PENDING order -> stock atomically restored
        self.client.force_authenticate(user=self.regular_user)
        cancel_res = self.client.post(f'/api/orders/{order_id}/cancel/')
        self.assertEqual(cancel_res.status_code, status.HTTP_200_OK)
        self.assertEqual(cancel_res.data['status'], 'CANCELLED')
        self.assertEqual(cancel_res.data['payment_status'], 'CANCELLED')

        self.product.refresh_from_db()
        self.second_product.refresh_from_db()
        self.assertEqual(self.product.stock, 10)
        self.assertEqual(self.second_product.stock, 2)

        # Double cancellation rejected
        second_cancel = self.client.post(f'/api/orders/{order_id}/cancel/')
        self.assertEqual(second_cancel.status_code, status.HTTP_400_BAD_REQUEST)
