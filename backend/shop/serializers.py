from rest_framework import serializers

from courts.models import Court

from .models import Category, Order, OrderItem, Product


class CategorySerializer(serializers.ModelSerializer):
    """Explicitly allowlisted product category serializer."""

    class Meta:
        model = Category
        fields = ('id', 'name', 'slug', 'description', 'image')
        read_only_fields = ('id',)


class ProductSerializer(serializers.ModelSerializer):
    """Explicitly allowlisted cricket gear product serializer."""

    category_name = serializers.ReadOnlyField(source='category.name')

    class Meta:
        model = Product
        fields = (
            'id',
            'category',
            'category_name',
            'name',
            'description',
            'price',
            'stock',
            'main_image',
            'image_url',
            'gallery',
            'is_featured',
            'is_available',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'created_at', 'updated_at')

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if not data.get('main_image') and getattr(instance, 'image_url', ''):
            data['main_image'] = instance.image_url
        return data


class OrderItemSerializer(serializers.ModelSerializer):
    """Line-item serializer for shop orders."""

    product_name = serializers.ReadOnlyField(source='product.name')

    class Meta:
        model = OrderItem
        fields = ('id', 'product', 'product_name', 'quantity', 'unit_price')


class OrderCreateSerializer(serializers.Serializer):
    """Input serializer validating cart line items and fulfillment details."""

    fulfillment_type = serializers.ChoiceField(
        choices=['DELIVERY', 'PICKUP'],
        default='DELIVERY',
        required=False,
    )
    pickup_court = serializers.PrimaryKeyRelatedField(
        queryset=Court.objects.all(),
        required=False,
        allow_null=True,
    )
    contact_phone = serializers.CharField(required=False, allow_blank=True, default='')
    shipping_address = serializers.CharField(required=False, allow_blank=True, default='')
    items = serializers.ListField(
        child=serializers.DictField(),
        min_length=1,
        max_length=50,
    )

    def validate(self, data):
        fulfillment_type = data.get('fulfillment_type') or 'DELIVERY'
        pickup_court = data.get('pickup_court')
        shipping_address = (data.get('shipping_address') or '').strip()
        contact_phone = (data.get('contact_phone') or '').strip()

        if fulfillment_type == 'PICKUP':
            if not pickup_court:
                raise serializers.ValidationError(
                    {'pickup_court': 'Please select an arena for counter pickup.'}
                )
            if not shipping_address:
                base_addr = f'Arena Counter Pickup: {pickup_court.name} ({pickup_court.city})'
                shipping_address = f'{base_addr} | Phone: {contact_phone}' if contact_phone else base_addr
            data['shipping_address'] = shipping_address
        else:
            if not shipping_address:
                raise serializers.ValidationError(
                    {'shipping_address': 'Shipping address is required for home delivery.'}
                )
            data['pickup_court'] = None
            data['shipping_address'] = shipping_address

        data['fulfillment_type'] = fulfillment_type
        return data

    def validate_items(self, value):
        seen_products = set()
        normalized = []
        for item in value:
            p_id = item.get('product_id')
            qty = item.get('quantity')

            if p_id is None or qty is None:
                raise serializers.ValidationError('Each item must have a product_id and quantity.')

            try:
                product_id = int(p_id)
                if product_id < 1:
                    raise ValueError
            except (ValueError, TypeError):
                raise serializers.ValidationError(f'Invalid product_id: {p_id}.')

            try:
                quantity = int(qty)
                if quantity < 1:
                    raise ValueError
            except (ValueError, TypeError):
                raise serializers.ValidationError(
                    f'Invalid quantity for product {product_id}. Must be at least 1.'
                )

            if product_id in seen_products:
                raise serializers.ValidationError(
                    f'Duplicate product_id: {product_id}. Please merge quantities.'
                )
            seen_products.add(product_id)
            normalized.append({'product_id': product_id, 'quantity': quantity})

        return normalized


class OrderSerializer(serializers.ModelSerializer):
    """Order serializer with server-controlled totals, status, fulfillment, and payment status."""

    items = OrderItemSerializer(many=True, read_only=True)
    total_items = serializers.IntegerField(read_only=True)
    pickup_court_name = serializers.ReadOnlyField(source='pickup_court.name')

    class Meta:
        model = Order
        fields = (
            'id',
            'user',
            'total_amount',
            'status',
            'fulfillment_type',
            'pickup_court',
            'pickup_court_name',
            'payment_status',
            'shipping_address',
            'items',
            'total_items',
            'created_at',
        )
        read_only_fields = ('id', 'user', 'total_amount', 'status', 'payment_status', 'created_at')
