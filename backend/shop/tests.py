from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.cache import cache
from rest_framework import status
from rest_framework.test import APITestCase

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
