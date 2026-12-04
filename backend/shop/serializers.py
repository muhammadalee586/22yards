from rest_framework import serializers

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
            'gallery',
            'is_featured',
            'is_available',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'created_at', 'updated_at')


class OrderItemSerializer(serializers.ModelSerializer):
    """Line-item serializer for shop orders."""

    product_name = serializers.ReadOnlyField(source='product.name')

    class Meta:
        model = OrderItem
        fields = ('id', 'product', 'product_name', 'quantity', 'unit_price')


class OrderCreateSerializer(serializers.Serializer):
    """Input serializer validating cart line items and shipping details."""

    shipping_address = serializers.CharField(required=True, allow_blank=False)
    items = serializers.ListField(
        child=serializers.DictField(),
        min_length=1,
        max_length=50,
    )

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
    """Order serializer with server-controlled totals and payment status."""

    items = OrderItemSerializer(many=True, read_only=True)
    total_items = serializers.IntegerField(read_only=True)

    class Meta:
        model = Order
        fields = (
            'id',
            'user',
            'total_amount',
            'payment_status',
            'shipping_address',
            'items',
            'total_items',
            'created_at',
        )
        read_only_fields = ('id', 'user', 'total_amount', 'payment_status', 'created_at')
