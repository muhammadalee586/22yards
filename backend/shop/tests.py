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
        self.admin_user = User.objects.create_user(
            username='admin',
            password='password',
            role='ADMIN',
            is_superuser=True,
        )
        self.owner_user = User.objects.create_user(username='court_owner', password='password', role='OWNER')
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

    def test_superadmin_and_superuser_full_product_and_order_status_crud(self):
        superuser_flag_only = User.objects.create_user(
            username='su_only',
            password='password',
            role='USER',
            is_superuser=True,
            is_staff=True,
        )
        self.client.force_authenticate(user=superuser_flag_only)

        create_res = self.client.post(
            '/api/products/',
            {
                'category': self.category.id,
                'name': 'Super Admin Willow Bat',
                'description': 'Edition bat',
                'price': '22000.00',
                'stock': 5,
                'image_url': '/gear/english-willow-bat.jpg',
                'is_featured': True,
                'is_available': True,
            },
            format='json',
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        created_id = create_res.data['id']
        self.assertEqual(create_res.data['main_image'], '/gear/english-willow-bat.jpg')

        patch_res = self.client.patch(
            f'/api/products/{created_id}/',
            {'stock': 12},
            format='json',
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.data['stock'], 12)

        # Admin status update to CANCELLED restores stock atomically
        self.client.force_authenticate(user=self.regular_user)
        order_res = self.client.post(
            '/api/orders/',
            {
                'shipping_address': 'DHA Phase 5, Lahore',
                'items': [{'product_id': created_id, 'quantity': 2}],
            },
            format='json',
        )
        self.assertEqual(order_res.status_code, status.HTTP_201_CREATED)
        order_id = order_res.data['id']

        self.client.force_authenticate(user=self.admin_user)
        status_res = self.client.post(
            f'/api/orders/{order_id}/update_status/',
            {'status': 'CONFIRMED'},
            format='json',
        )
        self.assertEqual(status_res.status_code, status.HTTP_200_OK)
        self.assertEqual(status_res.data['status'], 'CONFIRMED')

        cancel_status_res = self.client.post(
            f'/api/orders/{order_id}/update_status/',
            {'status': 'CANCELLED'},
            format='json',
        )
        self.assertEqual(cancel_status_res.status_code, status.HTTP_200_OK)
        created_product = Product.objects.get(pk=created_id)
        self.assertEqual(created_product.stock, 12)

        del_res = self.client.delete(f'/api/products/{created_id}/')
        self.assertEqual(del_res.status_code, status.HTTP_204_NO_CONTENT)

    def test_court_owner_forbidden_on_shop_mutations_and_isolated_to_own_orders(self):
        other_order = Order.objects.create(
            user=self.regular_user,
            total_amount=Decimal('15000.00'),
            shipping_address='Gulberg, Lahore',
        )

        self.client.force_authenticate(user=self.owner_user)

        # Court Owner is strictly forbidden (403) on all product CRUD
        post_res = self.client.post(
            '/api/products/',
            {
                'category': self.category.id,
                'name': 'Blocked Owner Bat',
                'description': 'Should 403',
                'price': '1000.00',
                'stock': 3,
                'image_url': '/gear/english-willow-bat.jpg',
            },
            format='json',
        )
        self.assertEqual(post_res.status_code, status.HTTP_403_FORBIDDEN)

        patch_res = self.client.patch(
            f'/api/products/{self.product.id}/',
            {'price': '100.00'},
            format='json',
        )
        self.assertEqual(patch_res.status_code, status.HTTP_403_FORBIDDEN)

        del_res = self.client.delete(f'/api/products/{self.product.id}/')
        self.assertEqual(del_res.status_code, status.HTTP_403_FORBIDDEN)

        status_res = self.client.post(
            f'/api/orders/{other_order.id}/update_status/',
            {'status': 'DELIVERED'},
            format='json',
        )
        self.assertEqual(status_res.status_code, status.HTTP_403_FORBIDDEN)

        # Court Owner CAN buy gear and ONLY sees their own orders
        buy_res = self.client.post(
            '/api/orders/',
            {
                'shipping_address': 'Model Town Arena, Lahore',
                'items': [{'product_id': self.product.id, 'quantity': 1}],
            },
            format='json',
        )
        self.assertEqual(buy_res.status_code, status.HTTP_201_CREATED)
        own_order_id = buy_res.data['id']

        list_res = self.client.get('/api/orders/')
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        visible_ids = {o['id'] for o in list_res.data['results']}
        self.assertEqual(visible_ids, {own_order_id})
        self.assertNotIn(other_order.id, visible_ids)
