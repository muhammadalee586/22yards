from decimal import Decimal
import logging

from django.db import transaction
from rest_framework import serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle

from core.permissions import (
    IsAdminRole,
    IsAuthorOrAdmin,
    IsSuperAdminOnly,
    is_super_admin,
)

from .models import Category, Order, OrderItem, Product
from .serializers import (
    CategorySerializer,
    OrderCreateSerializer,
    OrderSerializer,
    ProductSerializer,
)

logger = logging.getLogger(__name__)


class CategoryViewSet(viewsets.ModelViewSet):
    """Manage cricket store product categories (Super Admin only)."""

    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [IsSuperAdminOnly]


class ProductViewSet(viewsets.ModelViewSet):
    """Manage cricket equipment catalog and featured listings (Super Admin writes only)."""

    queryset = Product.objects.select_related('category')
    serializer_class = ProductSerializer
    permission_classes = [IsSuperAdminOnly]

    def get_queryset(self):
        base_qs = Product.objects.select_related('category')
        user = self.request.user
        if not is_super_admin(user):
            return base_qs.filter(is_available=True)
        return base_qs

    @action(detail=False, methods=['get'])
    def featured(self, request):
        featured_products = Product.objects.select_related('category').filter(
            is_featured=True,
            is_available=True,
        )
        serializer = self.get_serializer(featured_products, many=True)
        return Response(serializer.data)


class OrderCreateThrottle(UserRateThrottle):
    """Dedicated rate throttle limiting bursts on order creation."""

    scope = 'order_create'


class OrderViewSet(viewsets.ModelViewSet):
    """Manage customer gear orders with deterministic row-locked inventory updates."""

    queryset = Order.objects.select_related('user', 'pickup_court').prefetch_related('items__product')
    serializer_class = OrderSerializer

    def get_throttles(self):
        throttles = super().get_throttles()
        if getattr(self, 'action', None) == 'create':
            throttles.append(OrderCreateThrottle())
        return throttles

    def get_permissions(self):
        if self.action in ['retrieve', 'update', 'partial_update', 'cancel']:
            return [IsAuthenticated(), IsAuthorOrAdmin()]
        if self.action in ['destroy', 'mark_paid', 'update_status']:
            return [IsAuthenticated(), IsAdminRole()]
        return [IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated:
            return Order.objects.none()
        base_qs = Order.objects.select_related('user', 'pickup_court').prefetch_related('items__product')
        if is_super_admin(user):
            return base_qs
        return base_qs.filter(user=user)

    def create(self, request, *args, **kwargs):
        serializer = OrderCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated_data = serializer.validated_data

        cart_items = sorted(validated_data['items'], key=lambda entry: entry['product_id'])
        product_ids = [entry['product_id'] for entry in cart_items]

        try:
            with transaction.atomic():
                # Lock products in ascending ID order so concurrent orders cannot deadlock.
                locked_products = {
                    p.id: p
                    for p in Product.objects.select_for_update().filter(pk__in=product_ids).order_by('id')
                }

                total_amount = Decimal('0.00')
                pending_items = []

                for entry in cart_items:
                    product = locked_products.get(entry['product_id'])
                    qty = entry['quantity']

                    if product is None:
                        raise serializers.ValidationError({'detail': 'One or more products not found.'})
                    if not product.is_available:
                        raise serializers.ValidationError(
                            {'detail': f'Product {product.name} is currently unavailable.'}
                        )
                    if product.stock < qty:
                        raise serializers.ValidationError(
                            {'detail': f'Insufficient stock for {product.name}. Available: {product.stock}'}
                        )

                    unit_price = product.price
                    total_amount += unit_price * qty
                    product.stock -= qty
                    product.save(update_fields=['stock', 'updated_at'])
                    pending_items.append(
                        OrderItem(product=product, quantity=qty, unit_price=unit_price)
                    )

                order = Order.objects.create(
                    user=request.user,
                    fulfillment_type=validated_data['fulfillment_type'],
                    pickup_court=validated_data.get('pickup_court'),
                    shipping_address=validated_data['shipping_address'],
                    total_amount=total_amount,
                )
                for order_item in pending_items:
                    order_item.order = order
                OrderItem.objects.bulk_create(pending_items)

            hydrated_order = Order.objects.select_related('user', 'pickup_court').prefetch_related(
                'items__product'
            ).get(pk=order.pk)
            return Response(OrderSerializer(hydrated_order).data, status=status.HTTP_201_CREATED)
        except ValidationError:
            raise
        except Exception:
            logger.exception('Unexpected failure creating order for user %s', request.user.pk)
            return Response(
                {'detail': 'Unable to process order right now.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated, IsAuthorOrAdmin])
    def cancel(self, request, pk=None):
        order = self.get_object()
        is_admin = is_super_admin(request.user)

        with transaction.atomic():
            locked_order = Order.objects.select_for_update().get(pk=order.pk)
            if locked_order.status == 'CANCELLED':
                return Response(
                    {'detail': 'Order is already cancelled.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if not is_admin and locked_order.status != 'PENDING':
                return Response(
                    {'detail': 'Only pending orders can be cancelled.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            order_items = list(locked_order.items.all().order_by('product_id'))
            product_ids = sorted({item.product_id for item in order_items})
            locked_products = {
                p.id: p
                for p in Product.objects.select_for_update().filter(pk__in=product_ids).order_by('id')
            }

            for item in order_items:
                product = locked_products.get(item.product_id)
                if product is not None:
                    product.stock += item.quantity
                    product.save(update_fields=['stock', 'updated_at'])

            locked_order.status = 'CANCELLED'
            locked_order.payment_status = (
                'REFUNDED' if locked_order.payment_status == 'PAID' else 'CANCELLED'
            )
            locked_order.save(update_fields=['status', 'payment_status', 'updated_at'])

        hydrated_order = Order.objects.select_related('user', 'pickup_court').prefetch_related(
            'items__product'
        ).get(pk=order.pk)
        return Response(OrderSerializer(hydrated_order).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated, IsAdminRole])
    def mark_paid(self, request, pk=None):
        order = self.get_object()
        order.payment_status = 'PAID'
        order.save(update_fields=['payment_status', 'updated_at'])
        return Response({'status': 'Order marked as PAID.'})

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated, IsAdminRole])
    def update_status(self, request, pk=None):
        order = self.get_object()
        allowed_statuses = {'PENDING', 'CONFIRMED', 'DISPATCHED', 'DELIVERED', 'CANCELLED'}
        new_status = str(request.data.get('status', '')).strip().upper()
        if new_status not in allowed_statuses:
            return Response(
                {'detail': f'Invalid order status. Allowed: {sorted(allowed_statuses)}'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            locked_order = Order.objects.select_for_update().get(pk=order.pk)
            if new_status == 'CANCELLED' and locked_order.status != 'CANCELLED':
                order_items = list(locked_order.items.all().order_by('product_id'))
                product_ids = sorted({item.product_id for item in order_items})
                locked_products = {
                    p.id: p
                    for p in Product.objects.select_for_update().filter(pk__in=product_ids).order_by('id')
                }
                for item in order_items:
                    product = locked_products.get(item.product_id)
                    if product is not None:
                        product.stock += item.quantity
                        product.save(update_fields=['stock', 'updated_at'])
                locked_order.payment_status = (
                    'REFUNDED' if locked_order.payment_status == 'PAID' else 'CANCELLED'
                )

            locked_order.status = new_status
            locked_order.save(update_fields=['status', 'payment_status', 'updated_at'])

        hydrated_order = Order.objects.select_related('user', 'pickup_court').prefetch_related(
            'items__product'
        ).get(pk=order.pk)
        return Response(OrderSerializer(hydrated_order).data, status=status.HTTP_200_OK)
